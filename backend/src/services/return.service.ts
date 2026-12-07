import { ApiError } from '../utils/ApiError.js';
import { ReturnRequest } from '../models/ReturnRequest.js';
import { Order } from '../models/Order.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import type { z } from 'zod';
import type { createReturnSchema, reviewReturnSchema } from '../validators/return.validator.js';
type CreateReturnInput = z.infer<typeof createReturnSchema>;
type ReviewReturnInput = z.infer<typeof reviewReturnSchema>;
import { getPagination, sanitizeLike } from '../utils/helpers.js';
import type { ReturnStatus } from '../types/index.js';

export async function listReturns(
  query: { search?: string; status?: string; type?: string; page?: number; limit?: number },
  scopeEmail?: string,
) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  if (scopeEmail) filter.customerEmail = scopeEmail;
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;
  if (query.search) {
    const rx = new RegExp(sanitizeLike(query.search), 'i');
    filter.$or = [{ orderNumber: rx }, { customerName: rx }, { customerEmail: rx }];
  }
  const [items, total] = await Promise.all([
    ReturnRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ReturnRequest.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}

export async function getReturn(id: string, scopeEmail?: string) {
  const ret = await ReturnRequest.findById(id).lean();
  if (scopeEmail && (!ret || ret.customerEmail?.toLowerCase() !== scopeEmail.toLowerCase())) {
    await SecurityEvent.create({
      type: 'Unauthorized Access',
      severity: 'High',
      sourceUser: scopeEmail,
      promptSnippet: 'Attempted access to return request outside customer scope',
      blockedAction: 'cross_customer_access',
      status: 'Blocked',
    });
    throw ApiError.forbidden('You can only access your own return requests');
  }
  if (!ret) throw ApiError.notFound('Return request not found');
  return ret;
}

export async function createReturn(input: CreateReturnInput, actor?: { name?: string; email?: string; role?: string }) {
  const order = await Order.findOne({ orderNumber: input.orderNumber.toUpperCase() });
  if (!order) throw ApiError.notFound('Order not found');
  if (actor?.role === 'customer' && order.customerEmail?.toLowerCase() !== actor.email?.toLowerCase()) {
    await SecurityEvent.create({
      type: 'Unauthorized Access',
      severity: 'High',
      sourceUser: actor.email,
      promptSnippet: `Customer attempted return request for order ${order.orderNumber}`,
      blockedAction: 'cross_customer_access',
      status: 'Blocked',
    });
    throw ApiError.forbidden('You can only request returns for your own orders');
  }
  const cancellable = ['Processing', 'Packed'].includes(order.deliveryStatus);
  const eligibility =
    input.type === 'Cancellation' && !cancellable ? 'Ineligible' : order.paymentStatus === 'Refunded' ? 'Ineligible' : 'Eligible';
  const ret = await ReturnRequest.create({
    orderId: order._id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    type: input.type,
    reason: input.reason,
    itemCondition: input.itemCondition,
    eligibility,
    status: 'Pending Approval',
    history: [{ action: 'requested', actor: actor?.name ?? actor?.email ?? 'Customer', note: input.reason, at: new Date() }],
  });
  return ret.toObject();
}

export async function reviewReturn(id: string, input: ReviewReturnInput, reviewer: { id: string; name: string }) {
  const ret = await ReturnRequest.findById(id);
  if (!ret) throw ApiError.notFound('Return request not found');
  if (ret.status !== 'Pending Approval' && input.status === 'Pending Approval') {
    throw ApiError.conflict(`Cannot move return from "${ret.status}" back to pending`);
  }
  ret.status = input.status as ReturnStatus;
  ret.reviewedBy = reviewer.id as never;
  ret.reviewedByName = reviewer.name;
  ret.history.push({ action: input.status.toLowerCase(), actor: reviewer.name, note: input.note, at: new Date() });
  await ret.save();

  // Side effects on the order for terminal decisions
  if ((input.status === 'Completed' || input.status === 'Approved') && ret.type === 'Cancellation') {
    await Order.findByIdAndUpdate(ret.orderId, { deliveryStatus: 'Cancelled', orderStatus: 'cancelled' });
  }
  if (input.status === 'Completed') {
    await Order.findByIdAndUpdate(ret.orderId, { deliveryStatus: 'Returned', orderStatus: 'returned' });
  }
  return ret.toObject();
}
