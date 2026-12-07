import type { Request, Response } from 'express';
import * as orderService from '../services/order.service.js';
import { sendCreated, sendSuccess, paginatedResponse } from '../utils/helpers.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';
import { scopeEmailFor } from '../utils/ownership.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, total, page, limit } = await orderService.listOrders(req.query as never, scopeEmailFor(req.user));
  res.json(paginatedResponse(items, total, page, limit));
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.getOrderById(req.params.id, scopeEmailFor(req.user));
  sendSuccess(res, order);
});

export const track = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.trackOrder(req.params.orderId, scopeEmailFor(req.user));
  sendSuccess(res, order);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.createOrder(req.body);
  void logAudit({ actor: req.user, action: 'order.create', entity: 'Order', entityId: order._id?.toString(), metadata: { orderNumber: order.orderNumber }, req });
  sendCreated(res, order);
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.updateOrderStatus(req.params.id, req.body, req.user?.name ?? 'system');
  void logAudit({ actor: req.user, action: 'order.status_update', entity: 'Order', entityId: order._id?.toString(), metadata: { deliveryStatus: req.body.deliveryStatus }, req });
  sendSuccess(res, order);
});
