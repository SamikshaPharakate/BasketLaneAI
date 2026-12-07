import type { Request, Response } from 'express';
import * as kbService from '../services/knowledge.service.js';
import { sendCreated, sendSuccess, sendNoContent, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await kbService.listArticles(req.query as never);
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const article = await kbService.getArticle(req.params.id);
  sendSuccess(res, article);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const article = await kbService.createArticle(req.body, { name: req.user?.name ?? 'Support Team', id: req.user?.id });
  sendCreated(res, article);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const article = await kbService.updateArticle(req.params.id, req.body, { name: req.user?.name ?? 'Support Team' });
  sendSuccess(res, article);
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  await kbService.deleteArticle(req.params.id);
  void logAudit({ actor: req.user, action: 'knowledge.delete', entity: 'KnowledgeArticle', entityId: req.params.id, req });
  sendNoContent(res);
});
