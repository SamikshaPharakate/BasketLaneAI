import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { User } from '../models/User.js';
import type { UserRole } from '../types/index.js';

export interface JwtPayload {
  id: string;
  email: string;
  role: UserRole;
  name: string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions);
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Missing or malformed Authorization header');
    }
    const payload = verifyToken(header.slice(7));
    const user = await User.findById(payload.id).select('name email role status');
    if (!user || user.status !== 'active') {
      throw ApiError.unauthorized('Account is inactive or no longer exists');
    }
    req.user = { id: user.id, email: user.email, role: user.role, name: user.name };
    next();
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError || err instanceof jwt.TokenExpiredError) {
      next(ApiError.unauthorized('Invalid or expired token'));
    } else {
      next(err);
    }
  }
};

export function authorize(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(ApiError.unauthorized());
      return;
    }
    if (roles.length > 0 && !roles.includes(req.user.role)) {
      // Record permission violations for security monitoring & audit log (fire-and-forget)
      void import('../models/SecurityEvent.js').then(({ SecurityEvent }) =>
        SecurityEvent.create({
          type: 'Permission Violation',
          severity: 'High',
          sourceUser: req.user?.email,
          sourceIp: req.ip,
          promptSnippet: `Role ${req.user?.role} attempted ${req.method} ${req.originalUrl} requiring ${roles.join('/')}`,
          blockedAction: 'role_not_permitted',
          status: 'Blocked',
        }),
      );
      void import('../services/audit.service.js').then(({ logAudit }) =>
        logAudit({
          actor: req.user,
          action: 'rbac.denied',
          entity: 'Route',
          metadata: { method: req.method, path: req.originalUrl, requiredRoles: roles },
          req,
        }),
      );
      next(ApiError.forbidden(`Requires one of roles: ${roles.join(', ')}`));
      return;
    }
    next();
  };
}

export type { Request, Response, NextFunction };
