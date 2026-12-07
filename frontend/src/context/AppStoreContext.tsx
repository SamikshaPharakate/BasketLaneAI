import React, { createContext, useCallback, useContext, useState } from 'react';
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
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  refreshData: (forceError?: boolean) => void;
  clearSimulatedError: () => void;

  // Refunds
  reviewRefund: (refundId: string, decision: 'Approved' | 'Rejected', note: string) => void;

  // Returns & Cancellations
  reviewReturn: (returnId: string, decision: 'Approved' | 'Rejected' | 'Completed') => void;
  createReturnRequest: (input: { orderNumber: string; type: 'Return' | 'Cancellation'; reason: string; itemCondition: string }) => void;

  // Escalations
  assignEscalation: (escalationId: string, agentName: string) => void;
  updateEscalationStatus: (escalationId: string, status: 'Open' | 'In Progress' | 'Resolved' | 'Reopened') => void;
  addEscalationNote: (escalationId: string, content: string) => void;

  // Chat & Conversations
  sendChatMessage: (conversationId: string, content: string) => Promise<void>;
  createNewConversation: (customerName: string, customerEmail: string, orderNumber?: string) => Conversation;
  clearConversationMessages: (conversationId: string) => void;
  escalateConversation: (conversationId: string, reason: string, priority?: EscalationPriority) => void;
  closeConversation: (conversationId: string) => void;

  // Knowledge Base
  createArticle: (values: ArticleFormValues) => void;
  updateArticle: (id: string, values: ArticleFormValues) => void;
  deleteArticle: (id: string) => void;
  toggleArticleStatus: (id: string) => void;

  // Security
  updateSecurityEventStatus: (id: string, status: 'Blocked' | 'Reviewed' | 'Flagged') => void;

  // Settings & Team
  updateSettings: (next: AppSettings) => void;
  addTeamMember: (values: TeamMemberFormValues) => void;
  toggleTeamMemberStatus: (id: string) => void;
  removeTeamMember: (id: string) => void;
}

