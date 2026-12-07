import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, authorize('admin'));

router.get('/overview', analyticsController.overview);
router.get('/conversations', analyticsController.conversations);
router.get('/ai-performance', analyticsController.aiPerformance);
router.get('/refunds', analyticsController.refunds);
router.get('/escalations', analyticsController.escalations);
router.get('/orders', analyticsController.orders);

export default router;
