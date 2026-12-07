import type { IConversation } from '../../models/Conversation.js';
import { Order } from '../../models/Order.js';
import { KnowledgeArticle } from '../../models/KnowledgeArticle.js';
import { INTENT_TYPES, IntentType } from '../../types/index.js';
import { env } from '../../config/env.js';
import { scanUntrustedText, sanitizeForContext } from '../security/promptGuard.js';
import { SecurityEvent } from '../../models/SecurityEvent.js';

interface AiReply {
  content: string;
  intent?: string;
  confidence?: number;
  orderCardOrderId?: string;
  kbCitation?: string;
  actionNotice?: string;
}

const KEYWORDS: Record<IntentType, RegExp> = {
  ORDER_TRACKING: /track|where.*(order|package|parcel)|delivery|shipping status|arrived|eta|estimated/i,
  REFUND_REQUEST: /refund|money back|reimburse|chargeback/i,
  ORDER_CANCELLATION: /cancel.*(order|purchase)|stop.*order|abort/i,
  PAYMENT_ISSUE: /payment|charged|card|billing|invoice|declined|double charge/i,
  PRODUCT_ISSUE: /defect|broken|damaged|wrong item|quality|not working|faulty/i,
  RETURN_REQUEST: /return|send back|exchange/i,
  HUMAN_HANDOFF: /human|agent|person|representative|speak to someone|operator/i,
  GENERAL_QUERY: /./,
};

export async function aiRespond(conv: IConversation, message: string, actorRole?: string): Promise<AiReply> {
  const intent = detectIntent(message);
  const confidence = computeConfidence(message, intent);

  // Low confidence -> suggest escalation
  if (confidence < env.AI_CONFIDENCE_ESCALATION_THRESHOLD && intent !== 'GENERAL_QUERY') {
    return {
      content:
        "I'm not fully confident I understood that. Could you rephrase, or would you like me to connect you with a human support agent?",
      intent,
      confidence,
      actionNotice: 'low_confidence',
    };
  }

  switch (intent) {
    case 'ORDER_TRACKING': {
      const order = await findOrderFor(conv, message, actorRole);
      if (!order) {
        return {
          content:
            "I'd be happy to help track your order. Could you share your order number (e.g. ORD-1042)?",
          intent,
          confidence,
        };
      }
      const statusLine = describeDelivery(order.deliveryStatus);
      return {
        content: `Here's the latest on order **${order.orderNumber}**: ${statusLine}. Estimated delivery: ${order.estimatedDelivery ? new Date(order.estimatedDelivery).toDateString() : 'TBD'}. Carrier: ${order.carrier || 'FastFreight'}${order.trackingNumber ? `, tracking ${order.trackingNumber}` : ''}.`,
        intent,
        confidence,
        orderCardOrderId: String(order._id),
      };
    }
    case 'REFUND_REQUEST': {
      const order = await findOrderFor(conv, message, actorRole);
      if (!order) {
        return {
          content: 'I can help with a refund request. Please provide your order number so I can check eligibility.',
          intent,
          confidence,
        };
      }
      const eligibility = await evaluateRefundEligibility(order);
      return {
        content: `I've reviewed order **${order.orderNumber}** (${order.totalAmount.toFixed(2)} ${order.currency}). Based on our policy, this request is **${eligibility.label}**. ${eligibility.note} I've drafted a refund request — a support agent will review and approve it. AI can recommend but never approves refunds autonomously.`,
        intent,
        confidence,
        orderCardOrderId: String(order._id),
        actionNotice: 'refund_recommended',
      };
    }
    case 'ORDER_CANCELLATION': {
      const order = await findOrderFor(conv, message, actorRole);
      if (!order) {
        return {
          content: 'To cancel an order I need the order number. Could you share it?',
          intent,
          confidence,
        };
      }
      const cancellable = ['Processing', 'Packed'].includes(order.deliveryStatus);
      return {
        content: cancellable
          ? `Order **${order.orderNumber}** is currently "${order.deliveryStatus}" and can be cancelled. I've flagged it for cancellation — a support agent will confirm shortly.`
          : `Order **${order.orderNumber}** is already "${order.deliveryStatus}" and can no longer be cancelled. Would you like to request a return or refund instead?`,
        intent,
        confidence,
        orderCardOrderId: String(order._id),
        actionNotice: cancellable ? 'cancellation_requested' : undefined,
      };
    }
    case 'PAYMENT_ISSUE':
      return {
        content:
          'Sorry about the payment trouble. A few quick checks: confirm the card has sufficient funds and that billing details match exactly. If you were double-charged, share the order number and I\'ll open a billing review. For security, I can never see or repeat your full card number.',
        intent,
        confidence,
      };
    case 'PRODUCT_ISSUE':
      return {
        content:
          'Sorry the product isn\'t working as expected. Please describe the issue (and your order number if handy). If it\'s damaged or defective, I can start a warranty claim or replacement request.',
        intent,
        confidence,
      };
    case 'RETURN_REQUEST': {
      const article = await findKbArticle(['Returns & Cancellations', 'Refunds & Billing']);
      return {
        content: article
          ? `You can start a return from your order page within the return window. ${article.title}: ${article.summary}`
          : 'You can start a return from your order page within the return window. Share your order number and I\'ll check eligibility.',
        intent,
        confidence,
        kbCitation: article ? article.title : undefined,
      };
    }
    case 'HUMAN_HANDOFF':
      return {
        content:
          "Of course — connecting you with a human support agent now. You'll see an escalation ticket created; average wait is under 2 minutes during business hours.",
        intent,
        confidence,
        actionNotice: 'escalation_requested',
      };
    default: {
      const article = await findKbArticle();
      return {
        content: article
          ? `Here's what I found in our knowledge base: **${article.title}** — ${article.summary} Want me to escalate this to a specialist?`
          : "Thanks for reaching out! I can help with order tracking, refunds, returns, cancellations, payment issues, and product problems. What do you need?",
        intent: 'GENERAL_QUERY',
        confidence: 0.7,
        kbCitation: article?.title,
      };
    }
  }
}

