import mongoose, { Document, Schema, Types } from 'mongoose';
import { DELIVERY_STATUSES, PAYMENT_STATUSES } from '../types/index.js';

export interface IOrderItem {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  category: string;
}

export interface IOrderTimelineEvent {
  label: string;
  description: string;
  timestamp: Date;
  completed: boolean;
}

export interface IOrder extends Document {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerId?: Types.ObjectId;
  shippingAddress: string;
  items: IOrderItem[];
  totalAmount: number;
  currency: string;
  paymentMethod: string;
  paymentStatus: (typeof PAYMENT_STATUSES)[number];
  deliveryStatus: (typeof DELIVERY_STATUSES)[number];
  carrier: string;
  trackingNumber: string;
  estimatedDelivery: Date;
  deliveredAt?: Date;
  timeline: IOrderTimelineEvent[];
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    sku: { type: String, required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    category: { type: String, required: true },
  },
  { _id: false },
);

const timelineSchema = new Schema<IOrderTimelineEvent>(
  {
    label: { type: String, required: true },
    description: { type: String, default: '' },
    timestamp: { type: Date, required: true },
    completed: { type: Boolean, default: false },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true, lowercase: true },
    customerPhone: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User' },
    shippingAddress: { type: String, required: true },
    items: { type: [orderItemSchema], required: true, validate: (v: IOrderItem[]) => v.length > 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    paymentMethod: { type: String, default: 'Card' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'Paid' },
    deliveryStatus: { type: String, enum: DELIVERY_STATUSES, default: 'Processing' },
    carrier: { type: String, default: 'FastFreight' },
    trackingNumber: { type: String, default: '' },
    estimatedDelivery: { type: Date },
    deliveredAt: { type: Date },
    timeline: { type: [timelineSchema], default: [] },
  },
  { timestamps: true },
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ customerEmail: 1 });

export const Order = mongoose.model<IOrder>('Order', orderSchema);
