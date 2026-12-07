import type { Request, Response } from 'express';
import * as securityService from '../services/security.service.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await securityService.listSecurityEvents(req.query as never);
  res.json(paginatedResponse(items, total, page, limit));
});

export const stats = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await securityService.getSecurityStats());
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const event = await securityService.updateSecurityEventStatus(req.params.id, req.body.status, req.user!.id);
  if (!event) throw ApiError.notFound('Security event not found');
  void logAudit({
    actor: req.user,
    action: 'security.update_status',
    entity: 'SecurityEvent',
    entityId: req.params.id,
    metadata: { status: req.body.status },
    req,
  });
  sendSuccess(res, event);
});
