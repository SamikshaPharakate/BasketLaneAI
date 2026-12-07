import { z } from 'zod';
import { ESCALATION_PRIORITIES, ESCALATION_STATUSES, INTENT_TYPES } from '../types/index.js';

export const createEscalationSchema = z.object({
  conversationId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  orderNumber: z.string().trim().max(40).optional(),
  customerName: z.string().trim().min(1).max(120),
  customerEmail: z.string().trim().email().max(255),
  priority: z.enum(ESCALATION_PRIORITIES).default('Medium'),
  reason: z.string().trim().min(3).max(1000),
  intent: z.enum(INTENT_TYPES).default('GENERAL_QUERY'),
  aiConfidence: z.number().min(0).max(1).optional(),
});

export const assignEscalationSchema = z.object({
  agentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid agent id'),
});

export const escalationQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(ESCALATION_STATUSES).optional(),
  priority: z.enum(ESCALATION_PRIORITIES).optional(),
  assignedAgentId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  unassigned: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const addNoteSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});

export type CreateEscalationInput = z.infer<typeof createEscalationSchema>;
export type AssignEscalationInput = z.infer<typeof assignEscalationSchema>;
