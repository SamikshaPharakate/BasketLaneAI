import type { Request, Response } from 'express';
import * as convService from '../services/conversation.service.js';
import { sendCreated, sendSuccess, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';
import { assertOwnership, scopeEmailFor } from '../utils/ownership.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await convService.listConversations(req.query as never, scopeEmailFor(req.user), req.user);
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const conv = await convService.getConversation(req.params.id, scopeEmailFor(req.user), req.user);
  sendSuccess(res, conv);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  await assertOwnership(req.body.customerEmail, req, 'conversation');
  const conv = await convService.createConversation(req.body);
  sendCreated(res, conv);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const conv = await convService.updateConversation(req.params.id, req.body, scopeEmailFor(req.user), req.user);
  sendSuccess(res, conv);
});

export const addMessage = asyncHandler(async (req: Request, res: Response) => {
  const conv = await convService.addMessage(
    req.params.id,
    req.body,
    req.user ? { id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role } : undefined,
  );
  sendSuccess(res, conv);
});

export const clearMessages = asyncHandler(async (req: Request, res: Response) => {
  const conv = await convService.clearConversationMessages(req.params.id, scopeEmailFor(req.user), req.user);
  sendSuccess(res, conv);
});

export const escalate = asyncHandler(async (req: Request, res: Response) => {
  const esc = await convService.escalateConversation(
    req.params.id,
    req.body.reason ?? 'Manual escalation',
    req.body.priority ?? 'Medium',
    scopeEmailFor(req.user),
    req.user,
  );
  void logAudit({
    actor: req.user,
    action: 'conversation.escalate',
    entity: 'Escalation',
    entityId: esc._id?.toString(),
    metadata: { conversationId: req.params.id, priority: esc.priority },
    req,
  });
  sendCreated(res, esc);
});
