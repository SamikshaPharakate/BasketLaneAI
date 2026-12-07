import type { Request, Response } from 'express';
import * as auditService from '../services/audit.service.js';
import { paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await auditService.listAuditLogs(req.query as never);
  res.json(paginatedResponse(items, total, page, limit));
});
