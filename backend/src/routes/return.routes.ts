import { Router } from 'express';
import * as returnController from '../controllers/return.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createReturnSchema, returnQuerySchema, reviewReturnSchema } from '../validators/return.validator.js';

const router = Router();
router.use(authenticate);

router.get('/', validate(returnQuerySchema, 'query'), returnController.list);
router.get('/:id', returnController.getById);
router.post('/', validate(createReturnSchema), returnController.create);
router.patch('/:id/review', authorize('admin', 'agent'), validate(reviewReturnSchema), returnController.review);

export default router;
