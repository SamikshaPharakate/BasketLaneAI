import { Router } from 'express';
import authRoutes from './auth.routes.js';
import orderRoutes from './order.routes.js';
import conversationRoutes from './conversation.routes.js';
import refundRoutes from './refund.routes.js';
import escalationRoutes from './escalation.routes.js';
import knowledgeRoutes from './knowledge.routes.js';
import analyticsRoutes from './analytics.routes.js';
import securityRoutes from './security.routes.js';
import settingsRoutes from './settings.routes.js';
import userRoutes from './user.routes.js';
import notificationRoutes from './notification.routes.js';
import returnRoutes from './return.routes.js';
import auditRoutes from './audit.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/orders', orderRoutes);
router.use('/conversations', conversationRoutes);
router.use('/refunds', refundRoutes);
router.use('/escalations', escalationRoutes);
router.use('/knowledge', knowledgeRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/security', securityRoutes);
router.use('/settings', settingsRoutes);
router.use('/users', userRoutes);
router.use('/notifications', notificationRoutes);
router.use('/returns', returnRoutes);
router.use('/audit-logs', auditRoutes);

export default router;
