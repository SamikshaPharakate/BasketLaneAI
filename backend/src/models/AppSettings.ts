import mongoose, { Document, Schema } from 'mongoose';

export interface IAppSettings extends Document {
  key: string;
  business: {
    companyName: string;
    supportEmail: string;
    storeDomain: string;
    timezone: string;
  };
  ai: {
    modelName: string;
    confidenceThreshold: number;
    autoEscalateLowConfidence: boolean;
    strictPromptGuard: boolean;
    maxContextMessages: number;
  };
  refundPolicy: {
    returnWindowDays: number;
    requireHumanApprovalAbove: number;
    autoRestockFeePercent: number;
    allowPartialRefunds: boolean;
  };
  escalation: {
    slaMinutesCritical: number;
    slaMinutesHigh: number;
    defaultAssignee: string;
    autoAssignRoundRobin: boolean;
  };
  notifications: {
    emailOnEscalation: boolean;
    emailOnSecurityAlert: boolean;
    slackWebhookEnabled: boolean;
    dailyDigest: boolean;
  };
}

const settingsSchema = new Schema<IAppSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'app' },
    business: {
      companyName: { type: String, default: 'Basket Lane' },
      supportEmail: { type: String, default: 'support@basketlane.ai' },
      storeDomain: { type: String, default: 'shop.basketlane.ai' },
      timezone: { type: String, default: 'UTC' },
    },
    ai: {
      modelName: { type: String, default: 'basketlane-support-v1' },
      confidenceThreshold: { type: Number, default: 0.65, min: 0, max: 1 },
      autoEscalateLowConfidence: { type: Boolean, default: true },
      strictPromptGuard: { type: Boolean, default: true },
      maxContextMessages: { type: Number, default: 20, min: 1 },
    },
    refundPolicy: {
      returnWindowDays: { type: Number, default: 30, min: 0 },
      requireHumanApprovalAbove: { type: Number, default: 100, min: 0 },
      autoRestockFeePercent: { type: Number, default: 0, min: 0, max: 100 },
      allowPartialRefunds: { type: Boolean, default: true },
    },
    escalation: {
      slaMinutesCritical: { type: Number, default: 15, min: 1 },
      slaMinutesHigh: { type: Number, default: 60, min: 1 },
      defaultAssignee: { type: String, default: '' },
      autoAssignRoundRobin: { type: Boolean, default: true },
    },
    notifications: {
      emailOnEscalation: { type: Boolean, default: true },
      emailOnSecurityAlert: { type: Boolean, default: true },
      slackWebhookEnabled: { type: Boolean, default: false },
      dailyDigest: { type: Boolean, default: true },
    },
  },
  { timestamps: true },
);

export const AppSettings = (mongoose.models.AppSettings as unknown as mongoose.Model<IAppSettings>) ?? mongoose.model<IAppSettings>('AppSettings', settingsSchema);
