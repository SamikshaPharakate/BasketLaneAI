import mongoose, { Document, Schema } from 'mongoose';
import { ESCALATION_PRIORITIES, ESCALATION_STATUSES, INTENT_TYPES } from '../types/index.js';
import type { EscalationPriority, EscalationStatus, IntentType } from '../types/index.js';

export interface IInternalNote {
  author: string;
  authorId?: mongoose.Types.ObjectId;
  role: 'admin' | 'agent';
  content: string;
  createdAt: Date;
}

export interface IEscalation extends Document {
  conversationId?: mongoose.Types.ObjectId;
  orderNumber?: string;
  customerName: string;
  customerEmail: string;
  priority: EscalationPriority;
  reason: string;
  intent: IntentType;
  aiConfidence: number;
  assignedAgentId?: mongoose.Types.ObjectId;
  assignedAgentName?: string;
  status: EscalationStatus;
  notes: IInternalNote[];
  internalNotes: IInternalNote[];
  resolvedAt?: Date;
  reopenedAt?: Date;
}

const noteSchema = new Schema<IInternalNote>(
  {
    author: { type: String, required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User' },
    role: { type: String, enum: ['admin', 'agent'], required: true },
    content: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const escalationSchema = new Schema<IEscalation>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation' },
    orderNumber: { type: String },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true, lowercase: true },
    priority: { type: String, enum: ESCALATION_PRIORITIES, default: 'Medium' },
    reason: { type: String, required: true },
    intent: { type: String, enum: INTENT_TYPES, default: 'GENERAL_QUERY' },
    aiConfidence: { type: Number, min: 0, max: 1, default: 0.5 },
    assignedAgentId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedAgentName: { type: String },
    status: { type: String, enum: ESCALATION_STATUSES, default: 'Open' },
    notes: { type: [noteSchema], default: [] },
    internalNotes: { type: [noteSchema], default: [] },
    resolvedAt: { type: Date },
    reopenedAt: { type: Date },
  },
  { timestamps: true },
);

escalationSchema.index({ status: 1, priority: 1, createdAt: -1 });
escalationSchema.index({ assignedAgentId: 1, status: 1 });

escalationSchema.pre('save', function () {
  this.internalNotes = this.notes;
});

export const Escalation = (mongoose.models.Escalation as unknown as mongoose.Model<IEscalation>) ?? mongoose.model<IEscalation>('Escalation', escalationSchema);
