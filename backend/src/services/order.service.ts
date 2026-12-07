import { ApiError } from '../utils/ApiError.js';
import { Order, IOrder } from '../models/Order.js';
import type { CreateOrderInput, UpdateOrderStatusInput } from '../validators/order.validator.js';
import type { DeliveryStatus } from '../types/index.js';
import { getPagination, sanitizeLike } from '../utils/helpers.js';
import { SecurityEvent } from '../models/SecurityEvent.js';

async function assertOrderScope(order: { customerEmail?: string } | null, scopeEmail?: string) {
  if (!scopeEmail) return;
  if (!order || order.customerEmail?.toLowerCase() !== scopeEmail.toLowerCase()) {
    await SecurityEvent.create({
      type: 'Unauthorized Access',
      severity: 'High',
      sourceUser: scopeEmail,
      promptSnippet: 'Attempted access to order outside customer scope',
      blockedAction: 'cross_customer_access',
      status: 'Blocked',
    });
    throw ApiError.forbidden('You can only access your own orders');
  }
}

let orderCounter = 1000;

export async function listOrders(query: {
  search?: string;
  status?: string;
  paymentStatus?: string;
  page?: number;
  limit?: number;
}, scopeEmail?: string) {
  const { page, limit, skip } = getPagination(query as Record<string, unknown>);
  const filter: Record<string, unknown> = {};
  if (scopeEmail) filter.customerEmail = scopeEmail;
  if (query.status) filter.deliveryStatus = query.status;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.search) {
    const rx = new RegExp(sanitizeLike(query.search), 'i');
    filter.$or = [{ orderNumber: rx }, { customerName: rx }, { customerEmail: rx }, { trackingNumber: rx }];
  }
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}

export async function getOrderById(id: string, scopeEmail?: string) {
  const order = await Order.findById(id).lean();
  await assertOrderScope(order, scopeEmail);
  if (!order) throw ApiError.notFound('Order not found');
  return order;
}

export async function trackOrder(orderNumber: string, scopeEmail?: string) {
  const order = await Order.findOne({ orderNumber: orderNumber.trim().toUpperCase() }).lean();
  await assertOrderScope(order, scopeEmail);
  if (!order) throw ApiError.notFound('Order not found');
  return order;
}

export async function createOrder(input: CreateOrderInput) {
  const totalAmount = input.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const orderNumber = await generateOrderNumber();
  const now = new Date();
  const order = await Order.create({
    orderNumber,
    customerName: input.customerName,
    customerEmail: input.customerEmail.toLowerCase(),
    customerPhone: input.customerPhone,
    shippingAddress: input.shippingAddress,
    items: input.items,
    totalAmount,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus ?? 'Pending',
    deliveryStatus: input.deliveryStatus ?? 'Processing',
    estimatedDelivery: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
    timeline: [
      { label: 'Order Placed', description: 'Order confirmed and payment initiated', timestamp: now, completed: true },
      { label: 'Processing', description: 'Order is being prepared', timestamp: now, completed: false },
      { label: 'Shipped', description: 'Package handed to carrier', timestamp: now, completed: false },
      { label: 'Delivered', description: 'Package delivered to customer', timestamp: now, completed: false },
    ],
  });
  return order.toObject();
}

export async function updateOrderStatus(id: string, input: UpdateOrderStatusInput, actorName: string) {
  const order = await Order.findById(id);
  if (!order) throw ApiError.notFound('Order not found');
  const status: DeliveryStatus = input.deliveryStatus;
  order.deliveryStatus = status;

  const now = new Date();
  const timeline = order.timeline ?? [];
  const labelMap: Record<string, string> = {
    Processing: 'Processing',
    Packed: 'Packed',
    'In Transit': 'Shipped',
    'Out for Delivery': 'Out for Delivery',
    Delivered: 'Delivered',
    Cancelled: 'Cancelled',
    Returned: 'Returned',
  };
  const label = labelMap[status] ?? status;
  const idx = timeline.findIndex((e) => e.label === label);
  if (idx >= 0) {
    timeline[idx].completed = true;
    timeline[idx].timestamp = now;
    if (input.note) timeline[idx].description = input.note;
  } else {
    timeline.push({ label, description: input.note ?? `Status updated to ${status} by ${actorName}`, timestamp: now, completed: true });
  }
  order.timeline = timeline;
  if (status === 'Delivered') order.deliveredAt = now;
  order.syncOrderStatus(status, order.paymentStatus);
  await order.save();
  return order.toObject();
}

async function generateOrderNumber(): Promise<string> {
  orderCounter += 1;
  const count = await Order.countDocuments();
  const n = 1042 + count + orderCounter % 100;
  return `ORD-${n}`;
}

export type { IOrder };
