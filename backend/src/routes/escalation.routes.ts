import { Router } from 'express';
import * as escController from '../controllers/escalation.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  addNoteSchema,
  assignEscalationSchema,
  createEscalationSchema,
  escalationQuerySchema,
} from '../validators/escalation.validator.js';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

const noteBody = z.object({ note: z.string().trim().max(1000).optional() });

router.get('/', validate(escalationQuerySchema, 'query'), escController.list);
router.post('/', validate(createEscalationSchema), escController.create);
router.get('/:id', escController.getById);
router.patch('/:id/assign', validate(assignEscalationSchema), escController.assign);
router.patch('/:id/resolve', validate(noteBody), escController.resolve);
router.patch('/:id/reopen', validate(noteBody), escController.reopen);
router.post('/:id/notes', validate(addNoteSchema), escController.addNote);

export default router;
