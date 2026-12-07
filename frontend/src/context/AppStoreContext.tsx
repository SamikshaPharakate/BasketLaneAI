import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { backendApi } from '@/services/backendApi';
import { USE_MOCK_API } from '@/services/api';
import {
  DEMO_USERS,
  INITIAL_CONVERSATIONS,
  INITIAL_ESCALATIONS,
  INITIAL_KB_ARTICLES,
  INITIAL_ORDERS,
  INITIAL_REFUNDS,
  INITIAL_RETURNS,
  INITIAL_SECURITY_EVENTS,
  INITIAL_SETTINGS,
} from '@/lib/mockData';
import { ArticleFormValues, TeamMemberFormValues } from '@/lib/validations';
import { evaluateCustomerMessage } from '@/services/mockChatEngine';
import {
  AppSettings,
  ChatMessage,
  Conversation,
  Escalation,
  EscalationPriority,
  KnowledgeArticle,
  Order,
  RefundRequest,
  ReturnRequest,
  SecurityEvent,
  ToastItem,
  User,
} from '@/types';
import { useAuth } from './AuthContext';

export interface AnalyticsOverviewData {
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
}

export interface SystemHealthData {
  status: string;
  uptime: number;
  database?: string;
  environment?: string;
}

interface AppStoreValue {
  orders: Order[];
  refunds: RefundRequest[];
  returns: ReturnRequest[];
  conversations: Conversation[];
  escalations: Escalation[];
  articles: KnowledgeArticle[];
  securityEvents: SecurityEvent[];
  teamMembers: User[];
  settings: AppSettings;
  toasts: ToastItem[];
  isLoadingData: boolean;
  simulatedError: string | null;
  analyticsOverview: AnalyticsOverviewData | null;
  systemHealth: SystemHealthData | null;
  conversationTrends: { date: string; conversations: number; aiResolved: number; escalated: number; csat: number }[];
  trendDays: number;
  loadOverview: (days?: number) => Promise<void>;
  loadTrends: (days: number) => Promise<void>;
  notifications: { _id: string; type: string; title: string; message: string; link?: string; read: boolean; createdAt: string }[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  refreshData: (forceError?: boolean) => void;
  clearSimulatedError: () => void;
  markAllNotificationsRead: () => Promise<void>;

  reviewRefund: (refundId: string, decision: 'Approved' | 'Rejected', note: string) => Promise<void>;
  processRefund: (refundId: string) => Promise<void>;
  createRefundRequest: (input: { orderNumber: string; amount: number; reason: string }) => Promise<void>;
  reviewReturn: (returnId: string, decision: 'Approved' | 'Rejected' | 'Completed') => Promise<void>;
  createReturnRequest: (input: { orderNumber: string; type: 'Return' | 'Cancellation'; reason: string; itemCondition: string }) => Promise<void>;

  assignEscalation: (escalationId: string, agentName: string) => Promise<void>;
  updateEscalationStatus: (escalationId: string, status: 'Open' | 'In Progress' | 'Resolved' | 'Reopened') => Promise<void>;
  addEscalationNote: (escalationId: string, content: string) => Promise<void>;

  sendChatMessage: (conversationId: string, content: string) => Promise<void>;
  hydrateConversation: (conversationId: string) => Promise<void>;
  createNewConversation: (customerName: string, customerEmail: string, orderNumber?: string) => Promise<Conversation>;
  clearConversationMessages: (conversationId: string) => Promise<void>;
  escalateConversation: (conversationId: string, reason: string, priority?: EscalationPriority) => Promise<void>;
  closeConversation: (conversationId: string) => Promise<void>;
  updateOrderStatus: (orderId: string, status: Order['deliveryStatus']) => Promise<void>;

  createArticle: (values: ArticleFormValues) => Promise<void>;
  updateArticle: (id: string, values: ArticleFormValues) => Promise<void>;
  deleteArticle: (id: string) => Promise<void>;
  toggleArticleStatus: (id: string) => Promise<void>;

  updateSecurityEventStatus: (id: string, status: 'Blocked' | 'Reviewed' | 'Flagged') => Promise<void>;

  updateSettings: (next: AppSettings) => Promise<void>;
  addTeamMember: (values: TeamMemberFormValues) => Promise<void>;
  toggleTeamMemberStatus: (id: string) => Promise<void>;
  removeTeamMember: (id: string) => Promise<void>;
}

const AppStoreContext = createContext<AppStoreValue | undefined>(undefined);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const actorName = user?.name || 'Support Agent';
  const live = !USE_MOCK_API;

