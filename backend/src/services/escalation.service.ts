import { ApiError } from '../utils/ApiError.js';
import { Escalation } from '../models/Escalation.js';
import { Conversation } from '../models/Conversation.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { User } from '../models/User.js';
import type { CreateEscalationInput } from '../validators/escalation.validator.js';
import { getPagination, sanitizeLike } from '../utils/helpers.js';

interface StaffActor {
  id: string;
  name: string;
  email?: string;
  role: string;
}

async function assertAgentTicketAccess(
  esc: { assignedAgentId?: unknown } | null,
  actor?: StaffActor,
  actionLabel = 'access escalation',
) {
  if (!esc || !actor || actor.role !== 'agent') return;
  const assignedId =
    esc.assignedAgentId && typeof esc.assignedAgentId === 'object' && '_id' in esc.assignedAgentId
      ? String((esc.assignedAgentId as { _id: unknown })._id)
      : esc.assignedAgentId
        ? String(esc.assignedAgentId)
        : undefined;
  if (assignedId && assignedId !== String(actor.id)) {
    await SecurityEvent.create({
      type: 'Unauthorized Access',
      severity: 'High',
      sourceUser: actor.email,
      promptSnippet: `Agent attempted to ${actionLabel} assigned to another agent`,
      blockedAction: 'cross_agent_ticket_access',
      status: 'Blocked',
    });
    throw ApiError.forbidden('You can only access escalations assigned to you');
  }
}

export async function listEscalations(
  query: {
    search?: string;
    status?: string;
    priority?: string;
    assignedAgentId?: string;
    unassigned?: string;
    page?: number;
    limit?: number;
  },
  actor?: StaffActor,
) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  const andFilters: Record<string, unknown>[] = [];
  if (actor?.role === 'agent') {
    andFilters.push({
      $or: [{ assignedAgentId: actor.id }, { assignedAgentId: { $exists: false } }, { assignedAgentId: null }],
    });
  }
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.assignedAgentId) filter.assignedAgentId = query.assignedAgentId;
  if (query.unassigned === 'true') filter.assignedAgentId = { $exists: false };
  if (query.search) {
    const rx = new RegExp(sanitizeLike(query.search), 'i');
    andFilters.push({ $or: [{ customerName: rx }, { customerEmail: rx }, { orderNumber: rx }, { reason: rx }] });
  }
  if (andFilters.length) filter.$and = andFilters;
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

export async function getEscalation(id: string, actor?: StaffActor) {
  const esc = await Escalation.findById(id)
    .populate('assignedAgentId', 'name email role')
    .populate('conversationId')
    .lean();
  if (!esc) throw ApiError.notFound('Escalation not found');
  await assertAgentTicketAccess(esc, actor, 'view escalation');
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

export async function assignEscalation(id: string, agentId: string, actor: StaffActor) {
  const agent = await User.findById(agentId);
  if (!agent) throw ApiError.notFound('Agent not found');
  if (agent.role !== 'agent' && agent.role !== 'admin') {
    throw ApiError.badRequest('User is not a support agent');
  }
  const esc = await Escalation.findById(id);
  if (!esc) throw ApiError.notFound('Escalation not found');
  await assertAgentTicketAccess(esc, actor, 'reassign escalation');
  if (actor.role === 'agent' && String(agentId) !== String(actor.id)) {
    throw ApiError.forbidden('Support agents can only self-assign unassigned escalations');
  }
  esc.assignedAgentId = agent._id;
  esc.assignedAgentName = agent.name;
  if (esc.status === 'Open') esc.status = 'In Progress';
  esc.notes.push({
    author: actor.name,
    authorId: actor.id as never,
    role: actor.role === 'admin' ? 'admin' : 'agent',
    content: `Assigned to ${agent.name}`,
    createdAt: new Date(),
  });
  await esc.save();
  return getEscalation(esc.id);
}

export async function resolveEscalation(id: string, actor: StaffActor, note?: string) {
  const esc = await Escalation.findById(id);
  if (!esc) throw ApiError.notFound('Escalation not found');
  await assertAgentTicketAccess(esc, actor, 'resolve escalation');
  esc.status = 'Resolved';
  esc.resolvedAt = new Date();
  if (note) {
    esc.notes.push({
      author: actor.name,
      authorId: actor.id as never,
      role: actor.role === 'admin' ? 'admin' : 'agent',
      content: note,
      createdAt: new Date(),
    });
  }
  await esc.save();
  if (esc.conversationId) {
    await Conversation.findByIdAndUpdate(esc.conversationId, { status: 'Closed' });
  }
  return getEscalation(esc.id);
}

export async function reopenEscalation(id: string, actor: StaffActor, note?: string) {
  const esc = await Escalation.findById(id);
  if (!esc) throw ApiError.notFound('Escalation not found');
  await assertAgentTicketAccess(esc, actor, 'reopen escalation');
  if (esc.status !== 'Resolved') {
    throw ApiError.conflict('Only resolved escalations can be reopened');
  }
  esc.status = 'Reopened';
  esc.reopenedAt = new Date();
  esc.resolvedAt = undefined;
  if (note) {
    esc.notes.push({
      author: actor.name,
      authorId: actor.id as never,
      role: actor.role === 'admin' ? 'admin' : 'agent',
      content: note,
      createdAt: new Date(),
    });
  }
  await esc.save();
  if (esc.conversationId) {
    await Conversation.findByIdAndUpdate(esc.conversationId, { status: 'Escalated' });
  }
  return getEscalation(esc.id);
}

export async function addEscalationNote(id: string, content: string, actor: StaffActor) {
  const esc = await Escalation.findById(id);
  if (!esc) throw ApiError.notFound('Escalation not found');
  await assertAgentTicketAccess(esc, actor, 'add note to escalation');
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
