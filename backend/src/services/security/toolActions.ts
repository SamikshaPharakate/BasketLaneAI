import { toolRegistry } from './toolPermissions.js';
import { Order } from '../../models/Order.js';
import { Refund } from '../../models/Refund.js';
import { Escalation } from '../../models/Escalation.js';
import { Conversation } from '../../models/Conversation.js';
import { evaluateEligibility } from '../refund.service.js';
import { ApiError } from '../../utils/ApiError.js';
import type { ToolActor } from './toolPermissions.js';

interface RefundRequestInput {
  orderNumber: string;
  amount: number;
  reason: string;
  customerEmail: string;
  conversationId?: string;
}

interface EscalateInput {
  conversationId: string;
  reason: string;
  priority?: string;
}

/**
 * Backend-controlled action registry. The AI assistant can only trigger
 * actions defined here — and every action passes role checks, validation,
 * approval gating, and audit logging. The AI can NEVER approve refunds or
 * execute payments; it can only create pending requests.
 */
export function registerToolActions(): void {
  // Read-only: check refund eligibility for an order
  toolRegistry.register({
    name: 'refund.check_eligibility',
    description: 'Check whether an order is eligible for a refund',
    allowedRoles: ['admin', 'agent', 'ai', 'customer'],
    requiresHumanApproval: false,
    validate(input) {
      if (!input || typeof (input as { orderNumber?: string }).orderNumber !== 'string') {
        throw ApiError.badRequest('orderNumber is required');
      }
    },
    async execute(input, actor) {
      const { orderNumber } = input as { orderNumber: string };
      const order = await Order.findOne({ orderNumber: orderNumber.toUpperCase() }).lean();
      if (!order) throw ApiError.notFound('Order not found');
      // Ownership check for customer-role actors
      if (actor.role === 'customer' && order.customerEmail !== actor.email) {
        throw ApiError.forbidden('You can only check eligibility for your own orders');
      }
      const result = evaluateEligibility(order);
      return { orderNumber: order.orderNumber, ...result };
    },
  });

  // AI/human may CREATE a pending refund request — never approve or execute
  toolRegistry.register({
    name: 'refund.create_request',
    description: 'Create a pending refund request (requires human approval)',
    allowedRoles: ['admin', 'agent', 'ai', 'customer'],
    requiresHumanApproval: true,
    validate(input) {
      const i = input as RefundRequestInput;
      if (!i.orderNumber || typeof i.amount !== 'number' || i.amount <= 0 || !i.reason) {
        throw ApiError.badRequest('orderNumber, positive amount, and reason are required');
      }
    },
    async authorize(input, actor) {
      const i = input as RefundRequestInput;
      const order = await Order.findOne({ orderNumber: i.orderNumber.toUpperCase() }).lean();
      if (!order) return false;
      if (actor.role === 'customer' && order.customerEmail !== actor.email) return false;
      // AI cannot request refunds for orders it cannot see in context
      if (actor.role === 'ai' && i.conversationId) {
        const conv = await Conversation.findById(i.conversationId).lean();
        if (!conv || conv.customerEmail !== i.customerEmail) return false;
      }
      return true;
    },
    async execute(input, actor) {
      const i = input as RefundRequestInput;
      const order = await Order.findOne({ orderNumber: i.orderNumber.toUpperCase() });
      if (!order) throw ApiError.notFound('Order not found');
      const { eligibility, note } = evaluateEligibility(order);
      const requestedBy = actor.role === 'ai' ? 'AI Agent' : actor.role === 'customer' ? 'Customer' : 'Support Agent';
      const refund = await Refund.create({
        orderId: order._id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        amount: Math.min(i.amount, order.totalAmount),
        currency: order.currency,
        reason: i.reason.slice(0, 1000),
        eligibility,
        eligibilityNote: note,
        status: 'Pending Approval',
        requestedBy,
        requestedByUserId: actor.id,
        history: [{ action: 'requested', actor: actor.name ?? requestedBy, note: i.reason.slice(0, 200), at: new Date() }],
      });
      return { refundId: String(refund._id), status: refund.status, eligibility };
    },
  });

  // Only admin humans may approve/reject — AI and support agents are excluded by design
  toolRegistry.register({
    name: 'refund.approve',
    description: 'Approve a pending refund request',
    allowedRoles: ['admin'],
    requiresHumanApproval: false,
    async authorize(input, actor) {
      const { refundId } = input as { refundId: string };
      const refund = await Refund.findById(refundId).select('requestedByUserId').lean();
      if (refund?.requestedByUserId && actor.id && String(refund.requestedByUserId) === String(actor.id)) {
        return false;
      }
      return true;
    },
    async execute(input, actor) {
      const { refundId } = input as { refundId: string };
      const refund = await Refund.findById(refundId);
      if (!refund) throw ApiError.notFound('Refund request not found');
      if (refund.status !== 'Pending Approval') {
        throw ApiError.conflict(`Cannot approve a refund in status "${refund.status}"`);
      }
      refund.status = 'Approved';
      refund.approvedBy = actor.id as never;
      refund.reviewedBy = actor.id as never;
      refund.reviewedByName = actor.name;
      refund.history.push({ action: 'approved', actor: actor.name ?? 'admin', at: new Date() });
      await refund.save();
      return { refundId: String(refund._id), status: refund.status };
    },
  });

  // AI/human may escalate a conversation to a human agent
  toolRegistry.register({
    name: 'conversation.escalate',
    description: 'Escalate a conversation to human support',
    allowedRoles: ['admin', 'agent', 'ai', 'customer'],
    requiresHumanApproval: false,
    async execute(input) {
      const { conversationId, reason, priority } = input as EscalateInput;
      const conv = await Conversation.findById(conversationId);
      if (!conv) throw ApiError.notFound('Conversation not found');
      conv.status = 'Escalated';
      conv.escalatedAt = new Date();
      await conv.save();
      const esc = await Escalation.create({
        conversationId: conv._id,
        orderNumber: conv.linkedOrderNumber,
        customerName: conv.customerName,
        customerEmail: conv.customerEmail,
        priority: priority ?? 'Medium',
        reason,
        intent: conv.intent,
        aiConfidence: conv.confidence,
        status: 'Open',
      });
      return { escalationId: String(esc._id), status: esc.status };
    },
  });
}

let registered = false;
export function ensureToolActions(): void {
  if (!registered) {
    registerToolActions();
    registered = true;
  }
}

export type { ToolActor, RefundRequestInput };