  const [orders, setOrders] = useState<Order[]>(live ? [] : INITIAL_ORDERS);
  const [refunds, setRefunds] = useState<RefundRequest[]>(live ? [] : INITIAL_REFUNDS);
  const [returns, setReturns] = useState<ReturnRequest[]>(live ? [] : INITIAL_RETURNS);
  const [conversations, setConversations] = useState<Conversation[]>(live ? [] : INITIAL_CONVERSATIONS);
  const [escalations, setEscalations] = useState<Escalation[]>(live ? [] : INITIAL_ESCALATIONS);
  const [articles, setArticles] = useState<KnowledgeArticle[]>(live ? [] : INITIAL_KB_ARTICLES);
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>(live ? [] : INITIAL_SECURITY_EVENTS);
  const [teamMembers, setTeamMembers] = useState<User[]>(live ? [] : DEMO_USERS);
  const [settings, setSettings] = useState<AppSettings>(INITIAL_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [simulatedError, setSimulatedError] = useState<string | null>(null);
  const [analyticsOverview, setAnalyticsOverview] = useState<AnalyticsOverviewData | null>(null);
  const [systemHealth, setSystemHealth] = useState<SystemHealthData | null>(null);
  const [conversationTrends, setConversationTrends] = useState<AppStoreValue['conversationTrends']>([]);
  const [trendDays, setTrendDays] = useState(30);
  const [notifications, setNotifications] = useState<AppStoreValue['notifications']>([]);
  const sendLock = useRef<Set<string>>(new Set());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => dismissToast(id), 4000);
    },
    [dismissToast]
  );

  const loadAll = useCallback(async () => {
    if (!live || !isAuthenticated) return;
    setIsLoadingData(true);
    setSimulatedError(null);
    const isAdmin = user?.role === 'admin';
    try {
      const [o, r, ret, c, e, a, s, u, set_, an, tr, noti, hlth] = await Promise.all([
        backendApi.orders.list(),
        backendApi.refunds.list(),
        backendApi.returns.list(),
        backendApi.conversations.list(),
        backendApi.escalations.list(),
        backendApi.knowledge.list(),
        isAdmin ? backendApi.security.list() : Promise.resolve([]),
        isAdmin ? backendApi.users.list().catch(() => []) : backendApi.users.agents().catch(() => []),
        isAdmin ? backendApi.settings.get().catch(() => null) : Promise.resolve(null),
        isAdmin ? backendApi.analytics.overview().catch(() => null) : Promise.resolve(null),
        isAdmin ? backendApi.analytics.trends(trendDays).catch(() => []) : Promise.resolve([]),
        backendApi.notifications.list().catch(() => []),
        isAdmin ? backendApi.health().catch(() => null) : Promise.resolve(null),
      ]);
      setOrders(o);
      setRefunds(r);
      setReturns(ret);
      setConversations(c);
      setEscalations(e);
      setArticles(a);
      setSecurityEvents(s);
      setTeamMembers(u);
      if (set_) setSettings(set_);
      setAnalyticsOverview(an);
      setConversationTrends(tr);
      setNotifications(noti);
      setSystemHealth(hlth);
    } catch (err) {
      setSimulatedError(err instanceof Error ? err.message : 'Failed to load workspace data');
      pushToast({ title: 'Sync failed', description: 'Could not reach the API server.', variant: 'error' });
    } finally {
      setIsLoadingData(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, isAuthenticated, user?.role]);

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, live]);

  const loadOverview = useCallback(async (days?: number) => {
    if (!live || user?.role !== 'admin') return;
    try {
      setAnalyticsOverview(await backendApi.analytics.overview(days));
    } catch {
      /* keep existing overview */
    }
  }, [live, user?.role]);

  const loadTrends = useCallback(async (days: number) => {
    if (!live || user?.role !== 'admin') {
      setTrendDays(days);
      return;
    }
    try {
      setConversationTrends(await backendApi.analytics.trends(days));
      setTrendDays(days);
    } catch {
      /* keep existing trends */
    }
  }, [live, user?.role]);

  const refreshNotifications = useCallback(async () => {
    if (!live) return;
    try {
      setNotifications(await backendApi.notifications.list());
    } catch {
      /* ignore */
    }
  }, [live]);

  const refreshData = (forceError = false) => {
    if (live) {
      void loadAll();
      void refreshNotifications();
      return;
    }
    setIsLoadingData(true);
    setSimulatedError(null);
    setTimeout(() => {
      setIsLoadingData(false);
      if (forceError) {
        setSimulatedError('Unable to reach support telemetry service. Please retry.');
        pushToast({ title: 'Sync failed', description: 'Simulated service outage triggered for diagnostics.', variant: 'error' });
      } else {
        pushToast({ title: 'Workspace synced', description: 'All queues, orders, and analytics refreshed.', variant: 'success' });
      }
    }, 450);
  };

  const clearSimulatedError = () => setSimulatedError(null);

  const replaceConversation = (conv: Conversation) =>
    setConversations((prev) => prev.map((c) => (c.id === conv.id ? conv : c)));

  const reviewRefund = async (refundId: string, decision: 'Approved' | 'Rejected', note: string) => {
    if (user?.role !== 'admin') {
      pushToast({ title: 'Admin approval required', description: 'Only administrators can approve or reject refund requests.', variant: 'error' });
      return;
    }
    if (!live) {
      const now = new Date().toISOString();
      let orderNum = '';
      setRefunds((prev) => prev.map((r) => { if (r.id === refundId) { orderNum = r.orderNumber; return { ...r, status: decision, reviewedBy: actorName, reviewNote: note || `${decision} by ${actorName}`, updatedAt: now }; } return r; }));
      if (decision === 'Approved' && orderNum) setOrders((prev) => prev.map((o) => (o.orderNumber === orderNum ? { ...o, paymentStatus: 'Refunded' as const } : o)));
      pushToast({ title: `Refund ${refundId} ${decision}`, variant: decision === 'Approved' ? 'success' : 'warning' });
      return;
    }
    try {
      await backendApi.refunds.review(refundId, decision, note);
      setRefunds(await backendApi.refunds.list());
      setOrders(await backendApi.orders.list());
      pushToast({ title: `Refund ${decision.toLowerCase()}`, variant: decision === 'Approved' ? 'success' : 'warning' });
    } catch (err) {
      pushToast({ title: 'Refund review failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const processRefund = async (refundId: string) => {
    if (user?.role !== 'admin') {
      pushToast({ title: 'Admin approval required', description: 'Only administrators can process refunds.', variant: 'error' });
      return;
    }
    if (!live) {
      const now = new Date().toISOString();
      setRefunds((prev) => prev.map((r) => (r.id === refundId ? { ...r, status: 'Processed' as const, updatedAt: now } : r)));
      pushToast({ title: `Refund ${refundId} processed`, variant: 'success' });
      return;
    }
    try {
      await backendApi.refunds.process(refundId);
      setRefunds(await backendApi.refunds.list());
      setOrders(await backendApi.orders.list());
      pushToast({ title: 'Refund processed', description: 'Simulated payout recorded in audit trail.', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Process refund failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const createRefundRequest = async (input: { orderNumber: string; amount: number; reason: string }) => {
    if (!live) {
      const order = orders.find((o) => o.orderNumber.toUpperCase() === input.orderNumber.toUpperCase());
      const now = new Date().toISOString();
      const item: RefundRequest = {
        id: `REF-${Math.floor(310 + Math.random() * 600)}`,
        orderNumber: order?.orderNumber ?? input.orderNumber.toUpperCase(),
        customerName: order?.customerName ?? 'Customer',
        customerEmail: order?.customerEmail ?? 'customer@example.com',
        amount: input.amount,
        reason: input.reason,
        eligibility: input.amount > 500 ? 'Needs Review' : 'Eligible',
        eligibilityNote: input.amount > 500 ? 'Exceeds threshold; requires admin review.' : 'Within refund policy window.',
        status: 'Pending Approval',
        requestedBy: 'Support Agent',
        createdAt: now,
        updatedAt: now,
      };
      setRefunds((prev) => [item, ...prev]);
      pushToast({ title: 'Refund request created', description: `Queued ${item.id} for Admin approval.`, variant: 'success' });
      return;
    }
    try {
      const created = await backendApi.refunds.create(input);
      setRefunds(await backendApi.refunds.list());
      pushToast({ title: 'Refund request created', description: `Queued ${created.id} for Admin approval.`, variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Create refund failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const reviewReturn = async (returnId: string, decision: 'Approved' | 'Rejected' | 'Completed') => {
    if (!live) {
      const now = new Date().toISOString();
      let cancelled = '';
      setReturns((prev) => prev.map((r) => { if (r.id === returnId) { if (r.type === 'Cancellation' && decision !== 'Rejected') cancelled = r.orderNumber; return { ...r, status: decision, reviewedBy: actorName, updatedAt: now }; } return r; }));
      if (cancelled) setOrders((prev) => prev.map((o) => (o.orderNumber === cancelled ? { ...o, deliveryStatus: 'Cancelled' as const } : o)));
      pushToast({ title: `Request ${returnId} marked ${decision}`, variant: decision === 'Rejected' ? 'warning' : 'success' });
      return;
    }
    try {
      await backendApi.returns.review(returnId, decision);
      setReturns(await backendApi.returns.list());
      setOrders(await backendApi.orders.list());
      pushToast({ title: `Return request ${decision.toLowerCase()}`, variant: decision === 'Rejected' ? 'warning' : 'success' });
    } catch (err) {
      pushToast({ title: 'Return review failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const createReturnRequest = async (input: { orderNumber: string; type: 'Return' | 'Cancellation'; reason: string; itemCondition: string }) => {
    if (!live) {
      const order = orders.find((o) => o.orderNumber.toUpperCase() === input.orderNumber.toUpperCase());
      const now = new Date().toISOString();
      const item: ReturnRequest = {
        id: `RET-${Math.floor(505 + Math.random() * 400)}`, orderNumber: order?.orderNumber ?? input.orderNumber.toUpperCase(),
        customerName: order?.customerName ?? 'Walk-in Customer', customerEmail: order?.customerEmail ?? 'customer@example.com',
        type: input.type, reason: input.reason, itemCondition: input.itemCondition,
        eligibility: input.type === 'Cancellation' && order && !['Processing', 'Packed'].includes(order.deliveryStatus) ? 'Ineligible' : 'Eligible',
        status: 'Pending Approval', createdAt: now, updatedAt: now,
      };
      setReturns((prev) => [item, ...prev]);
      pushToast({ title: `${input.type} request ${item.id} created`, variant: 'success' });
      return;
    }
    try {
      await backendApi.returns.create(input);
      setReturns(await backendApi.returns.list());
      pushToast({ title: `${input.type} request created`, variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Could not create request', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const assignEscalation = async (escalationId: string, agentName: string) => {
    if (!live) {
      const now = new Date().toISOString();
      setEscalations((prev) => prev.map((e) => (e.id === escalationId ? { ...e, assignedAgent: agentName, status: e.status === 'Open' ? 'In Progress' : e.status, updatedAt: now } : e)));
      pushToast({ title: `Escalation ${escalationId} assigned`, description: `Assigned to ${agentName}`, variant: 'info' });
      return;
    }
    try {
      const agent = teamMembers.find((m) => m.name === agentName);
      if (!agent) throw new Error('Agent not found');
      await backendApi.escalations.assign(escalationId, agent.id);
      setEscalations(await backendApi.escalations.list());
      pushToast({ title: 'Escalation assigned', variant: 'info' });
    } catch (err) {
      pushToast({ title: 'Assign failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const updateEscalationStatus = async (escalationId: string, status: 'Open' | 'In Progress' | 'Resolved' | 'Reopened') => {
    if (!live) {
      const now = new Date().toISOString();
      setEscalations((prev) => prev.map((e) => (e.id === escalationId ? { ...e, status, updatedAt: now } : e)));
      pushToast({ title: `Escalation ${escalationId} → ${status}`, variant: status === 'Resolved' ? 'success' : 'info' });
      return;
    }
    try {
      if (status === 'Resolved') await backendApi.escalations.resolve(escalationId);
      else if (status === 'Reopened') await backendApi.escalations.reopen(escalationId);
      else {
        // Open/In Progress have no dedicated endpoint; reflect locally
        setEscalations((prev) => prev.map((e) => (e.id === escalationId ? { ...e, status, updatedAt: new Date().toISOString() } : e)));
        pushToast({ title: `Escalation ${escalationId} → ${status}`, variant: 'info' });
        return;
      }
      setEscalations(await backendApi.escalations.list());
      pushToast({ title: `Escalation ${status.toLowerCase()}`, variant: status === 'Resolved' ? 'success' : 'info' });
    } catch (err) {
      pushToast({ title: 'Status update failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const addEscalationNote = async (escalationId: string, content: string) => {
    if (!live) {
      const now = new Date().toISOString();
      setEscalations((prev) => prev.map((e) => (e.id === escalationId ? { ...e, updatedAt: now, notes: [...e.notes, { id: `note-${Date.now()}`, author: actorName, role: user?.role || 'agent', content, createdAt: now }] } : e)));
      pushToast({ title: 'Internal note added', variant: 'success' });
      return;
    }
    try {
      await backendApi.escalations.addNote(escalationId, content);
      setEscalations(await backendApi.escalations.list());
      pushToast({ title: 'Internal note added', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Note failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const escalateConversation = async (conversationId: string, reason: string, priority: EscalationPriority = 'High') => {
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    if (!live) {
      const now = new Date().toISOString();
      const newEsc: Escalation = {
        id: `ESC-${Math.floor(205 + Math.random() * 700)}`, conversationId: conv.id, orderNumber: conv.linkedOrderNumber,
        customerName: conv.customerName, customerEmail: conv.customerEmail, priority, reason, intent: conv.intent,
        aiConfidence: conv.confidence, assignedAgent: settings.escalation.defaultAssignee, status: 'Open', notes: [], createdAt: now, updatedAt: now,
      };
      setEscalations((prev) => [newEsc, ...prev]);
      replaceConversation({ ...conv, status: 'Escalated', lastMessageAt: now });
      pushToast({ title: `Escalated (${newEsc.id})`, variant: 'warning' });
      return;
    }
    try {
      await backendApi.conversations.escalate(conversationId, reason, priority);
      setEscalations(await backendApi.escalations.list());
      const updated = await backendApi.conversations.get(conversationId);
      replaceConversation(updated);
      pushToast({ title: 'Conversation escalated', variant: 'warning' });
    } catch (err) {
      pushToast({ title: 'Escalation failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const sendChatMessage = async (conversationId: string, content: string) => {
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    if (sendLock.current.has(conversationId)) return; // avoid duplicate in-flight sends
    sendLock.current.add(conversationId);
    try {
      if (live) {
        const updated = await backendApi.conversations.sendMessage(conversationId, content);
        replaceConversation(updated);
        // Refresh dependent queues — AI may have created refunds/escalations
        void backendApi.refunds.list().then(setRefunds).catch(() => undefined);
        void backendApi.escalations.list().then(setEscalations).catch(() => undefined);
        void backendApi.security.list().then(setSecurityEvents).catch(() => undefined);
        return;
      }
      // Mock path (unchanged behavior)
      const now = new Date().toISOString();
      const customerMsg: ChatMessage = { id: `msg-${Date.now()}-c`, sender: 'customer', content, timestamp: now };
      setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, lastMessageAt: now, messages: [...c.messages, customerMsg] } : c)));
      await new Promise((r) => setTimeout(r, 650));
      const evaluation = evaluateCustomerMessage({ text: content, customerName: conv.customerName, conversationId: conv.id, linkedOrderNumber: conv.linkedOrderNumber, orders, articles, settings });
      if (evaluation.securityViolation) {
        const secEvent: SecurityEvent = { ...evaluation.securityViolation, id: `SEC-${Math.floor(905 + Math.random() * 90)}`, detectedAt: new Date().toISOString() };
        setSecurityEvents((prev) => [secEvent, ...prev]);
        pushToast({ title: 'Security Guardrail Triggered', description: `${secEvent.type} blocked & logged (${secEvent.id}).`, variant: 'error' });
      }
      if (evaluation.shouldCreateRefund) {
        const { order, reason, eligibility, eligibilityNote } = evaluation.shouldCreateRefund;
        const tNow = new Date().toISOString();
        setRefunds((prev) => [{ id: `REF-${Math.floor(306 + Math.random() * 600)}`, orderNumber: order.orderNumber, customerName: order.customerName, customerEmail: order.customerEmail, amount: order.totalAmount, reason, eligibility, eligibilityNote, status: 'Pending Approval', requestedBy: 'AI Agent', createdAt: tNow, updatedAt: tNow }, ...prev]);
      }
      if (evaluation.shouldCreateReturn) {
        const { order, type, reason, eligibility } = evaluation.shouldCreateReturn;
        const tNow = new Date().toISOString();
        setReturns((prev) => [{ id: `RET-${Math.floor(505 + Math.random() * 400)}`, orderNumber: order.orderNumber, customerName: order.customerName, customerEmail: order.customerEmail, type, reason, itemCondition: type === 'Cancellation' ? 'Pending warehouse check' : 'Reported by customer', eligibility, status: 'Pending Approval', createdAt: tNow, updatedAt: tNow }, ...prev]);
      }
      if (evaluation.shouldEscalate) {
        const tNow = new Date().toISOString();
        const esc = evaluation.shouldEscalate;
        setEscalations((prev) => [{ id: `ESC-${Math.floor(205 + Math.random() * 700)}`, conversationId: conv.id, orderNumber: evaluation.replyMessage.orderCard?.orderNumber || conv.linkedOrderNumber, customerName: conv.customerName, customerEmail: conv.customerEmail, priority: esc.priority, reason: esc.reason, intent: evaluation.detectedIntent, aiConfidence: evaluation.confidence, assignedAgent: settings.escalation.defaultAssignee, status: 'Open', notes: [], createdAt: tNow, updatedAt: tNow }, ...prev]);
      }
      setConversations((prev) => prev.map((c) => {
        if (c.id !== conversationId) return c;
        const nextStatus = evaluation.shouldEscalate ? 'Escalated' : evaluation.detectedIntent === 'ORDER_TRACKING' || evaluation.detectedIntent === 'GENERAL_QUERY' ? 'AI Resolved' : 'Active';
        return { ...c, intent: evaluation.detectedIntent, confidence: evaluation.confidence, status: nextStatus, linkedOrderNumber: evaluation.replyMessage.orderCard?.orderNumber || c.linkedOrderNumber, lastMessageAt: evaluation.replyMessage.timestamp, messages: [...c.messages, evaluation.replyMessage] };
      }));
    } finally {
      sendLock.current.delete(conversationId);
    }
  };

  const hydrateConversation = useCallback(async (conversationId: string) => {
    if (!live) return;
    try {
      const conv = await backendApi.conversations.get(conversationId);
      setConversations((prev) => prev.map((c) => (c.id === conv.id ? { ...conv, messages: conv.messages.length ? conv.messages : c.messages } : c)));
    } catch {
      /* leave list data as-is */
    }
  }, [live]);

  const createNewConversation = async (customerName: string, customerEmail: string, orderNumber?: string): Promise<Conversation> => {
    const now = new Date().toISOString();
    if (!live) {
      const newConv: Conversation = {
        id: `CONV-${Math.floor(8810 + Math.random() * 900)}`, customerName: customerName || 'Guest Customer', customerEmail: customerEmail || 'guest@basketlane.ai',
        channel: 'Web Chat', intent: 'GENERAL_QUERY', confidence: 0.9, status: 'Active', linkedOrderNumber: orderNumber || undefined, lastMessageAt: now, createdAt: now,
        messages: [{ id: `msg-${Date.now()}`, sender: 'ai', content: `Hello ${customerName || 'there'}! I'm Basket Lane AI. I can track your orders, check refund or return eligibility, handle cancellations, and answer store policy questions. How can I help today?`, timestamp: now, intent: 'GENERAL_QUERY', confidence: 0.95 }],
      };
      setConversations((prev) => [newConv, ...prev]);
      return newConv;
    }
    const conv = await backendApi.conversations.create({ customerName: customerName || 'Guest Customer', customerEmail: customerEmail || 'guest@basketlane.ai', channel: 'Web Chat', linkedOrderNumber: orderNumber });
    setConversations((prev) => [conv, ...prev]);
    return conv;
  };

  const clearConversationMessages = async (conversationId: string) => {
    if (!live) {
      const now = new Date().toISOString();
      setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, status: 'Active', lastMessageAt: now, messages: [{ id: `msg-reset-${Date.now()}`, sender: 'ai', content: 'Conversation cleared. How can I assist you next?', timestamp: now, intent: 'GENERAL_QUERY', confidence: 0.95 }] } : c)));
      pushToast({ title: 'Conversation cleared', variant: 'info' });
      return;
    }
    try {
      const conv = await backendApi.conversations.clearMessages(conversationId);
      replaceConversation(conv);
      pushToast({ title: 'Conversation cleared', variant: 'info' });
    } catch (err) {
      pushToast({ title: 'Clear failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const closeConversation = async (conversationId: string) => {
    if (!live) {
      setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, status: 'Closed' as const } : c)));
      pushToast({ title: `Conversation ${conversationId} closed`, variant: 'success' });
      return;
    }
    try {
      const conv = await backendApi.conversations.update(conversationId, { status: 'Closed' });
      replaceConversation(conv);
      pushToast({ title: 'Conversation closed', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Close failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const updateOrderStatus = async (orderId: string, status: Order['deliveryStatus']) => {
    if (!live) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, deliveryStatus: status } : o)));
      pushToast({ title: 'Order status updated', variant: 'success' });
      return;
    }
    try {
      await backendApi.orders.updateStatus(orderId, status);
      setOrders(await backendApi.orders.list());
      pushToast({ title: 'Order status updated', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Update failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const tagsFrom = (raw: string) => raw.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);

  const createArticle = async (values: ArticleFormValues) => {
    const payload = { title: values.title, category: values.category, summary: values.summary, content: values.content, tags: tagsFrom(values.tags), status: values.status };
    if (!live) {
      const now = new Date().toISOString();
      setArticles((prev) => [{ id: `KB-${Math.floor(107 + Math.random() * 800)}`, ...payload, views: 0, helpfulRate: 100, updatedAt: now, author: actorName }, ...prev]);
      pushToast({ title: `Article "${values.title}" created`, variant: 'success' });
      return;
    }
    try {
      await backendApi.knowledge.create(payload);
      setArticles(await backendApi.knowledge.list());
      pushToast({ title: `Article "${values.title}" created`, variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Create failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const updateArticle = async (id: string, values: ArticleFormValues) => {
    const payload = { title: values.title, category: values.category, summary: values.summary, content: values.content, tags: tagsFrom(values.tags), status: values.status };
    if (!live) {
      setArticles((prev) => prev.map((a) => (a.id === id ? { ...a, ...payload, updatedAt: new Date().toISOString() } : a)));
      pushToast({ title: 'Knowledge base article updated', variant: 'success' });
      return;
    }
    try {
      await backendApi.knowledge.update(id, payload);
      setArticles(await backendApi.knowledge.list());
      pushToast({ title: 'Knowledge base article updated', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Update failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const deleteArticle = async (id: string) => {
    if (!live) {
      setArticles((prev) => prev.filter((a) => a.id !== id));
      pushToast({ title: `Article ${id} deleted`, variant: 'warning' });
      return;
    }
    try {
      await backendApi.knowledge.remove(id);
      setArticles(await backendApi.knowledge.list());
      pushToast({ title: 'Article deleted', variant: 'warning' });
    } catch (err) {
      pushToast({ title: 'Delete failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const toggleArticleStatus = async (id: string) => {
    const article = articles.find((a) => a.id === id);
    if (!article) return;
    const next = article.status === 'Published' ? 'Draft' : 'Published';
    if (!live) {
      setArticles((prev) => prev.map((a) => (a.id === id ? { ...a, status: next, updatedAt: new Date().toISOString() } : a)));
      pushToast({ title: 'Article status updated', variant: 'info' });
      return;
    }
    try {
      await backendApi.knowledge.update(id, { status: next });
      setArticles(await backendApi.knowledge.list());
      pushToast({ title: 'Article status updated', variant: 'info' });
    } catch (err) {
      pushToast({ title: 'Update failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const updateSecurityEventStatus = async (id: string, status: 'Blocked' | 'Reviewed' | 'Flagged') => {
    if (!live) {
      setSecurityEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, status } : ev)));
      pushToast({ title: `Security event ${id} marked ${status}`, variant: 'info' });
      return;
    }
    try {
      await backendApi.security.updateStatus(id, status);
      setSecurityEvents(await backendApi.security.list());
      pushToast({ title: 'Security event updated', variant: 'info' });
    } catch (err) {
      pushToast({ title: 'Update failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const updateSettings = async (next: AppSettings) => {
    if (!live) {
      setSettings(next);
      pushToast({ title: 'Settings saved', variant: 'success' });
      return;
    }
    try {
      const saved = await backendApi.settings.update(next);
      setSettings(saved);
      pushToast({ title: 'Settings saved', description: 'AI guardrails, refund thresholds, and preferences updated.', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Save failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const addTeamMember = async (values: TeamMemberFormValues) => {
    if (!live) {
      const initials = values.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
      setTeamMembers((prev) => [...prev, { id: `usr-${Date.now()}`, name: values.name, email: values.email, role: values.role, department: values.department, avatarInitials: initials || 'TM', status: 'active', lastActiveAt: new Date().toISOString() }]);
      pushToast({ title: `${values.name} added to team`, variant: 'success' });
      return;
    }
    try {
      await backendApi.users.create({
        name: values.name,
        email: values.email,
        role: values.role,
        department: values.department,
      });
      setTeamMembers(await backendApi.users.list().catch(() => teamMembers));
      pushToast({ title: `${values.name} added to team`, variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Add failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const toggleTeamMemberStatus = async (id: string) => {
    const member = teamMembers.find((m) => m.id === id);
    if (!member) return;
    const next = member.status === 'active' ? 'inactive' : 'active';
    if (!live) {
      setTeamMembers((prev) => prev.map((m) => (m.id === id ? { ...m, status: next } : m)));
      pushToast({ title: 'Team member status updated', variant: 'info' });
      return;
    }
    try {
      await backendApi.users.update(id, { status: next });
      setTeamMembers(await backendApi.users.list());
      pushToast({ title: 'Team member status updated', variant: 'info' });
    } catch (err) {
      pushToast({ title: 'Update failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const removeTeamMember = async (id: string) => {
    if (!live) {
      setTeamMembers((prev) => prev.filter((m) => m.id !== id));
      pushToast({ title: 'Team member removed', variant: 'warning' });
      return;
    }
    try {
      await backendApi.users.remove(id);
      setTeamMembers(await backendApi.users.list());
      pushToast({ title: 'Team member removed', variant: 'warning' });
    } catch (err) {
      pushToast({ title: 'Remove failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  const markAllNotificationsRead = async () => {
    if (!live) return;
    try {
      await backendApi.notifications.markAllRead();
      await refreshNotifications();
    } catch {
      /* ignore */
    }
  };

  return (
    <AppStoreContext.Provider
      value={{
        orders, refunds, returns, conversations, escalations, articles, securityEvents, teamMembers, settings, toasts,
        isLoadingData, simulatedError, analyticsOverview, systemHealth, conversationTrends, trendDays, loadOverview, loadTrends, notifications,
        dismissToast, pushToast, refreshData, clearSimulatedError, markAllNotificationsRead,
        reviewRefund, processRefund, createRefundRequest, reviewReturn, createReturnRequest,
        assignEscalation, updateEscalationStatus, addEscalationNote,
        sendChatMessage, hydrateConversation, createNewConversation, clearConversationMessages, escalateConversation, closeConversation, updateOrderStatus,
        createArticle, updateArticle, deleteArticle, toggleArticleStatus,
        updateSecurityEventStatus, updateSettings, addTeamMember, toggleTeamMemberStatus, removeTeamMember,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
};

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used within AppStoreProvider');
  return ctx;
}
