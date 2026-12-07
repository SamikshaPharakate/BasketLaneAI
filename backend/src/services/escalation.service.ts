import { ApiError } from '../utils/ApiError.js';
import { Escalation } from '../models/Escalation.js';
import { Conversation } from '../models/Conversation.js';
import { User } from '../models/User.js';
import type { CreateEscalationInput } from '../validators/escalation.validator.js';
import { getPagination, sanitizeLike } from '../utils/helpers.js';

export async function listEscalations(query: {
  search?: string;
  status?: string;
  priority?: string;
  assignedAgentId?: string;
  unassigned?: string;
  page?: number;
  limit?: number;
}) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.assignedAgentId) filter.assignedAgentId = query.assignedAgentId;
  if (query.unassigned === 'true') filter.assignedAgentId = { $exists: false };
  if (query.search) {
    const rx = new RegExp(sanitizeLike(query.search), 'i');
    filter.$or = [{ customerName: rx }, { customerEmail: rx }, { orderNumber: rx }, { reason: rx }];
  }
  const [items, total] = await Promise.all([
    Escalation.find(filter)
      .populate('assignedAgentId', 'name email role')
      .populate('conversationId', 'customerName status intent')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Escalation.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}

export async function getEscalation(id: string) {
  const esc = await Escalation.findById(id)
    .populate('assignedAgentId', 'name email role')
    .populate('conversationId')
    .lean();
  if (!esc) throw ApiError.notFound('Escalation not found');
  return esc;
}

export async function createEscalation(input: CreateEscalationInput) {
  const conversationId = input.conversationId;
  const esc = await Escalation.create({
    conversationId,
    orderNumber: input.orderNumber,
    customerName: input.customerName,
    customerEmail: input.customerEmail.toLowerCase(),
    priority: input.priority,
    reason: input.reason,
    intent: input.intent,
    aiConfidence: input.aiConfidence ?? 0.5,
    status: 'Open',
  });
  if (conversationId) {
    await Conversation.findByIdAndUpdate(conversationId, { status: 'Escalated', escalatedAt: new Date() });
  }
  return getEscalation(esc.id);
}

export async function assignEscalation(id: string, agentId: string, actor: { id: string; name: string }) {
  const agent = await User.findById(agentId);
  if (!agent) throw ApiError.notFound('Agent not found');
  if (agent.role !== 'agent' && agent.role !== 'admin') {
    throw ApiError.badRequest('User is not a support agent');
  }
  const esc = await Escalation.findById(id);
  if (!esc) throw ApiError.notFound('Escalation not found');
  esc.assignedAgentId = agent._id;
  esc.assignedAgentName = agent.name;
  if (esc.status === 'Open') esc.status = 'In Progress';
  esc.notes.push({
    author: actor.name,
    authorId: actor.id as never,
    role: actor.id ? 'admin' : 'agent',
    content: `Assigned to ${agent.name}`,
    createdAt: new Date(),
  });
  await esc.save();
  return getEscalation(esc.id);
}

export async function resolveEscalation(id: string, actor: { id: string; name: string }, note?: string) {
  const esc = await Escalation.findById(id);
  if (!esc) throw ApiError.notFound('Escalation not found');
  esc.status = 'Resolved';
  esc.resolvedAt = new Date();
  if (note) {
    esc.notes.push({ author: actor.name, authorId: actor.id as never, role: 'admin', content: note, createdAt: new Date() });
  }
  await esc.save();
  if (esc.conversationId) {
    await Conversation.findByIdAndUpdate(esc.conversationId, { status: 'Closed' });
  }
  return getEscalation(esc.id);
}

export async function reopenEscalation(id: string, actor: { id: string; name: string }, note?: string) {
  const esc = await Escalation.findById(id);
  if (!esc) throw ApiError.notFound('Escalation not found');
  if (esc.status !== 'Resolved') {
    throw ApiError.conflict('Only resolved escalations can be reopened');
  }
  esc.status = 'Reopened';
  esc.reopenedAt = new Date();
  esc.resolvedAt = undefined;
  if (note) {
    esc.notes.push({ author: actor.name, authorId: actor.id as never, role: 'admin', content: note, createdAt: new Date() });
  }
  await esc.save();
  if (esc.conversationId) {
    await Conversation.findByIdAndUpdate(esc.conversationId, { status: 'Escalated' });
  }
  return getEscalation(esc.id);
}

export async function addEscalationNote(id: string, content: string, actor: { id: string; name: string; role: string }) {
  const esc = await Escalation.findById(id);
  if (!esc) throw ApiError.notFound('Escalation not found');
  esc.notes.push({
    author: actor.name,
    authorId: actor.id as never,
    role: actor.role === 'admin' ? 'admin' : 'agent',
    content,
    createdAt: new Date(),
  });
  await esc.save();
  return getEscalation(esc.id);
}
