import type { Request, Response } from 'express';
import * as notificationService from '../services/notification.service.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const unreadOnly = req.query.unread === 'true';
  const items = await notificationService.listNotifications(req.user!.id, unreadOnly);
  sendSuccess(res, items);
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const item = await notificationService.markRead(req.params.id, req.user!.id);
  if (!item) throw ApiError.notFound('Notification not found');
  sendSuccess(res, item);
});

export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  await notificationService.markAllRead(req.user!.id);
  sendSuccess(res, { message: 'All notifications marked as read' });
});