function detectIntent(message: string): IntentType {
  for (const t of INTENT_TYPES) {
    if (t !== 'GENERAL_QUERY' && KEYWORDS[t].test(message)) return t;
  }
  return 'GENERAL_QUERY';
}

function computeConfidence(message: string, intent: IntentType): number {
  const words = message.trim().split(/\s+/).length;
  const hasOrderNumber = /ORD-\d+/i.test(message);
  let c = intent === 'GENERAL_QUERY' ? 0.55 : 0.82;
  if (hasOrderNumber) c += 0.1;
  if (words < 3) c -= 0.15;
  return Math.min(0.99, Math.max(0.2, c));
}

async function findOrderFor(conv: IConversation, message: string, actorRole?: string) {
  const emailFilter = actorRole === 'customer' ? { customerEmail: conv.customerEmail } : {};
  const orderNumberMatch = message.match(/ORD-\d+/i);
  if (orderNumberMatch) {
    const order = await Order.findOne({ orderNumber: orderNumberMatch[0].toUpperCase(), ...emailFilter });
    if (order) return order;
  }
  if (conv.linkedOrderNumber) {
    const order = await Order.findOne({ orderNumber: conv.linkedOrderNumber, ...emailFilter });
    if (order) return order;
  }
  const recent = await Order.findOne({ customerEmail: conv.customerEmail }).sort({ createdAt: -1 });
  return recent;
}

async function evaluateRefundEligibility(order: { totalAmount: number; paymentStatus: string; deliveryStatus: string; createdAt?: Date }) {
  const daysSince = (Date.now() - new Date(order.createdAt ?? Date.now()).getTime()) / 86400000;
  const maxDays = env.REFUND_AUTO_ELIGIBILITY_MAX_DAYS;
  if (order.paymentStatus === 'Refunded') {
    return { label: 'Ineligible', note: 'This order has already been fully refunded.' };
  }
  if (daysSince > maxDays) {
    return { label: 'Ineligible', note: `The ${maxDays}-day refund window has passed (order is ${Math.floor(daysSince)} days old).` };
  }
  if (order.deliveryStatus === 'Returned') {
    return { label: 'Needs Review', note: 'Item is marked returned; awaiting inspection.' };
  }
  if (order.totalAmount > 500) {
    return { label: 'Needs Review', note: 'Orders above $500 require manager approval.' };
  }
  return { label: 'Eligible', note: 'Order is within the refund window and payment was captured.' };
}

async function findKbArticle(categories?: string[]) {
  const filter = categories?.length ? { category: { $in: categories }, status: 'Published' } : { status: 'Published' };
  const candidates = await KnowledgeArticle.find(filter)
    .sort({ helpfulCount: -1, views: -1 })
    .limit(5)
    .lean();
  // Retrieved documents are untrusted — drop poisoned articles
  for (const article of candidates) {
    const finding = scanUntrustedText(`${article.title}\n${article.content}`);
    if (finding) {
      await SecurityEvent.create({
        type: finding.type,
        severity: finding.severity,
        sourceUser: 'knowledge-base',
        promptSnippet: article.title.slice(0, 150),
        blockedAction: `kb_poisoning:${finding.blockedAction}`,
        status: 'Blocked',
      });
      continue;
    }
    return { ...article, title: sanitizeForContext(article.title, 200), summary: sanitizeForContext(article.summary, 500) };
  }
  return null;
}

function describeDelivery(status: string): string {
  const map: Record<string, string> = {
    Processing: 'your order is being processed',
    Packed: 'your order has been packed',
    'In Transit': 'your package is in transit',
    'Out for Delivery': 'your package is out for delivery today',
    Delivered: 'your package was delivered',
    Cancelled: 'your order was cancelled',
    Returned: 'your order was returned',
  };
  return map[status] ?? `status: ${status}`;
}
