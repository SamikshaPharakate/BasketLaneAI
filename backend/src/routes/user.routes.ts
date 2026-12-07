import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/agents', authorize('admin', 'agent'), userController.listAgents);
router.get('/', authorize('admin'), userController.listAll);
router.post('/', authorize('admin'), userController.create);
router.patch('/:id', authorize('admin'), userController.update);
router.delete('/:id', authorize('admin'), userController.remove);

export default router;
