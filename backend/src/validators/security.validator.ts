import { z } from 'zod';
import { SECURITY_EVENT_STATUSES, SECURITY_EVENT_TYPES } from '../types/index.js';

export const securityQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  type: z.enum(SECURITY_EVENT_TYPES).optional(),
  status: z.enum(SECURITY_EVENT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const updateSecurityEventSchema = z.object({
  status: z.enum(SECURITY_EVENT_STATUSES),
});
