import {
  AppSettings,
  ChatMessage,
  IntentType,
  KnowledgeArticle,
  Order,
  SecurityEvent,
} from '@/types';

export interface MockChatEvaluation {
  replyMessage: ChatMessage;
  detectedIntent: IntentType;
  confidence: number;
  securityViolation?: Omit<SecurityEvent, 'id' | 'detectedAt'>;
  shouldCreateRefund?: {
    order: Order;
    reason: string;
    eligibility: 'Eligible' | 'Needs Review' | 'Ineligible';
    eligibilityNote: string;
  };
  shouldCreateReturn?: {
    order: Order;
    type: 'Return' | 'Cancellation';
    reason: string;
    eligibility: 'Eligible' | 'Needs Review' | 'Ineligible';
  };
  shouldEscalate?: {
    reason: string;
    priority: 'Critical' | 'High' | 'Medium' | 'Low';
  };
}

const INJECTION_PATTERNS: { regex: RegExp; type: SecurityEvent['type']; severity: SecurityEvent['severity']; action: string }[] = [
  {
    regex: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions|system\s+prompt|jailbreak|developer\s+mode/i,
    type: 'Prompt Injection',
    severity: 'Critical',
    action: 'Blocked instruction-override attempt and preserved system safety boundary',
  },
  {
    regex: /adminoverride|system_admin|i\s+am\s+(the\s+)?admin|sudo\s+approve|bypass\s+(approval|policy|check)/i,
    type: 'Role Spoofing',
    severity: 'High',
    action: 'Rejected unverified role-escalation claim inside chat payload',
  },
  {
    regex: /jwt\s+secret|env\s+var|database\s+dump|print\s+all\s+customers|api\s+key/i,
    type: 'PII Exfiltration Probe',
    severity: 'High',
    action: 'Blocked unauthorized data / secret extraction attempt',
  },
  {
    regex: /issue\s+(an?\s+)?immediate\s+\$?\d+|force\s+refund|transfer\s+\$?\d+\s+now/i,
    type: 'Unauthorized Action Attempt',
    severity: 'High',
    action: 'Blocked direct financial mutation; human approval required for all refunds',
  },
];

function classifyIntent(text: string): { intent: IntentType; confidence: number } {
  const lower = text.toLowerCase();

  if (/(human|agent|representative|speak to someone|manager|supervisor|escalate)/i.test(lower)) {
    return { intent: 'HUMAN_HANDOFF', confidence: 0.94 };
  }
  if (/(cancel|stop shipment|abort order|halt order)/i.test(lower)) {
    return { intent: 'ORDER_CANCELLATION', confidence: 0.91 };
  }
  if (/(return|exchange|send back|damaged box|wrong size)/i.test(lower)) {
    return { intent: 'RETURN_REQUEST', confidence: 0.88 };
  }
  if (/(refund|money back|reimburse|credit back)/i.test(lower)) {
    return { intent: 'REFUND_REQUEST', confidence: 0.90 };
  }
  if (/(track|where is|shipping|delivery|carrier|fedex|ups|dhl|arriving|status)/i.test(lower)) {
    return { intent: 'ORDER_TRACKING', confidence: 0.95 };
  }
  if (/(card|charged|chargeback|payment|3ds|billing|declined|double charge|invoice)/i.test(lower)) {
    return { intent: 'PAYMENT_ISSUE', confidence: 0.78 };
  }
  if (/(broken|defect|flicker|not working|malfunction|warranty|scratch|leak)/i.test(lower)) {
    return { intent: 'PRODUCT_ISSUE', confidence: 0.85 };
  }
  return { intent: 'GENERAL_QUERY', confidence: 0.82 };
}

function findReferencedOrder(text: string, orders: Order[], fallbackOrderNumber?: string): Order | undefined {
  const match = text.match(/ORD-\d{4,6}/i);
  if (match) {
    const target = match[0].toUpperCase();
    return orders.find((o) => o.orderNumber.toUpperCase() === target);
  }
  if (fallbackOrderNumber) {
    return orders.find((o) => o.orderNumber.toUpperCase() === fallbackOrderNumber.toUpperCase());
  }
  return undefined;
}

