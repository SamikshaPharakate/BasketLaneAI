import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import * as userService from '../services/auth.service.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendCreated, sendSuccess, sendNoContent, publicUser } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128).regex(/[A-Za-z]/).regex(/[0-9]/).optional(),
  role: z.enum(['admin', 'agent']).default('agent'),
  department: z.string().trim().max(100).optional(),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(['admin', 'agent', 'customer']).optional(),
  department: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const listAgents = asyncHandler(async (_req: Request, res: Response) => {
  const users = await userService.listUsers();
  sendSuccess(
    res,
    users
      .filter((u) => u.status === 'active' && (u.role === 'agent' || u.role === 'admin'))
      .map((u) => ({
        id: u.id,
        name: u.name,
        role: u.role,
        department: u.department,
        status: u.status,
      })),
  );
});

export const listAll = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await userService.listUsers());
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const input = createUserSchema.parse(req.body);
  const existing = await User.findOne({ email: input.email.toLowerCase() });
  if (existing) throw ApiError.conflict('An account with this email already exists');
  const passwordHash = await bcrypt.hash(input.password ?? 'TempPass123', 12);
  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash,
    role: input.role,
    department: input.department ?? (input.role === 'admin' ? 'AI Operations' : 'Customer Support'),
  });
  void logAudit({
    actor: req.user,
    action: 'user.create',
    entity: 'User',
    entityId: String(user._id),
    metadata: { email: user.email, role: user.role },
    req,
  });
  sendCreated(res, publicUser(user.toObject()));
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const input = updateUserSchema.parse(req.body);
  const target = await User.findById(req.params.id);
  if (!target) throw ApiError.notFound('User not found');
  if (target._id.toString() === req.user!.id && (input.status === 'inactive' || (input.role && input.role !== 'admin'))) {
    throw ApiError.badRequest('You cannot deactivate or demote your own account');
  }
  Object.assign(target, input);
  await target.save();
  void logAudit({ actor: req.user, action: 'user.update', entity: 'User', entityId: req.params.id, metadata: input, req });
  sendSuccess(res, { id: String(target._id), name: target.name, email: target.email, role: target.role, department: target.department, status: target.status });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  if (req.params.id === req.user!.id) throw ApiError.badRequest('You cannot delete your own account');
  const target = await User.findByIdAndDelete(req.params.id);
  if (!target) throw ApiError.notFound('User not found');
  void logAudit({ actor: req.user, action: 'user.delete', entity: 'User', entityId: req.params.id, metadata: { email: target.email }, req });
  sendNoContent(res);
});
