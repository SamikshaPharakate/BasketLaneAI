import { apiClient } from './api';
import type {
  AppSettings,
  ChatMessage,
  Conversation,
  Escalation,
  EscalationPriority,
  IntentType,
  KnowledgeArticle,
  Order,
  RefundRequest,
  ReturnRequest,
  SecurityEvent,
  User,
} from '@/types';

// ---------- Backend response shapes (loose) ----------
interface BackendOrder {
  _id: string;
  orderId?: string;
  orderNumber: string;
  orderStatus?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  deliveryAddress?: string;
  items: { sku: string; name: string; quantity: number; unitPrice: number; category: string }[];
  totalAmount: number;
  currency?: string;
  paymentMethod?: string;
  paymentStatus: Order['paymentStatus'];
  deliveryStatus: Order['deliveryStatus'];
  carrier?: string;
  trackingNumber?: string;
  estimatedDelivery?: string;
  deliveredAt?: string;
  timeline?: { label: string; description?: string; timestamp: string; completed: boolean }[];
  createdAt?: string;
}

interface BackendMessage {
  _id?: string;
  id?: string;
  sender: ChatMessage['sender'];
  content: string;
  createdAt?: string;
  timestamp?: string;
  intent?: IntentType;
  confidence?: number;
  orderCard?: BackendOrder | null;
  kbCitation?: string;
  blockedSecurity?: boolean;
  actionNotice?: string;
}

interface BackendConversation {
  _id: string;
  customerName: string;
  customerEmail: string;
  channel: Conversation['channel'];
  intent: IntentType;
  confidence: number;
  status: Conversation['status'];
  satisfactionScore?: number;
  linkedOrderNumber?: string;
  messages?: BackendMessage[];
  lastMessageAt: string;
  createdAt: string;
}

