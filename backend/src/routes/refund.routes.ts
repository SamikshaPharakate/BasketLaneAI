import { Router } from 'express';
import * as refundController from '../controllers/refund.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createRefundSchema, refundQuerySchema, reviewRefundSchema } from '../validators/refund.validator.js';

const router = Router();
router.use(authenticate);

router.get('/', validate(refundQuerySchema, 'query'), refundController.list);
router.get('/:id', refundController.getById);
router.post('/', authorize('admin', 'agent'), validate(createRefundSchema), refundController.create);
router.patch('/:id/approve', authorize('admin', 'agent'), validate(reviewRefundSchema), refundController.approve);
router.patch('/:id/reject', authorize('admin', 'agent'), validate(reviewRefundSchema), refundController.reject);
router.patch('/:id/process', authorize('admin'), refundController.process);

export default router;
