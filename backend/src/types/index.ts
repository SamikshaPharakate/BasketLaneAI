export type UserRole = 'admin' | 'agent' | 'customer';

export const INTENT_TYPES = [
  'ORDER_TRACKING',
  'REFUND_REQUEST',
  'ORDER_CANCELLATION',
  'PAYMENT_ISSUE',
  'PRODUCT_ISSUE',
  'RETURN_REQUEST',
  'HUMAN_HANDOFF',
  'GENERAL_QUERY',
] as const;
export type IntentType = (typeof INTENT_TYPES)[number];

export const DELIVERY_STATUSES = [
  'Processing',
  'Packed',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const PAYMENT_STATUSES = ['Paid', 'Pending', 'Refunded', 'Partially Refunded', 'Failed'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const REFUND_ELIGIBILITIES = ['Eligible', 'Needs Review', 'Ineligible'] as const;
export type RefundEligibility = (typeof REFUND_ELIGIBILITIES)[number];

export const REFUND_STATUSES = ['Pending Approval', 'Approved', 'Rejected', 'Processed'] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

export const RETURN_TYPES = ['Return', 'Cancellation'] as const;
export type ReturnType = (typeof RETURN_TYPES)[number];

export const RETURN_STATUSES = ['Pending Approval', 'Approved', 'Rejected', 'Completed'] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const ESCALATION_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export type EscalationPriority = (typeof ESCALATION_PRIORITIES)[number];

export const ESCALATION_STATUSES = ['Open', 'In Progress', 'Resolved', 'Reopened'] as const;
export type EscalationStatus = (typeof ESCALATION_STATUSES)[number];

export const CONVERSATION_STATUSES = ['Active', 'AI Resolved', 'Escalated', 'Closed'] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export const MESSAGE_SENDERS = ['customer', 'ai', 'agent', 'system'] as const;
export type MessageSender = (typeof MESSAGE_SENDERS)[number];

export const CHANNELS = ['Web Chat', 'Email', 'Mobile App'] as const;
export type Channel = (typeof CHANNELS)[number];

export const ARTICLE_CATEGORIES = [
  'Shipping & Delivery',
  'Refunds & Billing',
  'Returns & Cancellations',
  'Account & Security',
  'Product & Warranty',
] as const;
export type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

export const ARTICLE_STATUSES = ['Published', 'Draft'] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

export const SECURITY_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export type SecuritySeverity = (typeof SECURITY_SEVERITIES)[number];

export const SECURITY_EVENT_TYPES = [
  'Prompt Injection',
  'Unauthorized Action Attempt',
  'Role Spoofing',
  'PII Exfiltration Probe',
  'Rate Limit Triggered',
  'Failed Authentication',
  'Permission Violation',
  'Unauthorized Access',
] as const;
export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];

export const SECURITY_EVENT_STATUSES = ['Blocked', 'Reviewed', 'Flagged'] as const;
export type SecurityEventStatus = (typeof SECURITY_EVENT_STATUSES)[number];
