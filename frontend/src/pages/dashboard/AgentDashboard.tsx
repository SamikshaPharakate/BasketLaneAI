import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowRight,
  Bot,
  Clock,
  Headset,
  MessageSquare,
  RotateCcw,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppStore } from '@/context/AppStoreContext';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatShortDate } from '@/lib/utils';

const OPEN_ESCALATION_STATUSES = ['Open', 'In Progress', 'Reopened'];

export const AgentDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { conversations, refunds, escalations, orders } = useAppStore();

  const myEscalations = escalations.filter(
    (e) => e.assignedAgent === user?.name && OPEN_ESCALATION_STATUSES.includes(e.status)
  );
  const pendingRefunds = refunds.filter((r) => r.status === 'Pending Approval');
  const activeConversations = conversations.filter(
    (c) => c.status === 'Active' || c.status === 'Escalated'
  );
  const today = new Date().toDateString();
  const conversationsToday = conversations.filter(
    (c) => new Date(c.lastMessageAt).toDateString() === today
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name?.split(' ')[0] ?? 'Agent'}`}
        description="Your support workspace — assigned escalations, approval queues, and live conversations."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/escalations')}>
              My Escalation Queue
            </Button>
            <Button onClick={() => navigate('/chat')}>
              <MessageSquare className="h-4 w-4" />
              Open AI Support Chat
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="My Open Escalations"
          value={myEscalations.length}
          subtitle="Assigned to you"
          icon={AlertOctagon}
          tone={myEscalations.length > 0 ? 'warning' : 'success'}
          onClick={() => navigate('/escalations')}
        />
        <StatCard
          title="Pending Refund Requests"
          value={pendingRefunds.length}
          subtitle="Awaiting admin approval"
          icon={RotateCcw}
          tone={pendingRefunds.length > 0 ? 'warning' : 'indigo'}
          onClick={() => navigate('/refunds')}
        />
        <StatCard
          title="Active Conversations"
          value={activeConversations.length}
          subtitle="In AI or agent handling"
          icon={Headset}
          tone="indigo"
          onClick={() => navigate('/conversations')}
        />
        <StatCard
          title="Conversations Today"
          value={conversationsToday}
          subtitle="Last message today"
          icon={Clock}
          tone="violet"
          onClick={() => navigate('/conversations')}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>My Escalation Queue</CardTitle>
              <CardDescription>Cases assigned to you that need attention</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/escalations')}>
              All <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {myEscalations.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No escalations assigned to you right now.
              </p>
            )}
            {myEscalations.slice(0, 5).map((esc) => (
              <div
                key={esc.id}
                onClick={() => navigate('/escalations')}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-border/70 p-3 transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {esc.customerName} · {esc.orderNumber || 'No order'}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {esc.priority} priority · {esc.reason}
                  </p>
                </div>
                <StatusBadge value={esc.status} />
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Pending Refund Requests</CardTitle>
                <CardDescription>Submitted requests awaiting admin approval</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/refunds')}>
                View <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingRefunds.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">Queue is clear.</p>
              )}
              {pendingRefunds.slice(0, 4).map((ref) => (
                <div
                  key={ref.id}
                  onClick={() => navigate('/refunds')}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-border/70 p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {ref.orderNumber} · {formatCurrency(ref.amount)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{ref.customerName}</p>
                  </div>
                  <StatusBadge value={ref.status} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recent Orders</CardTitle>
                <CardDescription>Latest fulfillment activity</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
                All <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {orders.slice(0, 3).map((ord) => (
                <div
                  key={ord.id}
                  onClick={() => navigate('/orders')}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-border/70 p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {ord.orderNumber} · {formatCurrency(ord.totalAmount)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {ord.customerName} · {formatShortDate(ord.createdAt)}
                    </p>
                  </div>
                  <StatusBadge value={ord.deliveryStatus} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="border-indigo-200/60 bg-gradient-to-r from-indigo-50/60 to-violet-50/40 dark:border-indigo-900/40 dark:from-indigo-950/20 dark:to-violet-950/10">
        <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">AI handles the routine work</p>
              <p className="text-xs text-muted-foreground">
                The assistant resolves order tracking, policy questions, and eligible refund requests automatically.
                Jump into chat anytime to test or take over a conversation.
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => navigate('/chat')}>
            <MessageSquare className="h-4 w-4" /> Test AI Chat
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};