const AppStoreContext = createContext<AppStoreValue | undefined>(undefined);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const actorName = user?.name || 'Samiksha Pharakate';

  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [refunds, setRefunds] = useState<RefundRequest[]>(INITIAL_REFUNDS);
  const [returns, setReturns] = useState<ReturnRequest[]>(INITIAL_RETURNS);
  const [conversations, setConversations] = useState<Conversation[]>(INITIAL_CONVERSATIONS);
  const [escalations, setEscalations] = useState<Escalation[]>(INITIAL_ESCALATIONS);
  const [articles, setArticles] = useState<KnowledgeArticle[]>(INITIAL_KB_ARTICLES);
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>(INITIAL_SECURITY_EVENTS);
  const [teamMembers, setTeamMembers] = useState<User[]>(DEMO_USERS);
  const [settings, setSettings] = useState<AppSettings>(INITIAL_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [simulatedError, setSimulatedError] = useState<string | null>(null);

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

  const refreshData = (forceError = false) => {
    setIsLoadingData(true);
    setSimulatedError(null);
    setTimeout(() => {
      setIsLoadingData(false);
      if (forceError) {
        setSimulatedError('Unable to reach support telemetry service. Please retry.');
        pushToast({
          title: 'Sync failed',
          description: 'Simulated service outage triggered for diagnostics.',
          variant: 'error',
        });
      } else {
        pushToast({
          title: 'Workspace synced',
          description: 'All queues, orders, and analytics refreshed.',
          variant: 'success',
        });
      }
    }, 450);
  };

  const clearSimulatedError = () => setSimulatedError(null);

  const reviewRefund = (refundId: string, decision: 'Approved' | 'Rejected', note: string) => {
    const now = new Date().toISOString();
    let targetOrderNumber = '';
    setRefunds((prev) =>
      prev.map((r) => {
        if (r.id !== refundId) return r;
        targetOrderNumber = r.orderNumber;
        return {
          ...r,
          status: decision,
          reviewedBy: actorName,
          reviewNote: note || `${decision} by ${actorName}`,
          updatedAt: now,
        };
      })
    );

    if (decision === 'Approved' && targetOrderNumber) {
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === targetOrderNumber ? { ...o, paymentStatus: 'Refunded' } : o))
      );
    }

    pushToast({
      title: `Refund ${refundId} ${decision}`,
      description: targetOrderNumber ? `Order ${targetOrderNumber} updated.` : undefined,
      variant: decision === 'Approved' ? 'success' : 'warning',
    });
  };

  const reviewReturn = (returnId: string, decision: 'Approved' | 'Rejected' | 'Completed') => {
    const now = new Date().toISOString();
    let cancelledOrder = '';
    setReturns((prev) =>
      prev.map((r) => {
        if (r.id !== returnId) return r;
        if (r.type === 'Cancellation' && (decision === 'Approved' || decision === 'Completed')) {
          cancelledOrder = r.orderNumber;
        }
        return {
          ...r,
          status: decision,
          reviewedBy: actorName,
          updatedAt: now,
        };
      })
    );

    if (cancelledOrder) {
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === cancelledOrder ? { ...o, deliveryStatus: 'Cancelled' } : o))
      );
    }

    pushToast({
      title: `Request ${returnId} marked ${decision}`,
      variant: decision === 'Rejected' ? 'warning' : 'success',
    });
  };

  const createReturnRequest = (input: {
    orderNumber: string;
    type: 'Return' | 'Cancellation';
    reason: string;
    itemCondition: string;
  }) => {
    const order = orders.find((o) => o.orderNumber.toUpperCase() === input.orderNumber.toUpperCase());
    const now = new Date().toISOString();
    const newItem: ReturnRequest = {
      id: `RET-${Math.floor(505 + Math.random() * 400)}`,
      orderNumber: order ? order.orderNumber : input.orderNumber.toUpperCase(),
      customerName: order?.customerName || 'Walk-in Customer',
      customerEmail: order?.customerEmail || 'customer@example.com',
      type: input.type,
      reason: input.reason,
      itemCondition: input.itemCondition,
      eligibility:
        input.type === 'Cancellation' && order && !['Processing', 'Packed'].includes(order.deliveryStatus)
          ? 'Ineligible'
          : 'Eligible',
      status: 'Pending Approval',
      createdAt: now,
      updatedAt: now,
    };
    setReturns((prev) => [newItem, ...prev]);
    pushToast({
      title: `${input.type} request ${newItem.id} created`,
      description: `Linked to ${newItem.orderNumber}`,
      variant: 'success',
    });
  };

  const assignEscalation = (escalationId: string, agentName: string) => {
    const now = new Date().toISOString();
    setEscalations((prev) =>
      prev.map((e) =>
        e.id === escalationId
          ? {
              ...e,
              assignedAgent: agentName,
              status: e.status === 'Open' ? 'In Progress' : e.status,
              updatedAt: now,
            }
          : e
      )
    );
    pushToast({
      title: `Escalation ${escalationId} assigned`,
      description: `Assigned to ${agentName}`,
      variant: 'info',
    });
  };

  const updateEscalationStatus = (
    escalationId: string,
    status: 'Open' | 'In Progress' | 'Resolved' | 'Reopened'
  ) => {
    const now = new Date().toISOString();
    setEscalations((prev) =>
      prev.map((e) => (e.id === escalationId ? { ...e, status, updatedAt: now } : e))
    );
    pushToast({
      title: `Escalation ${escalationId} → ${status}`,
      variant: status === 'Resolved' ? 'success' : 'info',
    });
  };

  const addEscalationNote = (escalationId: string, content: string) => {
    const now = new Date().toISOString();
    setEscalations((prev) =>
      prev.map((e) =>
        e.id === escalationId
          ? {
              ...e,
              updatedAt: now,
              notes: [
                ...e.notes,
                {
                  id: `note-${Date.now()}`,
                  author: actorName,
                  role: user?.role || 'agent',
                  content,
                  createdAt: now,
                },
              ],
            }
          : e
      )
    );
    pushToast({
      title: 'Internal note added',
      variant: 'success',
    });
  };

  const escalateConversation = useCallback(
    (conversationId: string, reason: string, priority: EscalationPriority = 'High') => {
      const conv = conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const now = new Date().toISOString();

      const newEsc: Escalation = {
        id: `ESC-${Math.floor(205 + Math.random() * 700)}`,
        conversationId: conv.id,
        orderNumber: conv.linkedOrderNumber,
        customerName: conv.customerName,
        customerEmail: conv.customerEmail,
        priority,
        reason,
        intent: conv.intent,
        aiConfidence: conv.confidence,
        assignedAgent: settings.escalation.defaultAssignee,
        status: 'Open',
        notes: [],
        createdAt: now,
        updatedAt: now,
      };

      setEscalations((prev) => [newEsc, ...prev]);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                status: 'Escalated',
                lastMessageAt: now,
                messages: [
                  ...c.messages,
                  {
                    id: `sys-${Date.now()}`,
                    sender: 'system',
                    content: `Conversation escalated to human support (${newEsc.id} · ${priority} priority). Assigned to ${newEsc.assignedAgent}.`,
                    timestamp: now,
                  },
                ],
              }
            : c
        )
      );

      pushToast({
        title: `Escalated (${newEsc.id})`,
        description: `Assigned to ${newEsc.assignedAgent}`,
        variant: 'warning',
      });
    },
    [conversations, pushToast, settings.escalation.defaultAssignee]
  );

  const sendChatMessage = async (conversationId: string, content: string) => {
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    const now = new Date().toISOString();

    const customerMsg: ChatMessage = {
      id: `msg-${Date.now()}-c`,
      sender: 'customer',
      content,
      timestamp: now,
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? { ...c, lastMessageAt: now, messages: [...c.messages, customerMsg] }
          : c
      )
    );

    // Simulated AI latency
    await new Promise((resolve) => setTimeout(resolve, 650));

    const evaluation = evaluateCustomerMessage({
      text: content,
      customerName: conv.customerName,
      conversationId: conv.id,
      linkedOrderNumber: conv.linkedOrderNumber,
      orders,
      articles,
      settings,
    });

    if (evaluation.securityViolation) {
      const secEvent: SecurityEvent = {
        ...evaluation.securityViolation,
        id: `SEC-${Math.floor(905 + Math.random() * 90)}`,
        detectedAt: new Date().toISOString(),
      };
      setSecurityEvents((prev) => [secEvent, ...prev]);
      pushToast({
        title: 'Security Guardrail Triggered',
        description: `${secEvent.type} blocked & logged (${secEvent.id}).`,
        variant: 'error',
      });
    }

    if (evaluation.shouldCreateRefund) {
      const { order, reason, eligibility, eligibilityNote } = evaluation.shouldCreateRefund;
      const tNow = new Date().toISOString();
      const newRefund: RefundRequest = {
        id: `REF-${Math.floor(306 + Math.random() * 600)}`,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        amount: order.totalAmount,
        reason,
        eligibility,
        eligibilityNote,
        status: 'Pending Approval',
        requestedBy: 'AI Agent',
        createdAt: tNow,
        updatedAt: tNow,
      };
      setRefunds((prev) => [newRefund, ...prev]);
    }

    if (evaluation.shouldCreateReturn) {
      const { order, type, reason, eligibility } = evaluation.shouldCreateReturn;
      const tNow = new Date().toISOString();
      const newRet: ReturnRequest = {
        id: `RET-${Math.floor(505 + Math.random() * 400)}`,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        type,
        reason,
        itemCondition: type === 'Cancellation' ? 'Pending warehouse check' : 'Reported by customer',
        eligibility,
        status: 'Pending Approval',
        createdAt: tNow,
        updatedAt: tNow,
      };
      setReturns((prev) => [newRet, ...prev]);
    }

    if (evaluation.shouldEscalate) {
      const tNow = new Date().toISOString();
      const newEsc: Escalation = {
        id: `ESC-${Math.floor(205 + Math.random() * 700)}`,
        conversationId: conv.id,
        orderNumber: evaluation.replyMessage.orderCard?.orderNumber || conv.linkedOrderNumber,
        customerName: conv.customerName,
        customerEmail: conv.customerEmail,
        priority: evaluation.shouldEscalate.priority,
        reason: evaluation.shouldEscalate.reason,
        intent: evaluation.detectedIntent,
        aiConfidence: evaluation.confidence,
        assignedAgent: settings.escalation.defaultAssignee,
        status: 'Open',
        notes: [],
        createdAt: tNow,
        updatedAt: tNow,
      };
      setEscalations((prev) => [newEsc, ...prev]);
    }

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        const nextStatus = evaluation.shouldEscalate
          ? 'Escalated'
          : evaluation.detectedIntent === 'ORDER_TRACKING' || evaluation.detectedIntent === 'GENERAL_QUERY'
          ? 'AI Resolved'
          : 'Active';
        return {
          ...c,
          intent: evaluation.detectedIntent,
          confidence: evaluation.confidence,
          status: nextStatus,
          linkedOrderNumber: evaluation.replyMessage.orderCard?.orderNumber || c.linkedOrderNumber,
          lastMessageAt: evaluation.replyMessage.timestamp,
          messages: [...c.messages, evaluation.replyMessage],
        };
      })
    );
  };

  const createNewConversation = (
    customerName: string,
    customerEmail: string,
    orderNumber?: string
  ): Conversation => {
    const now = new Date().toISOString();
    const newConv: Conversation = {
      id: `CONV-${Math.floor(8810 + Math.random() * 900)}`,
      customerName: customerName || 'Guest Customer',
      customerEmail: customerEmail || 'guest@basketlane.ai',
      channel: 'Web Chat',
      intent: 'GENERAL_QUERY',
      confidence: 0.9,
      status: 'Active',
      linkedOrderNumber: orderNumber || undefined,
      lastMessageAt: now,
      createdAt: now,
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'ai',
          content: `Hello ${customerName || 'there'}! I’m Basket Lane AI. I can track your orders, check refund or return eligibility, handle cancellations, and answer store policy questions. How can I help today?`,
          timestamp: now,
          intent: 'GENERAL_QUERY',
          confidence: 0.95,
        },
      ],
    };
    setConversations((prev) => [newConv, ...prev]);
    return newConv;
  };

  const clearConversationMessages = (conversationId: string) => {
    const now = new Date().toISOString();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              status: 'Active',
              lastMessageAt: now,
              messages: [
                {
                  id: `msg-reset-${Date.now()}`,
                  sender: 'ai',
                  content: 'Conversation cleared. How can I assist you next?',
                  timestamp: now,
                  intent: 'GENERAL_QUERY',
                  confidence: 0.95,
                },
              ],
            }
          : c
      )
    );
    pushToast({ title: 'Conversation cleared', variant: 'info' });
  };

  const closeConversation = (conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, status: 'Closed' } : c))
    );
    pushToast({ title: `Conversation ${conversationId} closed`, variant: 'success' });
  };

  const createArticle = (values: ArticleFormValues) => {
    const now = new Date().toISOString();
    const article: KnowledgeArticle = {
      id: `KB-${Math.floor(107 + Math.random() * 800)}`,
      title: values.title,
      category: values.category,
      summary: values.summary,
      content: values.content,
      tags: values.tags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      status: values.status,
      views: 0,
      helpfulRate: 100,
      updatedAt: now,
      author: actorName,
    };
    setArticles((prev) => [article, ...prev]);
    pushToast({ title: `Article "${article.title}" created`, variant: 'success' });
  };

  const updateArticle = (id: string, values: ArticleFormValues) => {
    const now = new Date().toISOString();
    setArticles((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              title: values.title,
              category: values.category,
              summary: values.summary,
              content: values.content,
              tags: values.tags
                .split(',')
                .map((t) => t.trim().toLowerCase())
                .filter(Boolean),
              status: values.status,
              updatedAt: now,
            }
          : a
      )
    );
    pushToast({ title: 'Knowledge base article updated', variant: 'success' });
  };

  const deleteArticle = (id: string) => {
    setArticles((prev) => prev.filter((a) => a.id !== id));
    pushToast({ title: `Article ${id} deleted`, variant: 'warning' });
  };

  const toggleArticleStatus = (id: string) => {
    setArticles((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: a.status === 'Published' ? 'Draft' : 'Published',
              updatedAt: new Date().toISOString(),
            }
          : a
      )
    );
    pushToast({ title: 'Article status updated', variant: 'info' });
  };

  const updateSecurityEventStatus = (id: string, status: 'Blocked' | 'Reviewed' | 'Flagged') => {
    setSecurityEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, status } : ev)));
    pushToast({ title: `Security event ${id} marked ${status}`, variant: 'info' });
  };

  const updateSettings = (next: AppSettings) => {
    setSettings(next);
    pushToast({
      title: 'Settings saved',
      description: 'AI guardrails, refund thresholds, and preferences updated.',
      variant: 'success',
    });
  };

  const addTeamMember = (values: TeamMemberFormValues) => {
    const initials = values.name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const member: User = {
      id: `usr-${Date.now()}`,
      name: values.name,
      email: values.email,
      role: values.role,
      department: values.department,
      avatarInitials: initials || 'TM',
      status: 'active',
      lastActiveAt: new Date().toISOString(),
    };
    setTeamMembers((prev) => [...prev, member]);
    pushToast({ title: `${member.name} added to team`, variant: 'success' });
  };

  const toggleTeamMemberStatus = (id: string) => {
    setTeamMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status: m.status === 'active' ? 'inactive' : 'active' } : m))
    );
    pushToast({ title: 'Team member status updated', variant: 'info' });
  };

  const removeTeamMember = (id: string) => {
    setTeamMembers((prev) => prev.filter((m) => m.id !== id));
    pushToast({ title: 'Team member removed', variant: 'warning' });
  };

  return (
    <AppStoreContext.Provider
      value={{
        orders,
        refunds,
        returns,
        conversations,
        escalations,
        articles,
        securityEvents,
        teamMembers,
        settings,
        toasts,
        isLoadingData,
        simulatedError,
        dismissToast,
        pushToast,
        refreshData,
        clearSimulatedError,
        reviewRefund,
        reviewReturn,
        createReturnRequest,
        assignEscalation,
        updateEscalationStatus,
        addEscalationNote,
        sendChatMessage,
        createNewConversation,
        clearConversationMessages,
        escalateConversation,
        closeConversation,
        createArticle,
        updateArticle,
        deleteArticle,
        toggleArticleStatus,
        updateSecurityEventStatus,
        updateSettings,
        addTeamMember,
        toggleTeamMemberStatus,
        removeTeamMember,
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
