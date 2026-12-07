import { Router } from 'express';
import * as orderController from '../controllers/order.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createOrderSchema, orderQuerySchema, updateOrderStatusSchema } from '../validators/order.validator.js';

const router = Router();
router.use(authenticate);

router.get('/', validate(orderQuerySchema, 'query'), orderController.list);
router.get('/track/:orderId', orderController.track);
router.get('/:id', orderController.getById);
router.post('/', authorize('admin'), validate(createOrderSchema), orderController.create);
router.patch('/:id/status', authorize('admin', 'agent'), validate(updateOrderStatusSchema), orderController.updateStatus);

export default router;
