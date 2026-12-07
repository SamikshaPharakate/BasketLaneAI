import mongoose, { Document, Schema } from 'mongoose';
import { SECURITY_EVENT_STATUSES, SECURITY_EVENT_TYPES, SECURITY_SEVERITIES } from '../types/index.js';
import type { SecurityEventStatus, SecurityEventType, SecuritySeverity } from '../types/index.js';

export interface ISecurityEvent extends Document {
  type: SecurityEventType;
  severity: SecuritySeverity;
  sourceUser?: string;
  sourceIp?: string;
  conversationId?: mongoose.Types.ObjectId;
  promptSnippet: string;
  blockedAction: string;
  status: SecurityEventStatus;
  detectedAt: Date;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
}

const securityEventSchema = new Schema<ISecurityEvent>(
  {
    type: { type: String, enum: SECURITY_EVENT_TYPES, required: true },
    severity: { type: String, enum: SECURITY_SEVERITIES, required: true },
    sourceUser: { type: String },
    sourceIp: { type: String },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation' },
    promptSnippet: { type: String, required: true },
    blockedAction: { type: String, required: true },
    status: { type: String, enum: SECURITY_EVENT_STATUSES, default: 'Blocked' },
    detectedAt: { type: Date, default: Date.now },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

securityEventSchema.index({ detectedAt: -1 });
securityEventSchema.index({ severity: 1, detectedAt: -1 });

export const SecurityEvent = (mongoose.models.SecurityEvent as unknown as mongoose.Model<ISecurityEvent>) ?? mongoose.model<ISecurityEvent>('SecurityEvent', securityEventSchema);
