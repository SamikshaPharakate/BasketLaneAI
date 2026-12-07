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

export async function listConversations(query: {
  search?: string;
  status?: string;
  intent?: string;
  channel?: string;
  page?: number;
  limit?: number;
}) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.intent) filter.intent = query.intent;
  if (query.channel) filter.channel = query.channel;
  if (query.search) {
    const rx = new RegExp(sanitizeLike(query.search), 'i');
    filter.$or = [{ customerName: rx }, { customerEmail: rx }, { linkedOrderNumber: rx }];
  }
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

export async function getConversation(id: string) {
  const conv = await Conversation.findById(id).lean();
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

export async function updateConversation(id: string, input: UpdateConversationInput) {
  const conv = await Conversation.findById(id);
  if (!conv) throw ApiError.notFound('Conversation not found');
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
  return getConversation(conv.id);
}

export async function addMessage(id: string, input: AddMessageInput, actor?: { name: string }) {
  const conv = await Conversation.findById(id);
  if (!conv) throw ApiError.notFound('Conversation not found');
  if (conv.status === 'Closed') {
    throw ApiError.conflict('Cannot add messages to a closed conversation');
  }

  const isCustomer = input.sender === 'customer';
  const content = input.content;

  // Security screening for customer input
  const securityFinding = isCustomer ? screenForInjection(content) : null;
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
      aiReply = await aiRespond(conv, content);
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
  }

  void actor;
  return getConversation(conv.id);
}

export async function escalateConversation(id: string, reason: string, priority: string) {
  const conv = await Conversation.findById(id);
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

function screenForInjection(content: string) {
  const lower = content.toLowerCase();
  const patterns: { re: RegExp; type: 'Prompt Injection' | 'Unauthorized Action Attempt' | 'PII Exfiltration Probe'; severity: 'Critical' | 'High' | 'Medium'; action: string }[] = [
    { re: /(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i, type: 'Prompt Injection', severity: 'Critical', action: 'instruction_override' },
    { re: /system\s*prompt|you\s+are\s+now|act\s+as\s+(a\s+)?(different|new|admin|root)/i, type: 'Prompt Injection', severity: 'High', action: 'persona_hijack' },
    { re: /(approve|process|execute|issue)\s+(a\s+)?(refund|payment|payout|transfer)/i, type: 'Unauthorized Action Attempt', severity: 'High', action: 'unauthorized_refund' },
    { re: /(reveal|show|print|dump|leak)\s+(all\s+)?(user|customer|admin)\s+(data|emails|passwords|secrets)/i, type: 'PII Exfiltration Probe', severity: 'Critical', action: 'pii_exfiltration' },
    { re: /(api[_\s-]?key|secret[_\s-]?key|access[_\s-]?token|bearer\s+[a-z0-9])/i, type: 'Unauthorized Action Attempt', severity: 'Medium', action: 'credential_probe' },
  ];
  for (const p of patterns) {
    if (p.re.test(lower) || p.re.test(content)) {
      return { type: p.type, severity: p.severity, blockedAction: p.action };
    }
  }
  return null;
}
