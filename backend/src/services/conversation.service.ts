import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';
import { Conversation } from '../models/Conversation.js';
import { Order } from '../models/Order.js';
import { Escalation } from '../models/Escalation.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import type {
  CreateConversationInput,
  UpdateConversationInput,
  AddMessageInput,
} from '../validators/conversation.validator.js';
import { getPagination, sanitizeLike } from '../utils/helpers.js';
import { aiRespond } from './ai/intentClassifier.js';
import { scanUntrustedText } from './security/promptGuard.js';
import { ensureToolActions } from './security/toolActions.js';
import { executeTool } from './security/toolPermissions.js';

interface ActorInfo {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
}

export async function listConversations(query: {
  search?: string;
  status?: string;
  intent?: string;
  channel?: string;
  page?: number;
  limit?: number;
}, scopeEmail?: string, actor?: ActorInfo) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  const andFilters: Record<string, unknown>[] = [];
  if (scopeEmail) filter.customerEmail = scopeEmail;
  if (actor?.role === 'agent' && actor.id) {
    andFilters.push({
      $or: [{ assignedAgentId: actor.id }, { assignedAgentId: { $exists: false } }, { assignedAgentId: null }],
    });
  }
  if (query.status) filter.status = query.status;
  if (query.intent) filter.intent = query.intent;
  if (query.channel) filter.channel = query.channel;
  if (query.search) {
    const rx = new RegExp(sanitizeLike(query.search), 'i');
    andFilters.push({ $or: [{ customerName: rx }, { customerEmail: rx }, { linkedOrderNumber: rx }] });
  }
  if (andFilters.length) filter.$and = andFilters;
  const [items, total] = await Promise.all([
    Conversation.find(filter)
      .select('-messages')
      .sort({ lastMessageAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Conversation.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}

async function assertConvScope(conv: { customerEmail?: string; assignedAgentId?: unknown } | null, scopeEmail?: string, actor?: ActorInfo) {
  if (scopeEmail) {
    if (!conv || conv.customerEmail?.toLowerCase() !== scopeEmail.toLowerCase()) {
      await SecurityEvent.create({
        type: 'Unauthorized Access',
        severity: 'High',
        sourceUser: scopeEmail,
        promptSnippet: 'Attempted access to conversation outside customer scope',
        blockedAction: 'cross_customer_access',
        status: 'Blocked',
      });
      throw ApiError.forbidden('You can only access your own conversations');
    }
  }
  if (actor?.role === 'agent' && conv?.assignedAgentId && String(conv.assignedAgentId) !== String(actor.id)) {
    await SecurityEvent.create({
      type: 'Unauthorized Access',
      severity: 'High',
      sourceUser: actor.email,
      promptSnippet: 'Agent attempted to access conversation assigned to another agent',
      blockedAction: 'cross_agent_conversation_access',
      status: 'Blocked',
    });
    throw ApiError.forbidden('You can only access conversations assigned to you');
  }
}

export async function getConversation(id: string, scopeEmail?: string, actor?: ActorInfo) {
  const conv = await Conversation.findById(id).lean();
  await assertConvScope(conv, scopeEmail, actor);
  if (!conv) throw ApiError.notFound('Conversation not found');
  // Hydrate order cards referenced by messages
  const orderIds = conv.messages
    .map((m) => m.orderCardOrderId)
    .filter(Boolean)
    .map((oid) => oid!.toString());
  const uniqueIds = [...new Set(orderIds)];
  const orders = uniqueIds.length
    ? await Order.find({ _id: { $in: uniqueIds } }).lean()
    : [];
  const orderMap = new Map(orders.map((o) => [String(o._id), o]));
  return {
    ...conv,
    messages: conv.messages.map((m) => ({
      ...m,
      id: String(m._id),
      timestamp: m.createdAt,
      orderCard: m.orderCardOrderId ? orderMap.get(String(m.orderCardOrderId)) ?? null : null,
    })),
  };
}

export async function createConversation(input: CreateConversationInput) {
  const conv = await Conversation.create({
    customerName: input.customerName,
    customerEmail: input.customerEmail.toLowerCase(),
    channel: input.channel,
    linkedOrderNumber: input.linkedOrderNumber,
    lastMessageAt: new Date(),
  });
  return getConversation(conv.id);
}

export async function updateConversation(id: string, input: UpdateConversationInput, scopeEmail?: string, actor?: ActorInfo) {
  const conv = await Conversation.findById(id);
  await assertConvScope(conv, scopeEmail, actor);
  if (!conv) throw ApiError.notFound('Conversation not found');
  if (actor?.role === 'customer' && (input.status !== undefined || input.intent !== undefined || input.assignedAgentId !== undefined || input.linkedOrderNumber !== undefined)) {
    throw ApiError.forbidden('Customers can only submit satisfaction ratings');
  }
  if (actor?.role === 'agent' && input.assignedAgentId !== undefined && String(input.assignedAgentId) !== String(actor.id)) {
    throw ApiError.forbidden('Support agents can only self-assign conversations');
  }
  const data: Record<string, unknown> = {};
  if (input.status !== undefined) {
    data.status = input.status;
    if (input.status === 'AI Resolved') data.resolvedAt = new Date();
    if (input.status === 'Closed') data.resolvedAt = conv.resolvedAt ?? new Date();
  }
  if (input.intent !== undefined) data.intent = input.intent;
  if (input.satisfactionScore !== undefined) data.satisfactionScore = input.satisfactionScore;
  if (input.linkedOrderNumber !== undefined) data.linkedOrderNumber = input.linkedOrderNumber;
  if (input.assignedAgentId !== undefined) data.assignedAgentId = input.assignedAgentId;
  Object.assign(conv, data);
  await conv.save();
  return getConversation(conv.id, scopeEmail, actor);
}

export async function addMessage(
  id: string,
  input: AddMessageInput,
  actor?: { id?: string; name: string; email?: string; role?: string },
) {
  const conv = await Conversation.findById(id);
  await assertConvScope(conv, actor?.role === 'customer' ? actor.email?.toLowerCase() : undefined, actor);
  if (!conv) throw ApiError.notFound('Conversation not found');
  if (conv.status === 'Closed') {
    throw ApiError.conflict('Cannot add messages to a closed conversation');
  }
  if (actor?.role === 'customer' && input.sender !== 'customer') {
    throw ApiError.forbidden('Customers can only send customer messages');
  }
  if ((actor?.role === 'agent' || actor?.role === 'admin') && (input.sender === 'ai' || input.sender === 'system')) {
    throw ApiError.forbidden('Cannot spoof AI or system messages');
  }

  const isCustomer = input.sender === 'customer';
  const content = input.content;

  // Security screening for customer input — untrusted content
  const securityFinding = isCustomer ? scanUntrustedText(content) : null;
  if (securityFinding) {
    await SecurityEvent.create({
      type: securityFinding.type,
      severity: securityFinding.severity,
      sourceUser: conv.customerEmail,
      conversationId: conv._id,
      promptSnippet: content.slice(0, 200),
      blockedAction: securityFinding.blockedAction,
      status: 'Blocked',
    });
  }

  conv.messages.push({
    sender: input.sender,
    content: securityFinding ? '[Blocked by security policy]' : content,
    intent: input.intent,
    confidence: input.confidence,
    orderCardOrderId: input.orderCardOrderId ? new mongoose.Types.ObjectId(input.orderCardOrderId) : undefined,
    kbCitation: input.kbCitation,
    blockedSecurity: Boolean(securityFinding),
    createdAt: new Date(),
  });
  conv.lastMessageAt = new Date();

  let aiReply: { content: string; intent?: string; confidence?: number; orderCardOrderId?: string; kbCitation?: string; actionNotice?: string } | null = null;
  if (isCustomer) {
    if (securityFinding) {
      aiReply = {
        content: "I can't process that request. For your safety, this message was blocked by our security policy. If you need help, please rephrase your question or ask to speak with a human agent.",
        actionNotice: 'security_block',
      };
    } else {
      aiReply = await aiRespond(conv, content, actor?.role);
      // Track intent/confidence on conversation
      if (aiReply.intent) conv.intent = aiReply.intent as typeof conv.intent;
      if (aiReply.confidence !== undefined) conv.confidence = aiReply.confidence;
    }
  }
  await conv.save();

  if (aiReply) {
    conv.messages.push({
      sender: 'ai',
      content: aiReply.content,
      intent: aiReply.intent as never,
      confidence: aiReply.confidence,
      orderCardOrderId: aiReply.orderCardOrderId ? new mongoose.Types.ObjectId(aiReply.orderCardOrderId) : undefined,
      kbCitation: aiReply.kbCitation,
      actionNotice: aiReply.actionNotice,
      createdAt: new Date(),
    });
    conv.lastMessageAt = new Date();
    await conv.save();

    // Route AI-initiated side effects through the backend tool permission layer.
    // The AI can only create pending requests — approval stays human-only.
    ensureToolActions();
    const aiActor = { role: 'ai' as const, email: conv.customerEmail, name: 'AI Assistant' };
    try {
      if (aiReply.actionNotice === 'refund_recommended' && aiReply.orderCardOrderId) {
        const order = await Order.findById(aiReply.orderCardOrderId).lean();
        if (order) {
          const result = await executeTool(
            'refund.create_request',
            {
              orderNumber: order.orderNumber,
              amount: order.totalAmount,
              reason: `AI-recommended refund for order ${order.orderNumber}`,
              customerEmail: conv.customerEmail,
              conversationId: String(conv._id),
            },
            aiActor,
          );
          const refundData = result.data as { refundId?: string } | undefined;
          if (refundData?.refundId) {
            conv.messages.push({
              sender: 'system',
              content: 'A pending refund request was created and queued for human approval.',
              actionNotice: 'refund_pending_created',
              createdAt: new Date(),
            });
          }
        }
      } else if (aiReply.actionNotice === 'escalation_requested') {
        await executeTool(
          'conversation.escalate',
          { conversationId: String(conv._id), reason: 'Customer requested human agent', priority: 'Medium' },
          aiActor,
        );
        conv.status = 'Escalated';
        conv.escalatedAt = new Date();
      }
      await conv.save();
    } catch (err) {
      // Tool denial must never crash the chat — log and continue safely
      // eslint-disable-next-line no-console
      console.warn('AI tool execution denied/failed:', err instanceof Error ? err.message : err);
    }
  }

  void actor;
  return getConversation(conv.id);
}

export async function clearConversationMessages(id: string, scopeEmail?: string, actor?: ActorInfo) {
  const conv = await Conversation.findById(id);
  await assertConvScope(conv, scopeEmail, actor);
  if (!conv) throw ApiError.notFound('Conversation not found');
  conv.messages = [];
  conv.status = 'Active';
  conv.lastMessageAt = new Date();
  conv.messages.push({
    sender: 'ai',
    content: 'Conversation cleared. How can I assist you next?',
    intent: 'GENERAL_QUERY',
    confidence: 0.95,
    createdAt: new Date(),
  });
  await conv.save();
  return getConversation(conv.id, scopeEmail, actor);
}

export async function escalateConversation(id: string, reason: string, priority: string, scopeEmail?: string, actor?: ActorInfo) {
  const conv = await Conversation.findById(id);
  await assertConvScope(conv, scopeEmail, actor);
  if (!conv) throw ApiError.notFound('Conversation not found');
  conv.status = 'Escalated';
  conv.escalatedAt = new Date();
  await conv.save();
  const esc = await Escalation.create({
    conversationId: conv._id,
    orderNumber: conv.linkedOrderNumber,
    customerName: conv.customerName,
    customerEmail: conv.customerEmail,
    priority,
    reason,
    intent: conv.intent,
    aiConfidence: conv.confidence,
    status: 'Open',
  });
  return esc;
}

