import type { Request, Response } from 'express';
import { z } from 'zod';
import * as userService from '../services/auth.service.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess, sendNoContent } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(['admin', 'agent', 'customer']).optional(),
  department: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const listAgents = asyncHandler(async (_req: Request, res: Response) => {
  const users = await userService.listUsers();
  sendSuccess(res, users.filter((u) => u.status === 'active'));
});

export const listAll = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await userService.listUsers());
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
