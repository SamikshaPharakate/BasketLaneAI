import type { Request, Response } from 'express';
import * as kbService from '../services/knowledge.service.js';
import { sendCreated, sendSuccess, sendNoContent, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const query = { ...(req.query as Record<string, unknown>) };
  if (!req.user || req.user.role === 'customer') {
    query.status = 'Published';
  }
  const { items, total, page, limit } = await kbService.listArticles(query as never);
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const article = await kbService.getArticle(req.params.id, !req.user || req.user.role === 'customer');
  sendSuccess(res, article);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const article = await kbService.createArticle(req.body, { name: req.user?.name ?? 'Support Team', id: req.user?.id });
  void logAudit({ actor: req.user, action: 'knowledge.create', entity: 'KnowledgeArticle', entityId: article._id?.toString(), metadata: { title: article.title }, req });
  sendCreated(res, article);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const article = await kbService.updateArticle(req.params.id, req.body, { name: req.user?.name ?? 'Support Team' });
  void logAudit({ actor: req.user, action: 'knowledge.update', entity: 'KnowledgeArticle', entityId: article._id?.toString(), metadata: { title: article.title }, req });
  sendSuccess(res, article);
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  await kbService.deleteArticle(req.params.id);
  void logAudit({ actor: req.user, action: 'knowledge.delete', entity: 'KnowledgeArticle', entityId: req.params.id, req });
  sendNoContent(res);
});
