import { Router } from 'express';
import * as kbController from '../controllers/knowledge.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { articleQuerySchema, createArticleSchema, updateArticleSchema } from '../validators/knowledge.validator.js';

const router = Router();

// Public read of published articles for AI/chat consumers; mutations require auth
router.get('/', validate(articleQuerySchema, 'query'), kbController.list);
router.get('/:id', kbController.getById);
router.post('/', authenticate, authorize('admin', 'agent'), validate(createArticleSchema), kbController.create);
router.patch('/:id', authenticate, authorize('admin', 'agent'), validate(updateArticleSchema), kbController.update);
router.delete('/:id', authenticate, authorize('admin'), kbController.remove);

export default router;
