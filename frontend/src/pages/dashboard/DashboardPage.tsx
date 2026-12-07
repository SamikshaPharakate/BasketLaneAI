import React, { useEffect, useState } from 'react';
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
import { Select } from '@/components/ui/select';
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

function formatResponseDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return 'No data';
  }
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const {
    conversations,
    orders,
    refunds,
    escalations,
    analyticsOverview,
    conversationTrends,
    loadOverview,
    loadTrends,
  } = useAppStore();
  const [dateRange, setDateRange] = useState<'all' | '30' | '7'>('all');

  useEffect(() => {
    const daysParam = dateRange === 'all' ? undefined : Number(dateRange);
    void loadOverview(daysParam);
    void loadTrends(daysParam ?? 30);
  }, [dateRange, loadOverview, loadTrends]);

  const live = analyticsOverview != null;
  const totalConversations = live
    ? analyticsOverview.totalConversations
    : conversations.length;

  const localAiResolved = conversations.filter((c) => c.status === 'AI Resolved').length;
  const localResolvedTotal = conversations.filter((c) => c.status === 'AI Resolved' || c.status === 'Closed').length;
  const resolutionRateValue = live
    ? analyticsOverview.aiResolutionRate
    : localResolvedTotal > 0
      ? Math.round((localAiResolved / localResolvedTotal) * 1000) / 10
      : null;
  const resolutionRate = resolutionRateValue !== null ? `${resolutionRateValue}%` : 'N/A';
  const resolutionSubtitle = live
    ? analyticsOverview.totalResolvedConversations > 0
      ? `${analyticsOverview.aiResolvedConversations}/${analyticsOverview.totalResolvedConversations} resolved`
      : 'No resolved threads'
    : localResolvedTotal > 0
      ? `${localAiResolved}/${localResolvedTotal} resolved`
      : 'No resolved threads';

  const pendingRefundCount = live
    ? analyticsOverview.pendingRefunds
    : refunds.filter((r) => r.status === 'Pending Approval').length;
  const openEscalationCount = live
    ? analyticsOverview.openEscalations
    : escalations.filter((e) => e.status === 'Open' || e.status === 'In Progress' || e.status === 'Reopened').length;

  const chartData = live ? conversationTrends : ANALYTICS_TRENDS;
  const avgResponseSeconds = live ? analyticsOverview.avgResponseTimeSeconds : null;
  const avgResponse = live ? formatResponseDuration(avgResponseSeconds) : '1.4s';

  const csatValue = live ? analyticsOverview.customerSatisfaction : null;
  const csatCount = live ? analyticsOverview.satisfactionCount : 0;
  const csat = live
    ? csatValue !== null
      ? `${csatValue.toFixed(1)} / 5`
      : 'No ratings'
    : '4.8 / 5';

  const convTrend =
    live && analyticsOverview.conversationsDeltaPct !== null
      ? `${analyticsOverview.conversationsDeltaPct >= 0 ? '+' : ''}${analyticsOverview.conversationsDeltaPct}%`
      : undefined;
  const resTrend =
    live && analyticsOverview.aiResolutionDeltaPct !== null
      ? `${analyticsOverview.aiResolutionDeltaPct >= 0 ? '+' : ''}${analyticsOverview.aiResolutionDeltaPct}%`
      : undefined;
  const respTrend =
    live && analyticsOverview.avgResponseDeltaSeconds !== null
      ? `${analyticsOverview.avgResponseDeltaSeconds >= 0 ? '+' : ''}${analyticsOverview.avgResponseDeltaSeconds}s`
      : undefined;
  const csatTrend =
    live && analyticsOverview.csatDelta !== null
      ? `${analyticsOverview.csatDelta >= 0 ? '+' : ''}${analyticsOverview.csatDelta}`
      : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Dashboard"
        description="Real-time overview of Basket Lane AI customer support, order fulfillment, and human approvals."
        actions={
          <>
            <Select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as 'all' | '30' | '7')}
              className="w-36"
              aria-label="Dashboard date range"
            >
              <option value="all">All Time</option>
              <option value="30">Last 30 Days</option>
              <option value="7">Last 7 Days</option>
            </Select>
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
          trend={convTrend}
          subtitle={dateRange === 'all' ? 'all time' : `last ${dateRange}d`}
          icon={MessageSquare}
          tone="indigo"
          onClick={() => navigate('/conversations')}
        />
        <StatCard
          title="AI Resolution Rate"
          value={resolutionRate}
          trend={resTrend}
          subtitle={resolutionSubtitle}
          icon={Bot}
          tone="violet"
          onClick={() => navigate('/analytics')}
        />
        <StatCard
          title="Avg Response Time"
          value={avgResponse}
          trend={respTrend}
          subtitle={avgResponse === 'No data' ? 'no replies yet' : 'first human/AI reply'}
          icon={Clock}
          tone="success"
        />
        <StatCard
          title="Customer Satisfaction"
          value={csat}
          trend={csatTrend}
          subtitle={live ? `${csatCount} verified ratings` : 'CSAT score'}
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
