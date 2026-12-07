import mongoose, { Document, Schema } from 'mongoose';
import { REFUND_ELIGIBILITIES, REFUND_STATUSES } from '../types/index.js';

export interface IRefund extends Document {
  orderId: mongoose.Types.ObjectId;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  reason: string;
  eligibility: (typeof REFUND_ELIGIBILITIES)[number];
  eligibilityNote: string;
  status: (typeof REFUND_STATUSES)[number];
  requestedBy: 'AI Agent' | 'Customer' | 'Support Agent';
  requestedByUserId?: mongoose.Types.ObjectId;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedByName?: string;
  reviewNote?: string;
  history: { action: string; actor: string; note?: string; at: Date }[];
  paymentReference?: string;
  processedAt?: Date;
}

const refundSchema = new Schema<IRefund>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    orderNumber: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true, lowercase: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    reason: { type: String, required: true },
    eligibility: { type: String, enum: REFUND_ELIGIBILITIES, required: true },
    eligibilityNote: { type: String, default: '' },
    status: { type: String, enum: REFUND_STATUSES, default: 'Pending Approval' },
    requestedBy: { type: String, enum: ['AI Agent', 'Customer', 'Support Agent'], default: 'Customer' },
    requestedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: { type: String },
    reviewNote: { type: String },
    history: {
      type: [
        new Schema(
          {
            action: { type: String, required: true },
            actor: { type: String, required: true },
            note: { type: String },
            at: { type: Date, default: Date.now },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    paymentReference: { type: String },
    processedAt: { type: Date },
  },
  { timestamps: true },
);

refundSchema.index({ status: 1, createdAt: -1 });

export const Refund = mongoose.model<IRefund>('Refund', refundSchema);
