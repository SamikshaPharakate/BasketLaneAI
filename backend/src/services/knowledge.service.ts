import { ApiError } from '../utils/ApiError.js';
import { KnowledgeArticle } from '../models/KnowledgeArticle.js';
import type { CreateArticleInput, UpdateArticleInput } from '../validators/knowledge.validator.js';
import { getPagination, sanitizeLike } from '../utils/helpers.js';

export async function listArticles(query: {
  search?: string;
  category?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  if (query.category) filter.category = query.category;
  if (query.status) filter.status = query.status;
  if (query.search) {
    filter.$or = [
      { title: new RegExp(sanitizeLike(query.search), 'i') },
      { content: new RegExp(sanitizeLike(query.search), 'i') },
      { tags: new RegExp(sanitizeLike(query.search), 'i') },
    ];
  }
  const [items, total] = await Promise.all([
    KnowledgeArticle.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    KnowledgeArticle.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}

export async function getArticle(id: string) {
  const article = await KnowledgeArticle.findById(id).lean();
  if (!article) throw ApiError.notFound('Article not found');
  return article;
}

export async function createArticle(input: CreateArticleInput, author: { name: string; id?: string }) {
  const article = await KnowledgeArticle.create({
    ...input,
    author: author.name,
    authorId: author.id,
    createdBy: author.id,
  });
  return article.toObject();
}

export async function updateArticle(id: string, input: UpdateArticleInput, author: { name: string }) {
  const article = await KnowledgeArticle.findById(id);
  if (!article) throw ApiError.notFound('Article not found');
  Object.assign(article, input);
  article.author = author.name;
  await article.save();
  return article.toObject();
}

export async function deleteArticle(id: string) {
  const article = await KnowledgeArticle.findByIdAndDelete(id);
  if (!article) throw ApiError.notFound('Article not found');
  return { deleted: true };
}

export async function searchArticlesForAi(query: string, limit = 3) {
  const rx = new RegExp(sanitizeLike(query), 'i');
  return KnowledgeArticle.find({
    status: 'Published',
    $or: [{ title: rx }, { content: rx }, { tags: rx }],
  })
    .sort({ helpfulCount: -1 })
    .limit(limit)
    .lean();
}
