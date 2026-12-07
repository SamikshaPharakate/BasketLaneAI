export type UserRole = 'admin' | 'agent';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarInitials: string;
  department: string;
  status: 'active' | 'inactive';
  lastActiveAt: string;
}

export type IntentType =
  | 'ORDER_TRACKING'
  | 'REFUND_REQUEST'
  | 'ORDER_CANCELLATION'
  | 'PAYMENT_ISSUE'
  | 'PRODUCT_ISSUE'
  | 'RETURN_REQUEST'
  | 'HUMAN_HANDOFF'
  | 'GENERAL_QUERY';

export type DeliveryStatus =
  | 'Processing'
  | 'Packed'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded' | 'Partially Refunded' | 'Failed';

export interface OrderItem {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  category: string;
}

export interface OrderTimelineEvent {
  id: string;
  label: string;
  description: string;
  timestamp: string;
  completed: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  items: OrderItem[];
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  deliveryStatus: DeliveryStatus;
  carrier: string;
  trackingNumber: string;
  estimatedDelivery: string;
  createdAt: string;
  deliveredAt?: string;
  timeline: OrderTimelineEvent[];
}

export type RefundEligibility = 'Eligible' | 'Needs Review' | 'Ineligible';
export type RefundStatus = 'Pending Approval' | 'Approved' | 'Rejected' | 'Processed';

export interface RefundRequest {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  reason: string;
  eligibility: RefundEligibility;
  eligibilityNote: string;
  status: RefundStatus;
  requestedBy: 'AI Agent' | 'Customer' | 'Support Agent';
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type ReturnType = 'Return' | 'Cancellation';
export type ReturnStatus = 'Pending Approval' | 'Approved' | 'Rejected' | 'Completed';

export interface ReturnRequest {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  type: ReturnType;
  reason: string;
  itemCondition: string;
  eligibility: RefundEligibility;
  status: ReturnStatus;
  createdAt: string;
  updatedAt: string;
  reviewedBy?: string;
}

export type EscalationPriority = 'Critical' | 'High' | 'Medium' | 'Low';
export type EscalationStatus = 'Open' | 'In Progress' | 'Resolved' | 'Reopened';

export interface InternalNote {
  id: string;
  author: string;
  role: UserRole;
  content: string;
  createdAt: string;
}

export interface Escalation {
  id: string;
  conversationId: string;
  orderNumber?: string;
  customerName: string;
  customerEmail: string;
  priority: EscalationPriority;
  reason: string;
  intent: IntentType;
  aiConfidence: number;
  assignedAgent: string;
  status: EscalationStatus;
  notes: InternalNote[];
  createdAt: string;
  updatedAt: string;
}

export type ConversationStatus = 'Active' | 'AI Resolved' | 'Escalated' | 'Closed';

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'ai' | 'agent' | 'system';
  content: string;
  timestamp: string;
  intent?: IntentType;
  confidence?: number;
  orderCard?: Order;
  kbCitation?: string;
  blockedSecurity?: boolean;
  actionNotice?: string;
}

export interface Conversation {
  id: string;
  customerName: string;
  customerEmail: string;
  channel: 'Web Chat' | 'Email' | 'Mobile App';
  intent: IntentType;
  confidence: number;
  status: ConversationStatus;
  satisfactionScore?: number;
  linkedOrderNumber?: string;
  lastMessageAt: string;
  createdAt: string;
  messages: ChatMessage[];
}

export type ArticleCategory =
  | 'Shipping & Delivery'
  | 'Refunds & Billing'
  | 'Returns & Cancellations'
  | 'Account & Security'
  | 'Product & Warranty';

export type ArticleStatus = 'Published' | 'Draft';

export interface KnowledgeArticle {
  id: string;
  title: string;
  category: ArticleCategory;
  summary: string;
  content: string;
  tags: string[];
  status: ArticleStatus;
  views: number;
  helpfulRate: number;
  updatedAt: string;
  author: string;
}

export type SecuritySeverity = 'Critical' | 'High' | 'Medium' | 'Low';
export type SecurityEventType =
  | 'Prompt Injection'
  | 'Unauthorized Action Attempt'
  | 'Role Spoofing'
  | 'PII Exfiltration Probe'
  | 'Rate Limit Triggered';

export interface SecurityEvent {
  id: string;
  type: SecurityEventType;
  severity: SecuritySeverity;
  sourceUser: string;
  conversationId?: string;
  promptSnippet: string;
  blockedAction: string;
  status: 'Blocked' | 'Reviewed' | 'Flagged';
  detectedAt: string;
}

export interface AppSettings {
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

export interface TrendPoint {
  date: string;
  conversations: number;
  aiResolved: number;
  escalated: number;
  csat: number;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}
