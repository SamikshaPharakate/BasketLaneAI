import { Conversation } from '../models/Conversation.js';
import { Order } from '../models/Order.js';
import { Refund } from '../models/Refund.js';
import { Escalation } from '../models/Escalation.js';
import { SecurityEvent } from '../models/SecurityEvent.js';

interface PeriodMetrics {
  totalConversations: number;
  aiResolvedConversations: number;
  totalResolvedConversations: number;
  aiResolutionRate: number | null;
  avgResponseTimeSeconds: number | null;
  customerSatisfaction: number | null;
  satisfactionCount: number;
}

async function computePeriodMetrics(start?: Date, end?: Date): Promise<PeriodMetrics> {
  const dateFilter: Record<string, unknown> = {};
  if (start || end) {
    const range: Record<string, Date> = {};
    if (start) range.$gte = start;
    if (end) range.$lt = end;
    dateFilter.createdAt = range;
  }

  const [totalConversations, aiResolvedConversations, closedConversations, convDocs, csatAgg] = await Promise.all([
    Conversation.countDocuments(dateFilter),
    Conversation.countDocuments({ ...dateFilter, status: 'AI Resolved' }),
    Conversation.countDocuments({ ...dateFilter, status: 'Closed' }),
    Conversation.find({ ...dateFilter, 'messages.0': { $exists: true } }).select('messages').lean(),
    Conversation.aggregate<{ avg: number; count: number }>([
      { $match: { ...dateFilter, satisfactionScore: { $gte: 1, $lte: 5 } } },
      { $group: { _id: null, avg: { $avg: '$satisfactionScore' }, count: { $sum: 1 } } },
    ]),
  ]);

  // Average time from first customer message to first subsequent AI/agent reply.
  // Never include negative or invalid timestamp differences.
  let totalResponseMs = 0;
  let responseCount = 0;
  for (const conv of convDocs) {
    const validMsgs = conv.messages
      .map((m) => ({ sender: m.sender, ts: new Date(m.createdAt).getTime() }))
      .filter((m) => Number.isFinite(m.ts))
      .sort((a, b) => a.ts - b.ts);

    const firstCustomer = validMsgs.find((m) => m.sender === 'customer');
    if (!firstCustomer) continue;

    const firstReply = validMsgs.find(
      (m) => (m.sender === 'ai' || m.sender === 'agent') && m.ts >= firstCustomer.ts,
    );
    if (!firstReply) continue;

    const diffMs = firstReply.ts - firstCustomer.ts;
    if (diffMs >= 0 && Number.isFinite(diffMs)) {
      totalResponseMs += diffMs;
      responseCount += 1;
    }
  }

  const totalResolvedConversations = aiResolvedConversations + closedConversations;
  const aiResolutionRate =
    totalResolvedConversations > 0
      ? Math.round((aiResolvedConversations / totalResolvedConversations) * 1000) / 10
      : null;

  const avgResponseTimeSeconds =
    responseCount > 0 ? Math.round((totalResponseMs / responseCount / 1000) * 10) / 10 : null;

  const satisfactionCount = csatAgg[0]?.count ?? 0;
  const customerSatisfaction =
    satisfactionCount > 0 ? Math.round((csatAgg[0].avg ?? 0) * 100) / 100 : null;

  return {
    totalConversations,
    aiResolvedConversations,
    totalResolvedConversations,
    aiResolutionRate,
    avgResponseTimeSeconds,
    customerSatisfaction,
    satisfactionCount,
  };
}

export async function getOverview(days?: number) {
  const now = new Date();
  const currentStart = days ? new Date(now.getTime() - days * 86400000) : undefined;
  const priorStart = days ? new Date(now.getTime() - days * 2 * 86400000) : undefined;

  const [current, prior, refundsPending, escalationsOpen] = await Promise.all([
    computePeriodMetrics(currentStart, undefined),
    days && priorStart && currentStart ? computePeriodMetrics(priorStart, currentStart) : Promise.resolve(null),
    Refund.countDocuments({ status: 'Pending Approval' }),
    Escalation.countDocuments({ status: { $in: ['Open', 'In Progress', 'Reopened'] } }),
  ]);

  const conversationsDeltaPct =
    prior && prior.totalConversations > 0
      ? Math.round(((current.totalConversations - prior.totalConversations) / prior.totalConversations) * 1000) / 10
      : null;

  const aiResolutionDeltaPct =
    prior && prior.aiResolutionRate !== null && current.aiResolutionRate !== null
      ? Math.round((current.aiResolutionRate - prior.aiResolutionRate) * 10) / 10
      : null;

  const avgResponseDeltaSeconds =
    prior && prior.avgResponseTimeSeconds !== null && current.avgResponseTimeSeconds !== null
      ? Math.round((current.avgResponseTimeSeconds - prior.avgResponseTimeSeconds) * 10) / 10
      : null;

  const csatDelta =
    prior && prior.customerSatisfaction !== null && current.customerSatisfaction !== null
      ? Math.round((current.customerSatisfaction - prior.customerSatisfaction) * 100) / 100
      : null;

  return {
    days: days ?? null,
    totalConversations: current.totalConversations,
    aiResolvedConversations: current.aiResolvedConversations,
    totalResolvedConversations: current.totalResolvedConversations,
    aiResolutionRate: current.aiResolutionRate,
    avgResponseTimeSeconds: current.avgResponseTimeSeconds,
    customerSatisfaction: current.customerSatisfaction,
    satisfactionCount: current.satisfactionCount,
    pendingRefunds: refundsPending,
    openEscalations: escalationsOpen,
    conversationsDeltaPct,
    aiResolutionDeltaPct,
    avgResponseDeltaSeconds,
    csatDelta,
  };
}

