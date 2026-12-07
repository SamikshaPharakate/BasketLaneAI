import { ApiError } from '../utils/ApiError.js';
import { Refund } from '../models/Refund.js';
import { Order } from '../models/Order.js';
import { simulateRefund } from './payment.service.js';
import type { CreateRefundInput, ReviewRefundInput } from '../validators/refund.validator.js';
import { getPagination, sanitizeLike } from '../utils/helpers.js';
import { env } from '../config/env.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import type { RefundEligibility, RefundStatus } from '../types/index.js';

export async function listRefunds(query: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}, scopeEmail?: string) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  if (scopeEmail) filter.customerEmail = scopeEmail;
  if (query.status) filter.status = query.status;
  if (query.search) {
    const rx = new RegExp(sanitizeLike(query.search), 'i');
    filter.$or = [{ orderNumber: rx }, { customerName: rx }, { customerEmail: rx }];
  }
  const [items, total] = await Promise.all([
    Refund.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Refund.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}

export async function getRefund(id: string, scopeEmail?: string) {
  const refund = await Refund.findById(id).lean();
  if (scopeEmail && (!refund || refund.customerEmail?.toLowerCase() !== scopeEmail.toLowerCase())) {
    await SecurityEvent.create({
      type: 'Unauthorized Access',
      severity: 'High',
      sourceUser: scopeEmail,
      promptSnippet: 'Attempted access to refund outside customer scope',
      blockedAction: 'cross_customer_access',
      status: 'Blocked',
    });
    throw ApiError.forbidden('You can only access your own refund requests');
  }
  if (!refund) throw ApiError.notFound('Refund request not found');
  return refund;
}

export async function createRefund(input: CreateRefundInput, user?: { id: string; name: string; role: string }) {
  const order = await Order.findOne({
    $or: [{ orderNumber: input.orderNumber.toUpperCase() }, ...(input.orderId ? [{ _id: input.orderId }] : [])],
  });
  if (!order) throw ApiError.notFound('Order not found for this refund request');

  // Server-side eligibility check
  const { eligibility, note } = evaluateEligibility(order);
  if (eligibility === 'Ineligible') {
    // Still record the request for audit, but flag it ineligible
  }

  const requestedBy = user?.role === 'agent' || user?.role === 'admin' ? 'Support Agent' : 'Customer';
  const refund = await Refund.create({
    orderId: order._id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    amount: input.amount,
    currency: order.currency,
    reason: input.reason,
    eligibility,
    eligibilityNote: note,
    status: 'Pending Approval' as RefundStatus,
    requestedBy,
    requestedByUserId: user?.id,
    history: [
      {
        action: 'requested',
        actor: user?.name ?? input.requestedBy ?? 'Customer',
        note: input.reason,
        at: new Date(),
      },
    ],
  });
  return refund.toObject();
}

export async function approveRefund(id: string, reviewer: { id: string; name: string }, input: ReviewRefundInput) {
  const refund = await Refund.findById(id);
  if (!refund) throw ApiError.notFound('Refund request not found');
  if (refund.requestedByUserId && String(refund.requestedByUserId) === String(reviewer.id)) {
    throw ApiError.forbidden('You cannot approve a refund request you created');
  }
  if (refund.status !== 'Pending Approval') {
    throw ApiError.conflict(`Cannot approve a refund in status "${refund.status}"`);
  }
  if (refund.eligibility === 'Ineligible') {
    throw ApiError.unprocessable('This refund is not eligible per policy');
  }
  refund.status = 'Approved';
  refund.reviewedBy = reviewer.id as never;
  refund.reviewedByName = reviewer.name;
  refund.approvedBy = reviewer.id as never;
  refund.reviewNote = input.note;
  refund.history.push({ action: 'approved', actor: reviewer.name, note: input.note, at: new Date() });
  await refund.save();
  return refund.toObject();
}

export async function rejectRefund(id: string, reviewer: { id: string; name: string }, input: ReviewRefundInput) {
  const refund = await Refund.findById(id);
  if (!refund) throw ApiError.notFound('Refund request not found');
  if (refund.requestedByUserId && String(refund.requestedByUserId) === String(reviewer.id)) {
    throw ApiError.forbidden('You cannot reject a refund request you created');
  }
  if (refund.status !== 'Pending Approval') {
    throw ApiError.conflict(`Cannot reject a refund in status "${refund.status}"`);
  }
  refund.status = 'Rejected';
  refund.reviewedBy = reviewer.id as never;
  refund.reviewedByName = reviewer.name;
  refund.rejectedBy = reviewer.id as never;
  refund.reviewNote = input.note;
  refund.history.push({ action: 'rejected', actor: reviewer.name, note: input.note ?? 'No reason provided', at: new Date() });
  await refund.save();
  return refund.toObject();
}

export async function processRefund(id: string, actor: { id: string; name: string }) {
  const refund = await Refund.findById(id);
  if (!refund) throw ApiError.notFound('Refund request not found');
  if (refund.status !== 'Approved') {
    throw ApiError.conflict('Only approved refunds can be processed');
  }
  // Simulated payment execution — never a real charge
  const result = simulateRefund(refund.amount, refund.currency);
  refund.status = 'Processed';
  refund.paymentReference = result.paymentReference;
  refund.processedAt = result.executedAt;
  refund.history.push({ action: 'processed', actor: actor.name, note: `Simulated refund ${result.paymentReference}`, at: new Date() });
  await refund.save();

  // Update order payment status
  const order = await Order.findById(refund.orderId).select('totalAmount').lean();
  if (order) {
    await Order.findByIdAndUpdate(refund.orderId, {
      paymentStatus: refund.amount >= order.totalAmount ? 'Refunded' : 'Partially Refunded',
    });
  }
  return refund.toObject();
}

export function evaluateEligibility(order: {
  totalAmount: number;
  paymentStatus: string;
  deliveryStatus: string;
  createdAt?: Date;
}): { eligibility: RefundEligibility; note: string } {
  const daysSince = (Date.now() - new Date(order.createdAt ?? Date.now()).getTime()) / 86400000;
  const maxDays = env.REFUND_AUTO_ELIGIBILITY_MAX_DAYS;
  if (order.paymentStatus === 'Refunded') {
    return { eligibility: 'Ineligible', note: 'Order already fully refunded.' };
  }
  if (order.paymentStatus === 'Failed' || order.paymentStatus === 'Pending') {
    return { eligibility: 'Needs Review', note: 'Payment not captured yet — manual review required.' };
  }
  if (daysSince > maxDays) {
    return { eligibility: 'Ineligible', note: `Refund window of ${maxDays} days has passed.` };
  }
  if (order.totalAmount > 500) {
    return { eligibility: 'Needs Review', note: 'Amount exceeds auto-approval threshold; manager review required.' };
  }
  return { eligibility: 'Eligible', note: 'Within refund policy window.' };
}
