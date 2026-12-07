import type { Request, Response } from 'express';
import * as authService from '../services/auth.service.js';
import { sendCreated, sendSuccess, publicUser } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';
import { SecurityEvent } from '../models/SecurityEvent.js';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { user, token } = await authService.registerUser(req.body);
  void logAudit({ action: 'auth.register', entity: 'User', entityId: user.id, metadata: { email: user.email, role: user.role }, req });
  sendCreated(res, { user: publicUser(user.toObject()), token });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  try {
    const { user, token } = await authService.loginUser(req.body);
    void logAudit({ action: 'auth.login', entity: 'User', entityId: user.id, metadata: { email: user.email, role: user.role }, req });
    sendSuccess(res, { user: publicUser(user.toObject()), token });
  } catch (err) {
    if (err instanceof Error && 'statusCode' in err && (err as { statusCode: number }).statusCode === 401) {
      void SecurityEvent.create({
        type: 'Failed Authentication',
        severity: 'Medium',
        sourceUser: typeof req.body?.email === 'string' ? req.body.email : undefined,
        sourceIp: req.ip,
        promptSnippet: 'Failed login attempt',
        blockedAction: 'invalid_credentials',
        status: 'Blocked',
      });
    }
    throw err;
  }
});

export const google = asyncHandler(async (req: Request, res: Response) => {
  try {
    const { user, token } = await authService.loginWithGoogle(req.body.credential);
    void logAudit({
      action: 'auth.google',
      entity: 'User',
      entityId: user.id,
      metadata: { email: user.email, role: user.role },
      req,
    });
    sendSuccess(res, { user: publicUser(user.toObject()), token });
  } catch (err) {
    if (err instanceof Error && 'statusCode' in err && (err as { statusCode: number }).statusCode === 401) {
      void SecurityEvent.create({
        type: 'Failed Authentication',
        severity: 'Medium',
        sourceIp: req.ip,
        promptSnippet: 'Failed Google sign-in',
        blockedAction: 'invalid_google_credential',
        status: 'Blocked',
      });
    }
    throw err;
  }
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.getMe(req.user!.id);
  sendSuccess(res, user);
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  // Stateless JWT — client discards the token. Endpoint provided for completeness.
  sendSuccess(res, { message: 'Logged out successfully' });
});
