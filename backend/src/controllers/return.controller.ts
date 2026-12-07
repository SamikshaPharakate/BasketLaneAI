import type { Request, Response } from 'express';
import * as returnService from '../services/return.service.js';
import { sendCreated, sendSuccess, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';
import { scopeEmailFor } from '../utils/ownership.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await returnService.listReturns(req.query as never, scopeEmailFor(req.user));
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await returnService.getReturn(req.params.id, scopeEmailFor(req.user)));
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const ret = await returnService.createReturn(req.body, req.user);
  void logAudit({
    actor: req.user,
    action: 'return.create',
    entity: 'ReturnRequest',
    entityId: ret._id?.toString(),
    metadata: { orderNumber: ret.orderNumber, type: ret.type },
    req,
  });
  sendCreated(res, ret);
});

export const review = asyncHandler(async (req: Request, res: Response) => {
  const ret = await returnService.reviewReturn(req.params.id, req.body, req.user!);
  void logAudit({ actor: req.user, action: 'return.review', entity: 'ReturnRequest', entityId: ret._id?.toString(), metadata: { status: req.body.status }, req });
  sendSuccess(res, ret);
});
