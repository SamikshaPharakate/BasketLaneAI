import { z } from 'zod';
import { DELIVERY_STATUSES, PAYMENT_STATUSES } from '../types/index.js';

const orderItemSchema = z.object({
  sku: z.string().min(1).max(64),
  name: z.string().min(1).max(200),
  quantity: z.number().int().min(1).max(1000),
  unitPrice: z.number().min(0),
  category: z.string().min(1).max(100),
});

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(1).max(120),
  customerEmail: z.string().trim().email().max(255),
  customerPhone: z.string().trim().min(5).max(30),
  shippingAddress: z.string().trim().min(5).max(500),
  items: z.array(orderItemSchema).min(1).max(50),
  paymentMethod: z.string().trim().min(1).max(60).default('Card'),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  deliveryStatus: z.enum(DELIVERY_STATUSES).optional(),
});

export const updateOrderStatusSchema = z.object({
  deliveryStatus: z.enum(DELIVERY_STATUSES),
  note: z.string().trim().max(500).optional(),
});

export const orderQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(DELIVERY_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
