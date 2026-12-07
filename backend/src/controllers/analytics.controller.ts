import type { Request, Response } from 'express';
import * as analyticsService from '../services/analytics.service.js';
import { sendSuccess } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function parseOptionalDays(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '' || raw === 'all') return undefined;
  const n = parseInt(String(raw), 10);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.min(n, 365);
}

export const overview = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getOverview(parseOptionalDays(req.query.days)));
});

export const conversations = asyncHandler(async (req: Request, res: Response) => {
  const days = parseOptionalDays(req.query.days) ?? 30;
  sendSuccess(res, await analyticsService.getConversationTrends(days));
});

export const aiPerformance = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getAiPerformance(parseOptionalDays(req.query.days)));
});

export const refunds = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getRefundAnalytics());
});

export const escalations = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getEscalationAnalytics(parseOptionalDays(req.query.days)));
});

export const orders = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await analyticsService.getOrderAnalytics());
});