export async function getConversationTrends(days = 30) {
  const safeDays = Math.max(1, Math.min(days, 365));
  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (safeDays - 1)));

  const rows = await Conversation.aggregate<{
    date: string;
    conversations: number;
    aiResolved: number;
    escalated: number;
    csat: number;
  }>([
    { $match: { createdAt: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        conversations: { $sum: 1 },
        aiResolved: { $sum: { $cond: [{ $eq: ['$status', 'AI Resolved'] }, 1, 0] } },
        escalated: { $sum: { $cond: [{ $eq: ['$status', 'Escalated'] }, 1, 0] } },
        csatSum: { $sum: { $ifNull: ['$satisfactionScore', 0] } },
        csatCount: { $sum: { $cond: [{ $and: [{ $gte: ['$satisfactionScore', 1] }, { $lte: ['$satisfactionScore', 5] }] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        date: '$_id',
        _id: 0,
        conversations: 1,
        aiResolved: 1,
        escalated: 1,
        csat: {
          $cond: [
            { $gt: ['$csatCount', 0] },
            { $round: [{ $divide: ['$csatSum', '$csatCount'] }, 2] },
            0,
          ],
        },
      },
    },
  ]);

  const byDate = new Map(rows.map((r) => [r.date, r]));
  const filled: typeof rows = [];
  for (let i = 0; i < safeDays; i++) {
    const d = new Date(since.getTime() + i * 86400000);
    const key = d.toISOString().slice(0, 10);
    filled.push(byDate.get(key) ?? { date: key, conversations: 0, aiResolved: 0, escalated: 0, csat: 0 });
  }
  return filled;
}

export async function getAiPerformance(days?: number) {
  const matchStage = days
    ? [{ $match: { createdAt: { $gte: new Date(Date.now() - days * 86400000) } } }]
    : [];
  const filter = days ? { createdAt: { $gte: new Date(Date.now() - days * 86400000) } } : {};

  const [byIntent, byConfidence, confidenceAgg, total, aiResolved, closed, escalated, blocked] = await Promise.all([
    Conversation.aggregate([
      ...matchStage,
      { $group: { _id: '$intent', count: { $sum: 1 }, avgConfidence: { $avg: '$confidence' } } },
      { $sort: { count: -1 } },
    ]),
    Conversation.aggregate([
      ...matchStage,
      { $bucket: { groupBy: '$confidence', boundaries: [0, 0.4, 0.65, 0.85, 1.01], default: 'unknown', output: { count: { $sum: 1 } } } },
    ]),
    Conversation.aggregate<{ avg: number }>([
      ...matchStage,
      { $match: { confidence: { $gte: 0, $lte: 1 } } },
      { $group: { _id: null, avg: { $avg: '$confidence' } } },
    ]),
    Conversation.countDocuments(filter),
    Conversation.countDocuments({ ...filter, status: 'AI Resolved' }),
    Conversation.countDocuments({ ...filter, status: 'Closed' }),
    Conversation.countDocuments({ ...filter, status: 'Escalated' }),
    SecurityEvent.countDocuments({
      blockedAction: { $exists: true },
      ...(days ? { detectedAt: { $gte: new Date(Date.now() - days * 86400000) } } : {}),
    }),
  ]);

  const resolvedTotal = aiResolved + closed;
  return {
    totalConversations: total,
    aiResolvedConversations: aiResolved,
    resolvedConversations: resolvedTotal,
    resolutionRate: resolvedTotal > 0 ? Math.round((aiResolved / resolvedTotal) * 1000) / 10 : null,
    escalationRate: total > 0 ? Math.round((escalated / total) * 1000) / 10 : null,
    meanConfidence: confidenceAgg[0]?.avg !== undefined ? Math.round(confidenceAgg[0].avg * 1000) / 10 : null,
    blockedSecurityActions: blocked,
    byIntent,
    confidenceDistribution: byConfidence,
  };
}

export async function getRefundAnalytics() {
  const [byStatus, byReason, totals] = await Promise.all([
    Refund.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$amount' } } }]),
    Refund.aggregate([{ $group: { _id: '$reason', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 10 }]),
    Refund.aggregate([{ $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$amount' } } }]),
  ]);
  return { byStatus, topReasons: byReason, total: totals[0] ?? { count: 0, amount: 0 } };
}

export async function getEscalationAnalytics(days?: number) {
  const matchStage = days
    ? [{ $match: { createdAt: { $gte: new Date(Date.now() - days * 86400000) } } }]
    : [];
  const [byPriority, byStatus, byAssignee, avgResolution] = await Promise.all([
    Escalation.aggregate([...matchStage, { $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Escalation.aggregate([...matchStage, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Escalation.aggregate([
      ...matchStage,
      { $match: { assignedAgentName: { $exists: true, $ne: null } } },
      { $group: { _id: '$assignedAgentName', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Escalation.aggregate([
      ...matchStage,
      { $match: { resolvedAt: { $exists: true }, createdAt: { $exists: true } } },
      { $project: { hours: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] } } },
      { $group: { _id: null, avgHours: { $avg: '$hours' } } },
    ]),
  ]);
  return {
    byPriority,
    byStatus,
    byAssignee,
    avgResolutionHours: Math.round((avgResolution[0]?.avgHours ?? 0) * 10) / 10,
  };
}

export async function getOrderAnalytics() {
  const [byStatus, revenue] = await Promise.all([
    Order.aggregate([{ $group: { _id: '$deliveryStatus', count: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } }]),
    Order.aggregate([{ $group: { _id: null, totalRevenue: { $sum: '$totalAmount' }, count: { $sum: 1 } } }]),
  ]);
  return { byStatus, totals: revenue[0] ?? { totalRevenue: 0, count: 0 } };
}
