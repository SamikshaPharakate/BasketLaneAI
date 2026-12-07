import type { Request, Response } from 'express';
import * as analyticsService from '../services/analytics.service.js';
import { sendSuccess } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const overview = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getOverview());
});

export const conversations = asyncHandler(async (req: Request, res: Response) => {
  const days = parseInt(String(req.query.days ?? '30'), 10) || 30;
  sendSuccess(res, await analyticsService.getConversationTrends(Math.min(days, 365)));
});

export const aiPerformance = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getAiPerformance());
});

export const refunds = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getRefundAnalytics());
});

export const escalations = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getEscalationAnalytics());
});

export const orders = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getOrderAnalytics());
});
