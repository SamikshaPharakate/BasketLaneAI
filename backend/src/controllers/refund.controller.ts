import type { Request, Response } from 'express';
import * as refundService from '../services/refund.service.js';
import { sendCreated, sendSuccess, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';
import { notifyUser } from '../services/notification.service.js';
import { scopeEmailFor } from '../utils/ownership.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await refundService.listRefunds(req.query as never, scopeEmailFor(req.user));
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.getRefund(req.params.id, scopeEmailFor(req.user));
  sendSuccess(res, refund);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.createRefund(req.body, req.user);
  void logAudit({
    actor: req.user,
    action: 'refund.create',
    entity: 'Refund',
    entityId: refund._id?.toString(),
    metadata: { orderNumber: refund.orderNumber, amount: refund.amount, eligibility: refund.eligibility },
    req,
  });
  sendCreated(res, refund);
});

export const approve = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.approveRefund(req.params.id, req.user!, req.body ?? {});
  void logAudit({ actor: req.user, action: 'refund.approve', entity: 'Refund', entityId: refund._id?.toString(), req });
  void notifyUser(undefined, 'refund', 'Refund approved', `Refund for ${refund.orderNumber} approved by ${req.user!.name}`, '/refunds');
  sendSuccess(res, refund);
});

export const reject = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.rejectRefund(req.params.id, req.user!, req.body ?? {});
  void logAudit({ actor: req.user, action: 'refund.reject', entity: 'Refund', entityId: refund._id?.toString(), req });
  void notifyUser(undefined, 'refund', 'Refund rejected', `Refund for ${refund.orderNumber} rejected by ${req.user!.name}`, '/refunds');
  sendSuccess(res, refund);
});

export const process = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.processRefund(req.params.id, req.user!);
  void logAudit({ actor: req.user, action: 'refund.process', entity: 'Refund', entityId: refund._id?.toString(), metadata: { ref: refund.paymentReference }, req });
  void notifyUser(undefined, 'refund', 'Refund processed', `Refund ${refund.paymentReference} processed for ${refund.orderNumber}`, '/refunds');
  sendSuccess(res, refund);
});
