import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Bot, Download, Sparkles, Star, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { useAppStore } from '@/context/AppStoreContext';
import { USE_MOCK_API } from '@/services/api';
import { backendApi } from '@/services/backendApi';
import { ANALYTICS_TRENDS } from '@/lib/mockData';
import { downloadCsv } from '@/lib/utils';

const INTENT_COLORS = ['#4338CA', '#7C3AED', '#16A34A', '#F59E0B', '#DC2626', '#0EA5E9'];

const MOCK_30D_TRENDS = [
  ...Array.from({ length: 23 }, (_, idx) => {
    const dayNum = 8 + idx;
    const label = dayNum <= 30 ? `Nov ${String(dayNum).padStart(2, '0')}` : `Dec ${String(dayNum - 30).padStart(2, '0')}`;
    const conversations = 96 + ((idx * 17) % 68) + Math.floor(idx * 1.4);
    const aiResolved = Math.round(conversations * (0.76 + (idx % 4) * 0.02));
    const escalated = Math.max(8, Math.round(conversations * 0.11) - (idx % 3));
    const csat = Number((4.3 + (idx % 5) * 0.1).toFixed(2));
    return { date: label, conversations, aiResolved, escalated, csat };
  }),
  ...ANALYTICS_TRENDS,
];

export const AnalyticsPage: React.FC = () => {
  const { conversations, escalations, pushToast, conversationTrends, loadTrends } = useAppStore();
  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const live = !USE_MOCK_API;
  const daysCount = range === '7d' ? 7 : 30;
  const [liveOverview, setLiveOverview] = useState<Awaited<ReturnType<typeof backendApi.analytics.overview>> | null>(null);
  const [liveAiPerf, setLiveAiPerf] = useState<Awaited<ReturnType<typeof backendApi.analytics.aiPerformance>> | null>(null);
  const [liveEscStats, setLiveEscStats] = useState<Awaited<ReturnType<typeof backendApi.analytics.escalations>> | null>(null);

  const chartData = useMemo(() => {
    if (live) {
      return conversationTrends;
    }
    return range === '7d' ? ANALYTICS_TRENDS : MOCK_30D_TRENDS;
  }, [live, conversationTrends, range]);

  // Refetch trend + breakdown metrics whenever the range changes
  useEffect(() => {
    void loadTrends(daysCount);
    if (!live) return;
    void Promise.all([
      backendApi.analytics.overview(daysCount).then(setLiveOverview).catch(() => null),
      backendApi.analytics.aiPerformance(daysCount).then(setLiveAiPerf).catch(() => null),
      backendApi.analytics.escalations(daysCount).then(setLiveEscStats).catch(() => null),
    ]);
  }, [daysCount, loadTrends, live]);

  const kpis = useMemo(() => {
    if (live) {
      const resolution =
        liveOverview?.aiResolutionRate !== null && liveOverview?.aiResolutionRate !== undefined
          ? `${liveOverview.aiResolutionRate}%`
          : liveAiPerf?.resolutionRate !== null && liveAiPerf?.resolutionRate !== undefined
            ? `${liveAiPerf.resolutionRate}%`
            : 'N/A';
      const confidence =
        liveAiPerf?.meanConfidence !== null && liveAiPerf?.meanConfidence !== undefined
          ? `${liveAiPerf.meanConfidence}%`
          : 'N/A';
      const csat =
        liveOverview?.customerSatisfaction !== null && liveOverview?.customerSatisfaction !== undefined
          ? `${liveOverview.customerSatisfaction.toFixed(2)} / 5`
          : 'No ratings';
      const escalation =
        liveAiPerf?.escalationRate !== null && liveAiPerf?.escalationRate !== undefined
          ? `${liveAiPerf.escalationRate}%`
          : '0.0%';
      return {
        resolutionRate: resolution,
        meanConfidence: confidence,
        csatScore: csat,
        escalationRate: escalation,
      };
    }

    const totalConv = chartData.reduce((s, d) => s + d.conversations, 0);
    const totalAi = chartData.reduce((s, d) => s + d.aiResolved, 0);
    const totalEsc = chartData.reduce((s, d) => s + d.escalated, 0);
    const csatDays = chartData.filter((d) => d.csat > 0);
    const avgCsat = csatDays.length ? csatDays.reduce((s, d) => s + d.csat, 0) / csatDays.length : 0;
    const resolutionPct = totalConv ? ((totalAi / totalConv) * 100).toFixed(1) : '0.0';
    const escalationPct = totalConv ? ((totalEsc / totalConv) * 100).toFixed(1) : '0.0';
    return {
      resolutionRate: `${resolutionPct}%`,
      meanConfidence: range === '7d' ? '88.6%' : '86.4%',
      csatScore: `${avgCsat.toFixed(2)} / 5`,
      escalationRate: `${escalationPct}%`,
    };
  }, [live, liveOverview, liveAiPerf, chartData, range]);

  const intentData = useMemo(() => {
    if (live) {
      if (liveAiPerf?.byIntent?.length) {
        return liveAiPerf.byIntent.map((item) => ({
          intent: (item._id || 'GENERAL_QUERY').replace(/_/g, ' '),
          count: item.count,
        }));
      }
      const counts: Record<string, number> = {};
      conversations.forEach((c) => {
        counts[c.intent] = (counts[c.intent] || 0) + 1;
      });
      return Object.entries(counts).map(([intent, count]) => ({
        intent: intent.replace(/_/g, ' '),
        count,
      }));
    }

    const scale = range === '7d' ? 1 : 4;
    const counts: Record<string, number> = {
      ORDER_TRACKING: 412 * scale,
      REFUND_REQUEST: 268 * scale,
      ORDER_CANCELLATION: 154 * scale,
      RETURN_REQUEST: 189 * scale,
      PAYMENT_ISSUE: 94 * scale,
      GENERAL_QUERY: 226 * scale,
    };
    conversations.forEach((c) => {
      counts[c.intent] = (counts[c.intent] || 0) + 1;
    });
    return Object.entries(counts).map(([intent, count]) => ({
      intent: intent.replace('_', ' '),
      count,
    }));
  }, [live, liveAiPerf, conversations, range]);

  const escalationBreakdown = useMemo(() => {
    if (live) {
      if (liveEscStats?.byStatus?.length) {
        return liveEscStats.byStatus.map((s) => ({ name: s._id || 'Unknown', value: s.count }));
      }
      const resolved = escalations.filter((e) => e.status === 'Resolved').length;
      const open = escalations.filter((e) => e.status === 'Open' || e.status === 'Reopened').length;
      const inProgress = escalations.filter((e) => e.status === 'In Progress').length;
      return [
        { name: 'Resolved', value: resolved },
        { name: 'In Progress', value: inProgress },
        { name: 'Open', value: open },
      ];
    }

    const base = range === '7d' ? { resolved: 84, open: 12, inProgress: 18 } : { resolved: 342, open: 38, inProgress: 64 };
    const resolved = escalations.filter((e) => e.status === 'Resolved').length + base.resolved;
    const open = escalations.filter((e) => e.status === 'Open' || e.status === 'Reopened').length + base.open;
    const inProgress = escalations.filter((e) => e.status === 'In Progress').length + base.inProgress;
    return [
      { name: 'Resolved', value: resolved },
      { name: 'In Progress', value: inProgress },
      { name: 'Open', value: open },
    ];
  }, [live, liveEscStats, escalations, range]);

  const handleExportCsv = () => {
    const headers = ['Date', 'Total Conversations', 'AI Resolved', 'Escalated', 'Resolution Rate (%)', 'CSAT'];
    const rows = chartData.map((row) => [
      row.date,
      row.conversations,
      row.aiResolved,
      row.escalated,
      Math.round((row.aiResolved / (row.conversations || 1)) * 100),
      row.csat,
    ]);
    downloadCsv(`basket-lane-ai-analytics-${range}.csv`, headers, rows);
    pushToast({
      title: 'Analytics CSV exported',
      description: `Downloaded basket-lane-ai-analytics-${range}.csv`,
      variant: 'success',
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Performance & Analytics"
        description="Monitor intent accuracy, autonomous resolution trends, CSAT, and escalation velocity."
        actions={
          <>
            <Select
              value={range}
              onChange={(e) => setRange(e.target.value as '7d' | '30d')}
              className="w-36"
              aria-label="Select date range"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </Select>
            <Button onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Autonomous Resolution" value={kpis.resolutionRate} trend={live ? undefined : (range === '7d' ? '+4.2%' : '+2.9%')} subtitle={`last ${daysCount} days`} icon={Bot} tone="indigo" />
        <StatCard title="Mean AI Confidence" value={kpis.meanConfidence} trend={live ? undefined : (range === '7d' ? '+1.8%' : '+1.1%')} subtitle={live ? `${liveAiPerf?.totalConversations ?? 0} conversations` : 'across 8 intents'} icon={Sparkles} tone="violet" />
        <StatCard title="CSAT Score" value={kpis.csatScore} trend={live ? undefined : (range === '7d' ? '+0.15' : '+0.11')} subtitle={live ? `${liveOverview?.satisfactionCount ?? 0} verified ratings` : 'verified surveys'} icon={Star} tone="success" />
        <StatCard title="Escalation Rate" value={kpis.escalationRate} trend={live ? undefined : (range === '7d' ? '-2.1%' : '-1.4%')} subtitle="lower is better" icon={TrendingUp} tone="warning" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>AI Resolution & Escalation Trend</CardTitle>
            <CardDescription>Daily autonomous containment vs. human handoff volume</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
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
                <Line type="monotone" dataKey="aiResolved" name="AI Resolved" stroke="#4338CA" strokeWidth={2.5} />
                <Line type="monotone" dataKey="escalated" name="Escalated" stroke="#F59E0B" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Customer Satisfaction (CSAT) Trend</CardTitle>
            <CardDescription>Post-resolution customer ratings out of 5.0</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis domain={[4.0, 5.0]} tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Line type="monotone" dataKey="csat" name="CSAT Score" stroke="#16A34A" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Intent Distribution</CardTitle>
            <CardDescription>Classified support topics handled by the modular AI pipeline</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={intentData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis dataKey="intent" type="category" width={130} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Queries" fill="#7C3AED" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Escalation Resolution Statistics</CardTitle>
            <CardDescription>Current status breakdown of escalated human tickets</CardDescription>
          </CardHeader>
          <CardContent className="flex h-72 flex-col items-center justify-center sm:flex-row">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={escalationBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={4}
                >
                  {escalationBreakdown.map((entry, idx) => (
                    <Cell key={entry.name} fill={INTENT_COLORS[idx % INTENT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 pr-4 text-xs">
              {escalationBreakdown.map((item, idx) => (
                <div key={item.name} className="flex items-center gap-2 whitespace-nowrap">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: INTENT_COLORS[idx % INTENT_COLORS.length] }}
                  />
                  <span className="text-muted-foreground">{item.name}:</span>
                  <span className="font-semibold text-foreground">{item.value}</span>
                </div>
              ))}
              <div className="pt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                <BarChart3 className="h-3.5 w-3.5 text-primary" />
                <span>Live escalation sync</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
