import { z } from 'zod';
import { RETURN_STATUSES, RETURN_TYPES } from '../types/index.js';

export const createReturnSchema = z.object({
  orderNumber: z.string().trim().min(1).max(40),
  type: z.enum(RETURN_TYPES),
  reason: z.string().trim().min(3).max(1000),
  itemCondition: z.string().trim().max(300).optional().default(''),
});

export const reviewReturnSchema = z.object({
  status: z.enum(RETURN_STATUSES),
  note: z.string().trim().max(1000).optional(),
});

export const returnQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(RETURN_STATUSES).optional(),
  type: z.enum(RETURN_TYPES).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
