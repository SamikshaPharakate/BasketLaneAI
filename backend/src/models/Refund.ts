import mongoose, { Document, Schema } from 'mongoose';
import { REFUND_ELIGIBILITIES, REFUND_STATUSES } from '../types/index.js';

export interface IRefund extends Document {
  orderId: mongoose.Types.ObjectId;
  orderNumber: string;
  customerId?: mongoose.Types.ObjectId;
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  reason: string;
  eligibility: (typeof REFUND_ELIGIBILITIES)[number];
  eligibilityStatus: string;
  eligibilityNote: string;
  status: (typeof REFUND_STATUSES)[number];
  approvalStatus: string;
  requestedBy: 'AI Agent' | 'Customer' | 'Support Agent';
  requestedByUserId?: mongoose.Types.ObjectId;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedByName?: string;
  approvedBy?: mongoose.Types.ObjectId;
  rejectedBy?: mongoose.Types.ObjectId;
  reviewNote?: string;
  history: { action: string; actor: string; note?: string; at: Date }[];
  auditHistory: { action: string; actor: string; note?: string; at: Date }[];
  paymentReference?: string;
  processedAt?: Date;
}

const refundSchema = new Schema<IRefund>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    orderNumber: { type: String, required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer' },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true, lowercase: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    reason: { type: String, required: true },
    eligibility: { type: String, enum: REFUND_ELIGIBILITIES, required: true },
    eligibilityStatus: { type: String, enum: REFUND_ELIGIBILITIES, default: 'Eligible' },
    eligibilityNote: { type: String, default: '' },
    status: { type: String, enum: REFUND_STATUSES, default: 'Pending Approval' },
    approvalStatus: { type: String, enum: REFUND_STATUSES, default: 'Pending Approval' },
    requestedBy: { type: String, enum: ['AI Agent', 'Customer', 'Support Agent'], default: 'Customer' },
    requestedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: { type: String },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    rejectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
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
    auditHistory: {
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
refundSchema.index({ customerEmail: 1 });

// Keep spec-named mirror fields in sync
refundSchema.pre('save', function () {
  this.eligibilityStatus = this.eligibility;
  this.approvalStatus = this.status;
  this.auditHistory = this.history;
});

export const Refund = (mongoose.models.Refund as unknown as mongoose.Model<IRefund>) ?? mongoose.model<IRefund>('Refund', refundSchema);
