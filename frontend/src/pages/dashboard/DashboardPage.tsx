import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowRight,
  Bot,
  Clock,
  MessageSquare,
  RotateCcw,
  Star,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppStore } from '@/context/AppStoreContext';
import { useAuth } from '@/context/AuthContext';
import { AgentDashboard } from './AgentDashboard';
import { ANALYTICS_TRENDS } from '@/lib/mockData';
import { formatCurrency, formatShortDate } from '@/lib/utils';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'agent') {
    return <AgentDashboard />;
  }
  return <AdminDashboard />;
};

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { conversations, orders, refunds, escalations, analyticsOverview, conversationTrends } = useAppStore();

  const live = analyticsOverview != null;
  const totalConversations = live
    ? analyticsOverview.totalConversations ?? conversations.length
    : conversations.length + 1338; // baseline + live (mock mode)
  const resolutionRate = live
    ? Math.round(analyticsOverview.aiResolutionRate ?? 0)
    : Math.round(((1116 + conversations.filter((c) => c.status === 'AI Resolved').length) / totalConversations) * 100);
  const pendingRefundCount = refunds.filter((r) => r.status === 'Pending Approval').length;
  const openEscalationCount = live
    ? analyticsOverview.openEscalations ?? escalations.filter((e) => e.status === 'Open' || e.status === 'In Progress' || e.status === 'Reopened').length
    : escalations.filter((e) => e.status === 'Open' || e.status === 'In Progress' || e.status === 'Reopened').length;
  const chartData = live && conversationTrends.length > 0 ? conversationTrends : ANALYTICS_TRENDS;
  const avgResponse = live ? `${((analyticsOverview.avgResponseTimeSeconds ?? 0) as number).toFixed(1)}s` : '1.4s';
  const csat = live ? `${((analyticsOverview.customerSatisfaction ?? 0) as number).toFixed(1)} / 5` : '4.8 / 5';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Dashboard"
        description="Real-time overview of Basket Lane AI customer support, order fulfillment, and human approvals."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/analytics')}>
              View Full Analytics
            </Button>
            <Button onClick={() => navigate('/chat')}>
              <MessageSquare className="h-4 w-4" />
              Open AI Support Chat
            </Button>
          </>
        }
      />

      {/* 6 Required KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          title="Total Conversations"
          value={totalConversations.toLocaleString()}
          trend="+14.2%"
          subtitle="vs last 7d"
          icon={MessageSquare}
          tone="indigo"
          onClick={() => navigate('/conversations')}
        />
        <StatCard
          title="AI Resolution Rate"
          value={`${resolutionRate}%`}
          trend="+3.1%"
          subtitle="autonomous"
          icon={Bot}
          tone="violet"
          onClick={() => navigate('/analytics')}
        />
        <StatCard
          title="Avg Response Time"
          value={avgResponse}
          trend="-0.3s"
          subtitle="AI first reply"
          icon={Clock}
          tone="success"
        />
        <StatCard
          title="Customer Satisfaction"
          value={csat}
          trend="+0.2"
          subtitle="CSAT score"
          icon={Star}
          tone="success"
        />
        <StatCard
          title="Pending Refunds"
          value={pendingRefundCount}
          subtitle="Require approval"
          icon={RotateCcw}
          tone="warning"
          onClick={() => navigate('/refunds')}
        />
        <StatCard
          title="Open Escalations"
          value={openEscalationCount}
          subtitle="Agent queue"
          icon={AlertOctagon}
          tone="error"
          onClick={() => navigate('/escalations')}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Conversation Trends</CardTitle>
            <CardDescription>Daily incoming support volume across Web Chat, Email, and App</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="convFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4338CA" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#4338CA" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="conversations"
                  name="Total Conversations"
                  stroke="#4338CA"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#convFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI Resolution vs. Escalations</CardTitle>
            <CardDescription>Autonomous resolution compared against human-escalated tickets</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="aiResolved" name="AI Resolved" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                <Bar dataKey="escalated" name="Escalated" fill="#F59E0B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity Feeds */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Conversations</CardTitle>
              <CardDescription>Latest AI & customer threads</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/conversations')}>
              All <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {conversations.slice(0, 4).map((conv) => (
              <div
                key={conv.id}
                onClick={() => navigate('/chat')}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-border/70 p-3 transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{conv.customerName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {conv.intent.replace('_', ' ')} · {Math.round(conv.confidence * 100)}% conf.
                  </p>
                </div>
                <StatusBadge value={conv.status} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Orders</CardTitle>
              <CardDescription>Live order fulfillment status</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
              All <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {orders.slice(0, 4).map((ord) => (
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

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Refund Requests</CardTitle>
              <CardDescription>Human approval queue</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/refunds')}>
              Review <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {refunds.slice(0, 4).map((refItem) => (
              <div
                key={refItem.id}
                onClick={() => navigate('/refunds')}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-border/70 p-3 transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {refItem.orderNumber} · {formatCurrency(refItem.amount)}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {refItem.customerName} · {refItem.eligibility}
                  </p>
                </div>
                <StatusBadge value={refItem.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
