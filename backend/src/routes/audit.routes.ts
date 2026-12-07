import { Router } from 'express';
import { z } from 'zod';
import * as auditController from '../controllers/audit.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const auditQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  action: z.string().trim().max(100).optional(),
  entity: z.string().trim().max(60).optional(),
  actorRole: z.enum(['admin', 'agent', 'customer']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const router = Router();
router.use(authenticate, authorize('admin'));

router.get('/', validate(auditQuerySchema, 'query'), auditController.list);

export default router;
