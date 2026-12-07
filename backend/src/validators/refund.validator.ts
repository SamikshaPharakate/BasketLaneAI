import { z } from 'zod';
import { REFUND_STATUSES } from '../types/index.js';

export const createRefundSchema = z.object({
  orderId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid order id').optional(),
  orderNumber: z.string().trim().min(1).max(40),
  amount: z.number().positive('Amount must be greater than 0'),
  reason: z.string().trim().min(3).max(1000),
  requestedBy: z.enum(['AI Agent', 'Customer', 'Support Agent']).optional(),
});

export const reviewRefundSchema = z.object({
  note: z.string().trim().max(1000).optional(),
});

export const refundQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(REFUND_STATUSES).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type CreateRefundInput = z.infer<typeof createRefundSchema>;
export type ReviewRefundInput = z.infer<typeof reviewRefundSchema>;
