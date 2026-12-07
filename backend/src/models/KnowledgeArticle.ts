import mongoose, { Document, Schema } from 'mongoose';
import { ARTICLE_CATEGORIES, ARTICLE_STATUSES } from '../types/index.js';
import type { ArticleCategory, ArticleStatus } from '../types/index.js';

export interface IKnowledgeArticle extends Document {
  title: string;
  category: ArticleCategory;
  summary: string;
  content: string;
  tags: string[];
  status: ArticleStatus;
  views: number;
  helpfulCount: number;
  notHelpfulCount: number;
  author: string;
  authorId?: mongoose.Types.ObjectId;
  createdBy?: mongoose.Types.ObjectId;
}

const articleSchema = new Schema<IKnowledgeArticle>(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: ARTICLE_CATEGORIES, required: true },
    summary: { type: String, default: '' },
    content: { type: String, required: true },
    tags: { type: [String], default: [] },
    status: { type: String, enum: ARTICLE_STATUSES, default: 'Draft' },
    views: { type: Number, default: 0 },
    helpfulCount: { type: Number, default: 0 },
    notHelpfulCount: { type: Number, default: 0 },
    author: { type: String, default: 'Support Team' },
    authorId: { type: Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

articleSchema.index({ title: 'text', content: 'text', tags: 'text' });
articleSchema.index({ category: 1, status: 1 });

export const KnowledgeArticle = (mongoose.models.KnowledgeArticle as unknown as mongoose.Model<IKnowledgeArticle>) ?? mongoose.model<IKnowledgeArticle>('KnowledgeArticle', articleSchema);