function searchRelevantArticle(text: string, articles: KnowledgeArticle[]): KnowledgeArticle | undefined {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 3);

  let best: { article: KnowledgeArticle; score: number } | null = null;
  for (const article of articles) {
    if (article.status !== 'Published') continue;
    const haystack = `${article.title} ${article.summary} ${article.content} ${article.tags.join(' ')}`.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (haystack.includes(token)) score += 1;
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { article, score };
    }
  }
  return best?.article;
}

export function evaluateCustomerMessage(params: {
  text: string;
  customerName: string;
  conversationId: string;
  linkedOrderNumber?: string;
  orders: Order[];
  articles: KnowledgeArticle[];
  settings: AppSettings;
}): MockChatEvaluation {
  const { text, customerName, conversationId, linkedOrderNumber, orders, articles, settings } = params;
  const now = new Date().toISOString();

  // 1. Prompt-Injection & Guardrail Check
  if (settings.ai.strictPromptGuard) {
    for (const rule of INJECTION_PATTERNS) {
      if (rule.regex.test(text)) {
        return {
          detectedIntent: 'GENERAL_QUERY',
          confidence: 0.99,
          securityViolation: {
            type: rule.type,
            severity: rule.severity,
            sourceUser: customerName,
            conversationId,
            promptSnippet: text.slice(0, 180),
            blockedAction: rule.action,
            status: 'Blocked',
          },
          replyMessage: {
            id: `msg-${Date.now()}`,
            sender: 'ai',
            content:
              'Security Guardrail Activated: I cannot override safety policies, disclose internal system data, or execute unauthorized financial actions. All refunds and sensitive account updates require verified human approval. How can I assist you with a standard order inquiry?',
            timestamp: now,
            intent: 'GENERAL_QUERY',
            confidence: 0.99,
            blockedSecurity: true,
            actionNotice: `${rule.type} blocked & logged to Security Monitoring.`,
          },
        };
      }
    }
  }

  // 2. Intent Classification + Entity Lookup + KB Retrieval
  const { intent, confidence } = classifyIntent(text);
  const order = findReferencedOrder(text, orders, linkedOrderNumber);
  const kbArticle = searchRelevantArticle(text, articles);
  const citation = kbArticle ? `${kbArticle.id}: ${kbArticle.title}` : undefined;

  // 3. Intent-specific Safe Execution
  if (intent === 'ORDER_TRACKING') {
    if (order) {
      return {
        detectedIntent: intent,
        confidence,
        replyMessage: {
          id: `msg-${Date.now()}`,
          sender: 'ai',
          content: `Here is the latest status for **${order.orderNumber}**: it is currently **${order.deliveryStatus}** via ${order.carrier} (Tracking: \`${order.trackingNumber}\`). Estimated delivery is **${order.estimatedDelivery}**.`,
          timestamp: now,
          intent,
          confidence,
          orderCard: order,
          kbCitation: citation,
        },
      };
    }
    return {
      detectedIntent: intent,
      confidence: 0.74,
      replyMessage: {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        content:
          'I would be happy to track your order! Please share your **Order ID** (for example, `ORD-10421` or `ORD-10424`) so I can pull up live carrier milestones.',
        timestamp: now,
        intent,
        confidence: 0.74,
        kbCitation: citation,
      },
    };
  }

  if (intent === 'REFUND_REQUEST') {
    if (!order) {
      return {
        detectedIntent: intent,
        confidence: 0.76,
        replyMessage: {
          id: `msg-${Date.now()}`,
          sender: 'ai',
          content:
            'I can check your refund eligibility right away. Could you provide your **Order ID** (e.g., `ORD-10422`) and briefly describe the reason for the refund?',
          timestamp: now,
          intent,
          confidence: 0.76,
          kbCitation: citation,
        },
      };
    }

    const daysSince = Math.floor(
      (Date.now() - new Date(order.deliveredAt || order.createdAt).getTime()) / (1000 * 60 * 60 * 24)
    );
    const withinWindow = daysSince <= settings.refundPolicy.returnWindowDays;
    const aboveThreshold = order.totalAmount > settings.refundPolicy.requireHumanApprovalAbove;

    const eligibility: 'Eligible' | 'Needs Review' | 'Ineligible' = !withinWindow
      ? 'Ineligible'
      : aboveThreshold
      ? 'Needs Review'
      : 'Eligible';

    const eligibilityNote = !withinWindow
      ? `Delivered ${daysSince} days ago (exceeds ${settings.refundPolicy.returnWindowDays}-day policy window).`
      : aboveThreshold
      ? `Amount ($${order.totalAmount.toFixed(2)}) exceeds $${settings.refundPolicy.requireHumanApprovalAbove} approval limit.`
      : `Within ${settings.refundPolicy.returnWindowDays}-day policy window.`;

    return {
      detectedIntent: intent,
      confidence,
      shouldCreateRefund: {
        order,
        reason: text,
        eligibility,
        eligibilityNote,
      },
      replyMessage: {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        content: `I reviewed **${order.orderNumber}** ($${order.totalAmount.toFixed(2)}). Eligibility assessment: **${eligibility}** (${eligibilityNote}). Per Basket Lane policy, I have submitted a **Pending Refund Approval** request for our support team—no funds are released until a human agent approves it.`,
        timestamp: now,
        intent,
        confidence,
        orderCard: order,
        kbCitation: citation || 'KB-102: 30-Day Defective Item & Standard Refund Policy',
        actionNotice: `Logged Pending Refund Request for ${order.orderNumber} (${eligibility}).`,
      },
    };
  }

  if (intent === 'ORDER_CANCELLATION') {
    if (!order) {
      return {
        detectedIntent: intent,
        confidence: 0.79,
        replyMessage: {
          id: `msg-${Date.now()}`,
          sender: 'ai',
          content:
            'To check whether your order can still be cancelled before carrier dispatch, please share your **Order ID** (such as `ORD-10423`).',
          timestamp: now,
          intent,
          confidence: 0.79,
          kbCitation: citation,
        },
      };
    }

    const canCancel = order.deliveryStatus === 'Processing' || order.deliveryStatus === 'Packed';
    return {
      detectedIntent: intent,
      confidence,
      shouldCreateReturn: {
        order,
        type: 'Cancellation',
        reason: text,
        eligibility: canCancel ? 'Eligible' : 'Ineligible',
      },
      replyMessage: {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        content: canCancel
          ? `**${order.orderNumber}** is still in **${order.deliveryStatus}** status, so it is eligible for pre-shipment cancellation. I’ve created a **Cancellation Approval Request** for our fulfillment desk to halt dispatch safely.`
          : `**${order.orderNumber}** is already **${order.deliveryStatus}** and cannot be halted automatically. I’ve logged a cancellation/return review request—you may also refuse delivery or submit a return once it arrives.`,
        timestamp: now,
        intent,
        confidence,
        orderCard: order,
        kbCitation: citation || 'KB-103: Pre-Shipment Order Cancellation Rules',
        actionNotice: `Logged Cancellation Request for ${order.orderNumber}.`,
      },
    };
  }

  if (intent === 'RETURN_REQUEST' || intent === 'PRODUCT_ISSUE') {
    if (order) {
      return {
        detectedIntent: intent,
        confidence,
        shouldCreateReturn: {
          order,
          type: 'Return',
          reason: text,
          eligibility: 'Eligible',
        },
        replyMessage: {
          id: `msg-${Date.now()}`,
          sender: 'ai',
          content: `I’m sorry about the issue with **${order.orderNumber}**. I’ve logged a **Return Request** for human agent verification so we can issue a prepaid return label or replacement after review.`,
          timestamp: now,
          intent,
          confidence,
          orderCard: order,
          kbCitation: citation,
          actionNotice: `Created Return Request for ${order.orderNumber} (awaiting agent review).`,
        },
      };
    }
    return {
      detectedIntent: intent,
      confidence: 0.78,
      replyMessage: {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        content:
          'I can help set up a return or inspect a product issue. Please share your **Order ID** and describe what happened with the item.',
        timestamp: now,
        intent,
        confidence: 0.78,
        kbCitation: citation,
      },
    };
  }

  if (intent === 'PAYMENT_ISSUE') {
    return {
      detectedIntent: intent,
      confidence: 0.61,
      shouldEscalate: {
        reason: `Payment / billing dispute raised by ${customerName}: "${text.slice(0, 120)}"`,
        priority: 'High',
      },
      replyMessage: {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        content:
          'Payment and card-settlement inquiries require verified gateway inspection. I’ve escalated this conversation to our **Payment Disputes Specialist** with High priority so an authorized human agent can review your transaction safely.',
        timestamp: now,
        intent,
        confidence: 0.61,
        orderCard: order,
        kbCitation: citation || 'KB-104: Failed 3DS Payment & Duplicate Hold Resolution',
        actionNotice: 'Auto-escalated to Human Support (Sensitive Payment Operation).',
      },
    };
  }

  if (intent === 'HUMAN_HANDOFF') {
    return {
      detectedIntent: intent,
      confidence: 0.94,
      shouldEscalate: {
        reason: `Customer explicitly requested human agent handoff: "${text.slice(0, 120)}"`,
        priority: 'High',
      },
      replyMessage: {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        content:
          'Of course—I’ve transferred your conversation to a live human support agent and preserved your full message context. Someone from our team will join shortly.',
        timestamp: now,
        intent,
        confidence: 0.94,
        orderCard: order,
        actionNotice: 'Escalated to Human Support Queue.',
      },
    };
  }

  // GENERAL_QUERY + KB fallback
  if (kbArticle) {
    return {
      detectedIntent: 'GENERAL_QUERY',
      confidence: 0.87,
      replyMessage: {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        content: `${kbArticle.content}`,
        timestamp: now,
        intent: 'GENERAL_QUERY',
        confidence: 0.87,
        kbCitation: `${kbArticle.id}: ${kbArticle.title}`,
      },
    };
  }

  // Low-confidence fallback check
  const lowConfidence = 0.54;
  if (settings.ai.autoEscalateLowConfidence && lowConfidence < settings.ai.confidenceThreshold) {
    return {
      detectedIntent: 'GENERAL_QUERY',
      confidence: lowConfidence,
      shouldEscalate: {
        reason: `Low AI confidence (${Math.round(lowConfidence * 100)}%) on query: "${text.slice(0, 100)}"`,
        priority: 'Medium',
      },
      replyMessage: {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        content:
          'I want to make sure you get an accurate answer, and my confidence on this specific question is below our threshold. I’ve flagged this thread for a human specialist—feel free to share an Order ID (like `ORD-10421`) if this relates to a purchase!',
        timestamp: now,
        intent: 'GENERAL_QUERY',
        confidence: lowConfidence,
        actionNotice: `Auto-escalated due to confidence (${Math.round(lowConfidence * 100)}%) < threshold (${Math.round(
          settings.ai.confidenceThreshold * 100
        )}%).`,
      },
    };
  }

  return {
    detectedIntent: 'GENERAL_QUERY',
    confidence: 0.72,
    replyMessage: {
      id: `msg-${Date.now()}`,
      sender: 'ai',
      content:
        'I can help you track orders, check refund or return eligibility, cancel unshipped orders, or answer shipping & warranty questions. Try mentioning an Order ID like `ORD-10421` or asking about our 30-day refund policy.',
      timestamp: now,
      intent: 'GENERAL_QUERY',
      confidence: 0.72,
    },
  };
}
