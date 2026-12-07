import { z } from 'zod';
import { CHANNELS, CONVERSATION_STATUSES, INTENT_TYPES, MESSAGE_SENDERS } from '../types/index.js';

export const createConversationSchema = z.object({
  customerName: z.string().trim().min(1).max(120),
  customerEmail: z.string().trim().email().max(255),
  channel: z.enum(CHANNELS).default('Web Chat'),
  linkedOrderNumber: z.string().trim().max(40).optional(),
});

export const updateConversationSchema = z.object({
  status: z.enum(CONVERSATION_STATUSES).optional(),
  intent: z.enum(INTENT_TYPES).optional(),
  satisfactionScore: z.number().min(1).max(5).optional(),
  linkedOrderNumber: z.string().trim().max(40).optional(),
  assignedAgentId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
});

export const addMessageSchema = z.object({
  sender: z.enum(MESSAGE_SENDERS).default('customer'),
  content: z.string().trim().min(1).max(4000),
  intent: z.enum(INTENT_TYPES).optional(),
  confidence: z.number().min(0).max(1).optional(),
  kbCitation: z.string().trim().max(300).optional(),
  orderCardOrderId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
});

export const conversationQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(CONVERSATION_STATUSES).optional(),
  intent: z.enum(INTENT_TYPES).optional(),
  channel: z.enum(CHANNELS).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
export type AddMessageInput = z.infer<typeof addMessageSchema>;
