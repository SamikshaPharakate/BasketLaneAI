import { Conversation } from '../models/Conversation.js';
import { Order } from '../models/Order.js';
import { Refund } from '../models/Refund.js';
import { Escalation } from '../models/Escalation.js';
import { SecurityEvent } from '../models/SecurityEvent.js';

export async function getOverview() {
  const [conversations, aiResolved, refundsPending, escalationsOpen, convDocs, csatAgg] = await Promise.all([
    Conversation.countDocuments(),
    Conversation.countDocuments({ status: 'AI Resolved' }),
    Refund.countDocuments({ status: 'Pending Approval' }),
    Escalation.countDocuments({ status: { $in: ['Open', 'In Progress', 'Reopened'] } }),
    Conversation.find({ 'messages.0': { $exists: true } }).select('messages').lean(),
    Conversation.aggregate<{ avg: number }>([
      { $match: { satisfactionScore: { $exists: true } } },
      { $group: { _id: null, avg: { $avg: '$satisfactionScore' } } },
    ]),
  ]);

  // Average time from first customer message to first AI/agent reply
  let totalResponseMs = 0;
  let responseCount = 0;
  for (const conv of convDocs) {
    const msgs = [...conv.messages].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    const firstCustomer = msgs.find((m) => m.sender === 'customer');
    const firstReply = msgs.find((m) => m.sender === 'ai' || m.sender === 'agent');
    if (firstCustomer && firstReply) {
      totalResponseMs += new Date(firstReply.createdAt).getTime() - new Date(firstCustomer.createdAt).getTime();
      responseCount += 1;
    }
  }

  const total = conversations || 1;
  return {
    totalConversations: conversations,
    aiResolutionRate: Math.round((aiResolved / total) * 1000) / 10,
    avgResponseTimeSeconds: responseCount ? Math.round(totalResponseMs / responseCount / 1000) : 0,
    customerSatisfaction: Math.round((csatAgg[0]?.avg ?? 0) * 10) / 10,
    pendingRefunds: refundsPending,
    openEscalations: escalationsOpen,
  };
}

export async function getConversationTrends(days = 30) {
  const since = new Date(Date.now() - days * 86400000);
  return Conversation.aggregate([
    { $match: { createdAt: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        conversations: { $sum: 1 },
        aiResolved: { $sum: { $cond: [{ $eq: ['$status', 'AI Resolved'] }, 1, 0] } },
        escalated: { $sum: { $cond: [{ $eq: ['$status', 'Escalated'] }, 1, 0] } },
        csatSum: { $sum: { $ifNull: ['$satisfactionScore', 0] } },
        csatCount: { $sum: { $cond: [{ $ifNull: ['$satisfactionScore', false] }, 1, 0] } },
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
        csat: { $cond: [{ $gt: ['$csatCount', 0] }, { $divide: ['$csatSum', '$csatCount'] }, 0] },
      },
    },
  ]);
}

export async function getAiPerformance() {
  const [byIntent, byConfidence] = await Promise.all([
    Conversation.aggregate([
      { $group: { _id: '$intent', count: { $sum: 1 }, avgConfidence: { $avg: '$confidence' } } },
      { $sort: { count: -1 } },
    ]),
    Conversation.aggregate([
      { $bucket: { groupBy: '$confidence', boundaries: [0, 0.4, 0.65, 0.85, 1.01], default: 'unknown', output: { count: { $sum: 1 } } } },
    ]),
  ]);
  const total = await Conversation.countDocuments();
  const resolved = await Conversation.countDocuments({ status: 'AI Resolved' });
  const escalated = await Conversation.countDocuments({ status: 'Escalated' });
  const blocked = await SecurityEvent.countDocuments({ 'blockedAction': { $exists: true } });
  return {
    totalConversations: total,
    resolutionRate: total ? Math.round((resolved / total) * 1000) / 10 : 0,
    escalationRate: total ? Math.round((escalated / total) * 1000) / 10 : 0,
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

export async function getEscalationAnalytics() {
  const [byPriority, byStatus, byAssignee, avgResolution] = await Promise.all([
    Escalation.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Escalation.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Escalation.aggregate([
      { $match: { assignedAgentName: { $exists: true, $ne: null } } },
      { $group: { _id: '$assignedAgentName', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Escalation.aggregate([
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
