import mongoose, { Document, Schema } from 'mongoose';
import { CHANNELS, CONVERSATION_STATUSES, INTENT_TYPES, MESSAGE_SENDERS } from '../types/index.js';
import type { IntentType } from '../types/index.js';

export interface IChatMessage {
  _id?: mongoose.Types.ObjectId;
  sender: (typeof MESSAGE_SENDERS)[number];
  content: string;
  intent?: IntentType;
  confidence?: number;
  orderCardOrderId?: mongoose.Types.ObjectId;
  kbCitation?: string;
  blockedSecurity?: boolean;
  actionNotice?: string;
  createdAt: Date;
}

export interface IConversation extends Document {
  customerName: string;
  customerEmail: string;
  channel: (typeof CHANNELS)[number];
  intent: IntentType;
  confidence: number;
  status: (typeof CONVERSATION_STATUSES)[number];
  satisfactionScore?: number;
  linkedOrderNumber?: string;
  messages: IChatMessage[];
  lastMessageAt: Date;
  resolvedAt?: Date;
  escalatedAt?: Date;
  assignedAgentId?: mongoose.Types.ObjectId;
}

const messageSchema = new Schema<IChatMessage>(
  {
    sender: { type: String, enum: MESSAGE_SENDERS, required: true },
    content: { type: String, required: true },
    intent: { type: String, enum: INTENT_TYPES },
    confidence: { type: Number, min: 0, max: 1 },
    orderCardOrderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    kbCitation: { type: String },
    blockedSecurity: { type: Boolean, default: false },
    actionNotice: { type: String },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const conversationSchema = new Schema<IConversation>(
  {
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true, lowercase: true },
    channel: { type: String, enum: CHANNELS, default: 'Web Chat' },
    intent: { type: String, enum: INTENT_TYPES, default: 'GENERAL_QUERY' },
    confidence: { type: Number, min: 0, max: 1, default: 0.5 },
    status: { type: String, enum: CONVERSATION_STATUSES, default: 'Active' },
    satisfactionScore: { type: Number, min: 1, max: 5 },
    linkedOrderNumber: { type: String },
    messages: { type: [messageSchema], default: [] },
    lastMessageAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date },
    escalatedAt: { type: Date },
    assignedAgentId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

conversationSchema.index({ createdAt: -1 });
conversationSchema.index({ status: 1 });
conversationSchema.index({ intent: 1 });

export const Conversation = (mongoose.models.Conversation as unknown as mongoose.Model<IConversation>) ?? mongoose.model<IConversation>('Conversation', conversationSchema);
