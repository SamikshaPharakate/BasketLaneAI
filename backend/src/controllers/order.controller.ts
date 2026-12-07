import type { Request, Response } from 'express';
import * as orderService from '../services/order.service.js';
import { sendCreated, sendSuccess, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await orderService.listOrders(req.query as never);
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.getOrderById(req.params.id);
  sendSuccess(res, order);
});

export const track = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.trackOrder(req.params.orderId);
  sendSuccess(res, order);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.createOrder(req.body);
  sendCreated(res, order);
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.updateOrderStatus(req.params.id, req.body, req.user?.name ?? 'system');
  void logAudit({ actor: req.user, action: 'order.status_update', entity: 'Order', entityId: order._id?.toString(), metadata: { deliveryStatus: req.body.deliveryStatus }, req });
  sendSuccess(res, order);
});
