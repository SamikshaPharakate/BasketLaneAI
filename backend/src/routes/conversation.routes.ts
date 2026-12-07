import { Router } from 'express';
import * as convController from '../controllers/conversation.controller.js';
import { authenticate } from '../middleware/auth.js';
import { chatLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  addMessageSchema,
  conversationQuerySchema,
  createConversationSchema,
  updateConversationSchema,
} from '../validators/conversation.validator.js';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

router.get('/', validate(conversationQuerySchema, 'query'), convController.list);
router.post('/', validate(createConversationSchema), convController.create);
router.get('/:id', convController.getById);
router.patch('/:id', validate(updateConversationSchema), convController.update);
router.post('/:id/messages', chatLimiter, validate(addMessageSchema), convController.addMessage);
router.delete('/:id/messages', convController.clearMessages);
router.post(
  '/:id/escalate',
  validate(z.object({ reason: z.string().max(1000).optional(), priority: z.enum(['Critical', 'High', 'Medium', 'Low']).optional() })),
  convController.escalate,
);

export default router;
