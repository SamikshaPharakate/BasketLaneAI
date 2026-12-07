import type { Request } from 'express';
import { ApiError } from './ApiError.js';
import { SecurityEvent } from '../models/SecurityEvent.js';

/**
 * Customer-role actors may only touch records matching their own email.
 * Staff roles (admin/agent) are unrestricted here — finer scoping is
 * enforced by route-level authorize() middleware.
 */
export function isStaff(user: { role?: string } | undefined): boolean {
  return user?.role === 'admin' || user?.role === 'agent';
}

export function scopeEmailFor(user: { role?: string; email?: string } | undefined): string | undefined {
  return user?.role === 'customer' ? user.email?.toLowerCase() : undefined;
}

export async function assertOwnership(
  recordEmail: string | undefined,
  req: Request,
  resourceLabel = 'record',
): Promise<void> {
  if (isStaff(req.user)) return;
  if (req.user?.role === 'customer') {
    if (recordEmail && recordEmail.toLowerCase() === req.user.email?.toLowerCase()) return;
    await SecurityEvent.create({
      type: 'Unauthorized Access',
      severity: 'High',
      sourceUser: req.user.email,
      promptSnippet: `Attempted access to ${resourceLabel} at ${req.originalUrl}`,
      blockedAction: 'cross_customer_access',
      status: 'Blocked',
    });
    throw ApiError.forbidden('You can only access your own data');
  }
}
