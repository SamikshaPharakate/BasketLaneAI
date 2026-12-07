import { AuditLog } from '../models/AuditLog.js';
import type { Request } from 'express';
import type { UserRole } from '../types/index.js';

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
