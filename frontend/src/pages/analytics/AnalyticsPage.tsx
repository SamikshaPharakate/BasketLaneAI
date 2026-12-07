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
import { ANALYTICS_TRENDS } from '@/lib/mockData';
import { downloadCsv } from '@/lib/utils';

const INTENT_COLORS = ['#4338CA', '#7C3AED', '#16A34A', '#F59E0B', '#DC2626', '#0EA5E9'];

export const AnalyticsPage: React.FC = () => {
  const { conversations, escalations, pushToast, conversationTrends, loadTrends } = useAppStore();
  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const chartData = conversationTrends.length > 0 ? conversationTrends : ANALYTICS_TRENDS;

  // Refetch trend data whenever the range changes so charts/CSV reflect the selection
  useEffect(() => {
    void loadTrends(range === '7d' ? 7 : 30);
  }, [range, loadTrends]);

  const intentData = useMemo(() => {
    const counts: Record<string, number> = {
      ORDER_TRACKING: 412,
      REFUND_REQUEST: 268,
      ORDER_CANCELLATION: 154,
      RETURN_REQUEST: 189,
      PAYMENT_ISSUE: 94,
      GENERAL_QUERY: 226,
    };
    conversations.forEach((c) => {
      counts[c.intent] = (counts[c.intent] || 0) + 1;
    });
    return Object.entries(counts).map(([intent, count]) => ({
      intent: intent.replace('_', ' '),
      count,
    }));
  }, [conversations]);

  const escalationBreakdown = useMemo(() => {
    const resolved = escalations.filter((e) => e.status === 'Resolved').length + 84;
    const open = escalations.filter((e) => e.status === 'Open' || e.status === 'Reopened').length + 12;
    const inProgress = escalations.filter((e) => e.status === 'In Progress').length + 18;
    return [
      { name: 'Resolved', value: resolved },
      { name: 'In Progress', value: inProgress },
      { name: 'Open', value: open },
    ];
  }, [escalations]);

  const handleExportCsv = () => {
    const headers = ['Date', 'Total Conversations', 'AI Resolved', 'Escalated', 'Resolution Rate (%)', 'CSAT'];
    const rows = chartData.map((row) => [
      row.date,
      row.conversations,
      row.aiResolved,
      row.escalated,
      Math.round((row.aiResolved / row.conversations) * 100),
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
        <StatCard title="Autonomous Resolution" value="83.4%" trend="+4.2%" subtitle="vs prior period" icon={Bot} tone="indigo" />
        <StatCard title="Mean AI Confidence" value="88.6%" trend="+1.8%" subtitle="across 8 intents" icon={Sparkles} tone="violet" />
        <StatCard title="CSAT Score" value="4.82 / 5" trend="+0.15" subtitle="verified surveys" icon={Star} tone="success" />
        <StatCard title="Escalation Rate" value="9.4%" trend="-2.1%" subtitle="lower is better" icon={TrendingUp} tone="warning" />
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
