import type { Request, Response } from 'express';
import * as userService from '../services/auth.service.js';
import { sendSuccess } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listAgents = asyncHandler(async (_req: Request, res: Response) => {
  const users = await userService.listUsers();
  sendSuccess(res, users.filter((u) => u.status === 'active'));
});