interface BackendRefund {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  reason: string;
  eligibility: RefundRequest['eligibility'];
  eligibilityNote?: string;
  status: RefundRequest['status'];
  requestedBy: RefundRequest['requestedBy'];
  reviewedByName?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

interface BackendEscalation {
  _id: string;
  conversationId?: string | { _id: string } | null;
  orderNumber?: string;
  customerName: string;
  customerEmail: string;
  priority: EscalationPriority;
  reason: string;
  intent: IntentType;
  aiConfidence: number;
  assignedAgentName?: string;
  status: Escalation['status'];
  notes?: { _id?: string; id?: string; author: string; role: 'admin' | 'agent'; content: string; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

interface BackendArticle {
  _id: string;
  title: string;
  category: KnowledgeArticle['category'];
  summary?: string;
  content: string;
  tags: string[];
  status: KnowledgeArticle['status'];
  views: number;
  helpfulCount?: number;
  notHelpfulCount?: number;
  helpfulRate?: number;
  updatedAt: string;
  author: string;
}

interface BackendSecurityEvent {
  _id: string;
  type: SecurityEvent['type'];
  severity: SecurityEvent['severity'];
  sourceUser?: string;
  conversationId?: string;
  promptSnippet: string;
  blockedAction: string;
  status: SecurityEvent['status'];
  detectedAt: string;
}

interface BackendReturn {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  type: ReturnRequest['type'];
  reason: string;
  itemCondition?: string;
  eligibility: ReturnRequest['eligibility'];
  status: ReturnRequest['status'];
  reviewedByName?: string;
  createdAt: string;
  updatedAt: string;
}

interface BackendUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'agent' | 'customer';
  department?: string;
  status?: 'active' | 'inactive';
  lastActiveAt?: string | null;
  avatarInitials?: string;
}

interface Paginated<T> {
  success: boolean;
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

function initials(name: string): string {
  return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase() || 'U';
}

// ---------- Mappers ----------
export function mapOrder(o: BackendOrder): Order {
  return {
    id: o._id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    customerEmail: o.customerEmail,
    customerPhone: o.customerPhone,
    shippingAddress: o.shippingAddress,
    items: o.items,
    totalAmount: o.totalAmount,
    paymentMethod: o.paymentMethod ?? 'Card',
    paymentStatus: o.paymentStatus,
    deliveryStatus: o.deliveryStatus,
    carrier: o.carrier ?? 'FastFreight',
    trackingNumber: o.trackingNumber ?? '',
    estimatedDelivery: o.estimatedDelivery ?? '',
    createdAt: o.createdAt ?? new Date().toISOString(),
    deliveredAt: o.deliveredAt,
    timeline: (o.timeline ?? []).map((t, i) => ({
      id: `tl-${i}`,
      label: t.label,
      description: t.description ?? '',
      timestamp: typeof t.timestamp === 'string' ? t.timestamp : new Date(t.timestamp).toISOString(),
      completed: t.completed,
    })),
  };
}

export function mapMessage(m: BackendMessage): ChatMessage {
  return {
    id: m.id ?? m._id ?? `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sender: m.sender,
    content: m.content,
    timestamp: m.timestamp ?? m.createdAt ?? new Date().toISOString(),
    intent: m.intent,
    confidence: m.confidence,
    orderCard: m.orderCard ? mapOrder(m.orderCard) : undefined,
    kbCitation: m.kbCitation,
    blockedSecurity: m.blockedSecurity,
    actionNotice: m.actionNotice,
  };
}

export function mapConversation(c: BackendConversation): Conversation {
  return {
    id: c._id,
    customerName: c.customerName,
    customerEmail: c.customerEmail,
    channel: c.channel,
    intent: c.intent,
    confidence: c.confidence,
    status: c.status,
    satisfactionScore: c.satisfactionScore,
    linkedOrderNumber: c.linkedOrderNumber,
    lastMessageAt: c.lastMessageAt,
    createdAt: c.createdAt,
    messages: (c.messages ?? []).map(mapMessage),
  };
}

export function mapRefund(r: BackendRefund): RefundRequest {
  return {
    id: r._id,
    orderNumber: r.orderNumber,
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    amount: r.amount,
    reason: r.reason,
    eligibility: r.eligibility,
    eligibilityNote: r.eligibilityNote ?? '',
    status: r.status,
    requestedBy: r.requestedBy,
    reviewedBy: r.reviewedByName,
    reviewNote: r.reviewNote,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export function mapEscalation(e: BackendEscalation): Escalation {
  return {
    id: e._id,
    conversationId: typeof e.conversationId === 'object' && e.conversationId ? e.conversationId._id : (e.conversationId ?? ''),
    orderNumber: e.orderNumber,
    customerName: e.customerName,
    customerEmail: e.customerEmail,
    priority: e.priority,
    reason: e.reason,
    intent: e.intent,
    aiConfidence: e.aiConfidence,
    assignedAgent: e.assignedAgentName ?? 'Unassigned',
    status: e.status,
    notes: (e.notes ?? []).map((n, i) => ({
      id: n.id ?? n._id ?? `note-${i}`,
      author: n.author,
      role: n.role,
      content: n.content,
      createdAt: n.createdAt,
    })),
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

export function mapArticle(a: BackendArticle): KnowledgeArticle {
  const helpful = a.helpfulCount ?? 0;
  const notHelpful = a.notHelpfulCount ?? 0;
  const total = helpful + notHelpful;
  return {
    id: a._id,
    title: a.title,
    category: a.category,
    summary: a.summary ?? '',
    content: a.content,
    tags: a.tags ?? [],
    status: a.status,
    views: a.views ?? 0,
    helpfulRate: a.helpfulRate ?? (total > 0 ? Math.round((helpful / total) * 100) : 100),
    updatedAt: a.updatedAt,
    author: a.author,
  };
}

export function mapSecurityEvent(e: BackendSecurityEvent): SecurityEvent {
  return {
    id: e._id,
    type: e.type,
    severity: e.severity,
    sourceUser: e.sourceUser ?? 'unknown',
    conversationId: e.conversationId,
    promptSnippet: e.promptSnippet,
    blockedAction: e.blockedAction,
    status: e.status,
    detectedAt: e.detectedAt,
  };
}

export function mapReturn(r: BackendReturn): ReturnRequest {
  return {
    id: r._id,
    orderNumber: r.orderNumber,
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    type: r.type,
    reason: r.reason,
    itemCondition: r.itemCondition ?? '',
    eligibility: r.eligibility,
    status: r.status,
    reviewedBy: r.reviewedByName,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export function mapUser(u: BackendUser): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role === 'customer' ? 'agent' : u.role,
    avatarInitials: u.avatarInitials ?? initials(u.name),
    department: u.department ?? '',
    status: u.status ?? 'active',
    lastActiveAt: u.lastActiveAt ?? new Date().toISOString(),
  };
}

// ---------- API service ----------
async function getList<T>(url: string, params: Record<string, string | number | undefined> = {}): Promise<T[]> {
  const { data } = await apiClient.get<Paginated<T> | { success: boolean; data: T[] }>(url, { params: { limit: 100, ...params } });
  return Array.isArray(data.data) ? data.data : [];
}

export const backendApi = {
  // Orders
  orders: {
    list: async (params: Record<string, string | undefined> = {}) =>
      (await getList<BackendOrder>('/orders', params)).map(mapOrder),
    get: async (id: string) => mapOrder((await apiClient.get<{ data: BackendOrder }>(`/orders/${id}`)).data.data),
    track: async (orderNumber: string) =>
      mapOrder((await apiClient.get<{ data: BackendOrder }>(`/orders/track/${orderNumber}`)).data.data),
    updateStatus: async (id: string, deliveryStatus: Order['deliveryStatus'], note?: string) =>
      mapOrder((await apiClient.patch<{ data: BackendOrder }>(`/orders/${id}/status`, { deliveryStatus, note })).data.data),
  },

  // Conversations
  conversations: {
    list: async (params: Record<string, string | undefined> = {}) =>
      (await getList<BackendConversation>('/conversations', params)).map(mapConversation),
    get: async (id: string) =>
      mapConversation((await apiClient.get<{ data: BackendConversation }>(`/conversations/${id}`)).data.data),
    create: async (input: { customerName: string; customerEmail: string; channel?: Conversation['channel']; linkedOrderNumber?: string }) =>
      mapConversation((await apiClient.post<{ data: BackendConversation }>('/conversations', input)).data.data),
    update: async (id: string, patch: { status?: Conversation['status']; satisfactionScore?: number; linkedOrderNumber?: string }) =>
      mapConversation((await apiClient.patch<{ data: BackendConversation }>(`/conversations/${id}`, patch)).data.data),
    sendMessage: async (id: string, content: string) => {
      const res = await apiClient.post<{ data: BackendConversation }>(`/conversations/${id}/messages`, {
        sender: 'customer',
        content,
      });
      return mapConversation(res.data.data);
    },
    clearMessages: async (id: string) =>
      mapConversation((await apiClient.delete<{ data: BackendConversation }>(`/conversations/${id}/messages`)).data.data),
    escalate: async (id: string, reason: string, priority: EscalationPriority) => {
      const res = await apiClient.post<{ data: unknown }>(`/conversations/${id}/escalate`, { reason, priority });
      return res.data.data;
    },
  },

  // Refunds
  refunds: {
    list: async (params: Record<string, string | undefined> = {}) =>
      (await getList<BackendRefund>('/refunds', params)).map(mapRefund),
    create: async (input: { orderNumber: string; amount: number; reason: string }) =>
      mapRefund((await apiClient.post<{ data: BackendRefund }>('/refunds', input)).data.data),
    review: async (id: string, decision: 'Approved' | 'Rejected', note: string) =>
      mapRefund(
        (await apiClient.patch<{ data: BackendRefund }>(`/refunds/${id}/${decision.toLowerCase()}`, { note })).data.data,
      ),
    process: async (id: string) =>
      mapRefund((await apiClient.patch<{ data: BackendRefund }>(`/refunds/${id}/process`)).data.data),
  },

  // Returns
  returns: {
    list: async (params: Record<string, string | undefined> = {}) =>
      (await getList<BackendReturn>('/returns', params)).map(mapReturn),
    create: async (input: { orderNumber: string; type: ReturnRequest['type']; reason: string; itemCondition: string }) =>
      mapReturn((await apiClient.post<{ data: BackendReturn }>('/returns', input)).data.data),
    review: async (id: string, status: ReturnRequest['status'], note?: string) =>
      mapReturn((await apiClient.patch<{ data: BackendReturn }>(`/returns/${id}/review`, { status, note })).data.data),
  },

  // Escalations
  escalations: {
    list: async (params: Record<string, string | undefined> = {}) =>
      (await getList<BackendEscalation>('/escalations', params)).map(mapEscalation),
    get: async (id: string) =>
      mapEscalation((await apiClient.get<{ data: BackendEscalation }>(`/escalations/${id}`)).data.data),
    create: async (input: { customerName: string; customerEmail: string; reason: string; priority?: EscalationPriority; orderNumber?: string; conversationId?: string; intent?: IntentType; aiConfidence?: number }) =>
      mapEscalation((await apiClient.post<{ data: BackendEscalation }>('/escalations', input)).data.data),
    assign: async (id: string, agentId: string) =>
      mapEscalation((await apiClient.patch<{ data: BackendEscalation }>(`/escalations/${id}/assign`, { agentId })).data.data),
    resolve: async (id: string, note?: string) =>
      mapEscalation((await apiClient.patch<{ data: BackendEscalation }>(`/escalations/${id}/resolve`, { note })).data.data),
    reopen: async (id: string, note?: string) =>
      mapEscalation((await apiClient.patch<{ data: BackendEscalation }>(`/escalations/${id}/reopen`, { note })).data.data),
    addNote: async (id: string, content: string) =>
      mapEscalation((await apiClient.post<{ data: BackendEscalation }>(`/escalations/${id}/notes`, { content })).data.data),
  },

  // Knowledge base
  knowledge: {
    list: async (params: Record<string, string | undefined> = {}) =>
      (await getList<BackendArticle>('/knowledge', params)).map(mapArticle),
    create: async (input: { title: string; category: KnowledgeArticle['category']; summary: string; content: string; tags: string[]; status: KnowledgeArticle['status'] }) =>
      mapArticle((await apiClient.post<{ data: BackendArticle }>('/knowledge', input)).data.data),
    update: async (id: string, patch: Partial<{ title: string; category: KnowledgeArticle['category']; summary: string; content: string; tags: string[]; status: KnowledgeArticle['status'] }>) =>
      mapArticle((await apiClient.patch<{ data: BackendArticle }>(`/knowledge/${id}`, patch)).data.data),
    remove: async (id: string) => {
      await apiClient.delete(`/knowledge/${id}`);
    },
  },

  // Security & Audit Logs
  security: {
    list: async (params: Record<string, string | undefined> = {}) =>
      (await getList<BackendSecurityEvent>('/security', params)).map(mapSecurityEvent),
    updateStatus: async (id: string, status: SecurityEvent['status']) =>
      mapSecurityEvent((await apiClient.patch<{ data: BackendSecurityEvent }>(`/security/${id}/status`, { status })).data.data),
    auditLogs: async (params: Record<string, string | undefined> = {}) =>
      getList<{ _id: string; actorEmail?: string; actorRole?: string; action: string; entity: string; entityId?: string; ip?: string; createdAt: string; metadata?: Record<string, unknown> }>('/audit-logs', params),
  },

  // Users / team
  users: {
    agents: async () => (await apiClient.get<{ data: BackendUser[] }>('/users/agents')).data.data.map(mapUser),
    list: async () => (await getList<BackendUser>('/users')).map(mapUser),
    create: async (input: { name: string; email: string; role: 'admin' | 'agent'; department?: string; password?: string }) => {
      const res = await apiClient.post<{ data: BackendUser }>('/users', input);
      return mapUser(res.data.data);
    },
    update: async (id: string, patch: { name?: string; role?: User['role']; department?: string; status?: 'active' | 'inactive' }) => {
      const res = await apiClient.patch<{ data: BackendUser }>(`/users/${id}`, patch);
      return mapUser(res.data.data);
    },
    remove: async (id: string) => {
      await apiClient.delete(`/users/${id}`);
    },
  },

  // Settings
  settings: {
    get: async () => (await apiClient.get<{ data: AppSettings }>('/settings')).data.data,
    update: async (patch: Partial<AppSettings>) =>
      (await apiClient.patch<{ data: AppSettings }>('/settings', patch)).data.data,
  },

  // Analytics
  analytics: {
    overview: async (days?: number) =>
      (
        await apiClient.get<{
          data: {
            days: number | null;
            totalConversations: number;
            aiResolvedConversations: number;
            totalResolvedConversations: number;
            aiResolutionRate: number | null;
            avgResponseTimeSeconds: number | null;
            customerSatisfaction: number | null;
            satisfactionCount: number;
            pendingRefunds: number;
            openEscalations: number;
            conversationsDeltaPct: number | null;
            aiResolutionDeltaPct: number | null;
            avgResponseDeltaSeconds: number | null;
            csatDelta: number | null;
          };
        }>('/analytics/overview', { params: days ? { days } : undefined })
      ).data.data,
    trends: async (days = 30) =>
      (await apiClient.get<{ data: { date: string; conversations: number; aiResolved: number; escalated: number; csat: number }[] }>('/analytics/conversations', { params: { days } })).data.data,
    aiPerformance: async (days?: number) =>
      (
        await apiClient.get<{
          data: {
            totalConversations: number;
            aiResolvedConversations: number;
            resolvedConversations: number;
            resolutionRate: number | null;
            escalationRate: number | null;
            meanConfidence: number | null;
            blockedSecurityActions: number;
            byIntent: { _id: string; count: number; avgConfidence: number }[];
            confidenceDistribution: { _id: string | number; count: number }[];
          };
        }>('/analytics/ai-performance', { params: days ? { days } : undefined })
      ).data.data,
    refunds: async () => (await apiClient.get<{ data: Record<string, unknown> }>('/analytics/refunds')).data.data,
    escalations: async (days?: number) =>
      (
        await apiClient.get<{
          data: {
            byPriority: { _id: string; count: number }[];
            byStatus: { _id: string; count: number }[];
            byAssignee: { _id: string; count: number }[];
            avgResolutionHours: number;
          };
        }>('/analytics/escalations', { params: days ? { days } : undefined })
      ).data.data,
  },

  health: async () =>
    (
      await apiClient.get<{
        status: string;
        uptime: number;
        database?: string;
        environment?: string;
      }>('/health')
    ).data,

  // Notifications
  notifications: {
    list: async (unreadOnly = false) =>
      (await apiClient.get<{ data: { _id: string; type: string; title: string; message: string; link?: string; read: boolean; createdAt: string }[] }>('/notifications', { params: { unread: unreadOnly } })).data.data,
    markRead: async (id: string) => apiClient.patch(`/notifications/${id}/read`),
    markAllRead: async () => apiClient.patch('/notifications/read-all'),
  },
};
