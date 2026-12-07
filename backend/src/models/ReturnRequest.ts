import mongoose, { Document, Schema } from 'mongoose';
import { REFUND_ELIGIBILITIES, RETURN_STATUSES, RETURN_TYPES } from '../types/index.js';

export interface IReturnRequest extends Document {
  orderId: mongoose.Types.ObjectId;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  type: (typeof RETURN_TYPES)[number];
  reason: string;
  itemCondition: string;
  eligibility: (typeof REFUND_ELIGIBILITIES)[number];
  status: (typeof RETURN_STATUSES)[number];
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedByName?: string;
  history: { action: string; actor: string; note?: string; at: Date }[];
}

const returnSchema = new Schema<IReturnRequest>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    orderNumber: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true, lowercase: true },
    type: { type: String, enum: RETURN_TYPES, required: true },
    reason: { type: String, required: true },
    itemCondition: { type: String, default: '' },
    eligibility: { type: String, enum: REFUND_ELIGIBILITIES, default: 'Eligible' },
    status: { type: String, enum: RETURN_STATUSES, default: 'Pending Approval' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: { type: String },
    history: {
      type: [
        new Schema(
          { action: { type: String, required: true }, actor: { type: String, required: true }, note: { type: String }, at: { type: Date, default: Date.now } },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);

returnSchema.index({ status: 1, createdAt: -1 });

export const ReturnRequest = (mongoose.models.ReturnRequest as mongoose.Model<IReturnRequest>) ?? mongoose.model<IReturnRequest>('ReturnRequest', returnSchema);
