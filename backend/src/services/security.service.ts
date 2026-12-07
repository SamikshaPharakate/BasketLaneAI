import { SecurityEvent } from '../models/SecurityEvent.js';
import { getPagination, sanitizeLike } from '../utils/helpers.js';

export async function listSecurityEvents(query: {
  search?: string;
  type?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  if (query.type) filter.type = query.type;
  if (query.status) filter.status = query.status;
  if (query.search) {
    const rx = new RegExp(sanitizeLike(query.search), 'i');
    filter.$or = [{ promptSnippet: rx }, { sourceUser: rx }, { blockedAction: rx }];
  }
  const [items, total] = await Promise.all([
    SecurityEvent.find(filter).sort({ detectedAt: -1 }).skip(skip).limit(limit).lean(),
    SecurityEvent.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}

export async function getSecurityStats() {
  const [bySeverity, byType, byStatus, recent] = await Promise.all([
    SecurityEvent.aggregate([{ $group: { _id: '$severity', count: { $sum: 1 } } }]),
    SecurityEvent.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    SecurityEvent.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    SecurityEvent.find().sort({ detectedAt: -1 }).limit(10).lean(),
  ]);
  return { bySeverity, byType, byStatus, recent };
}

export async function updateSecurityEventStatus(id: string, status: string, reviewerId: string) {
  const event = await SecurityEvent.findById(id);
  if (!event) return null;
  event.status = status as never;
  if (status === 'Reviewed') {
    event.reviewedBy = reviewerId as never;
    event.reviewedAt = new Date();
  }
  await event.save();
  return event.toObject();
}
