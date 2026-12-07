import { AuditLog } from '../models/AuditLog.js';
import type { Request } from 'express';
import type { UserRole } from '../types/index.js';
import { getPagination, sanitizeLike } from '../utils/helpers.js';

export interface AuditActor {
  id?: string;
  email?: string;
  role?: UserRole;
  name?: string;
}

export async function logAudit(entry: {
  actor?: AuditActor;
  action: string;
  entity: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  req?: Request;
}): Promise<void> {
  try {
    await AuditLog.create({
      actorId: entry.actor?.id,
      actorEmail: entry.actor?.email,
      actorRole: entry.actor?.role,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      metadata: entry.metadata,
      ip: entry.req?.ip,
      createdAt: new Date(),
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Failed to write audit log:', err);
  }
}

export async function listAuditLogs(query: {
  search?: string;
  action?: string;
  entity?: string;
  actorRole?: string;
  page?: number;
  limit?: number;
}) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  if (query.action) filter.action = new RegExp(sanitizeLike(query.action), 'i');
  if (query.entity) filter.entity = query.entity;
  if (query.actorRole) filter.actorRole = query.actorRole;
  if (query.search) {
    const rx = new RegExp(sanitizeLike(query.search), 'i');
    filter.$or = [{ action: rx }, { entity: rx }, { actorEmail: rx }, { entityId: rx }];
  }
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}
