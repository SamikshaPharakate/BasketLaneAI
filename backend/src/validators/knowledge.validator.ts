import { z } from 'zod';
import { ARTICLE_CATEGORIES, ARTICLE_STATUSES } from '../types/index.js';

export const createArticleSchema = z.object({
  title: z.string().trim().min(3).max(200),
  category: z.enum(ARTICLE_CATEGORIES),
  summary: z.string().trim().max(500).optional().default(''),
  content: z.string().trim().min(10).max(50000),
  tags: z.array(z.string().trim().min(1).max(50)).max(20).optional().default([]),
  status: z.enum(ARTICLE_STATUSES).optional().default('Draft'),
});

export const updateArticleSchema = createArticleSchema.partial();

export const articleQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.enum(ARTICLE_CATEGORIES).optional(),
  status: z.enum(ARTICLE_STATUSES).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type CreateArticleInput = z.infer<typeof createArticleSchema>;
export type UpdateArticleInput = z.infer<typeof updateArticleSchema>;
