import type { Request, Response } from 'express';
import * as refundService from '../services/refund.service.js';
import { sendCreated, sendSuccess, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await refundService.listRefunds(req.query as never);
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.getRefund(req.params.id);
  sendSuccess(res, refund);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.createRefund(req.body, req.user);
  sendCreated(res, refund);
});

export const approve = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.approveRefund(req.params.id, req.user!, req.body ?? {});
  sendSuccess(res, refund);
});

export const reject = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.rejectRefund(req.params.id, req.user!, req.body ?? {});
  sendSuccess(res, refund);
});

export const process = asyncHandler(async (req: Request, res: Response) => {
  const refund = await refundService.processRefund(req.params.id, req.user!);
  sendSuccess(res, refund);
});
