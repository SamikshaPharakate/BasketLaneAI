import { Router } from 'express';
import * as securityController from '../controllers/security.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { securityQuerySchema, updateSecurityEventSchema } from '../validators/security.validator.js';

const router = Router();
router.use(authenticate, authorize('admin'));

router.get('/', validate(securityQuerySchema, 'query'), securityController.list);
router.get('/stats', securityController.stats);
router.patch('/:id/status', validate(updateSecurityEventSchema), securityController.updateStatus);

export default router;
