import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../../src/app.js';
import { registerHooks, adminToken, agentToken, adminUserId, agentUserId } from '../helpers.js';
import { User } from '../../src/models/User.js';
import { Order } from '../../src/models/Order.js';
import { Refund } from '../../src/models/Refund.js';
import { Escalation } from '../../src/models/Escalation.js';
import { Conversation } from '../../src/models/Conversation.js';
import { ReturnRequest } from '../../src/models/ReturnRequest.js';
import { SecurityEvent } from '../../src/models/SecurityEvent.js';
import { AuditLog } from '../../src/models/AuditLog.js';
import { KnowledgeArticle } from '../../src/models/KnowledgeArticle.js';
import { signToken } from '../../src/middleware/auth.js';
import { ensureToolActions } from '../../src/services/security/toolActions.js';
import { executeTool } from '../../src/services/security/toolPermissions.js';

registerHooks();

const app = createApp();
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

let agent2Token = '';
let agent2Id = '';
let customerToken = '';
let customerEmail = 'cust.rbac@test.dev';
let otherCustomerEmail = 'other.rbac@test.dev';

beforeEach(async () => {
  ensureToolActions();
  const hash = await bcrypt.hash('Agent@123', 10);
  const agent2 = await User.create({
    name: 'Agent Two',
    email: 'agent2@test.dev',
    passwordHash: hash,
    role: 'agent',
  });
  agent2Id = String(agent2._id);
  agent2Token = signToken({ id: agent2Id, email: agent2.email, role: 'agent', name: agent2.name });

  const cust = await User.create({
    name: 'Customer One',
    email: customerEmail,
    passwordHash: hash,
    role: 'customer',
  });
  customerToken = signToken({ id: String(cust._id), email: cust.email, role: 'customer', name: cust.name });
});

describe('RBAC: Admin-only endpoints reject Support Agents with 403', () => {
  it('blocks Support Agent from analytics, security, audit-logs, settings, and user management', async () => {
    const sec = await SecurityEvent.create({
      type: 'Prompt Injection',
      severity: 'High',
      promptSnippet: 'test',
      blockedAction: 'test',
    });
    const kb = await KnowledgeArticle.create({
      title: 'KB',
      category: 'Shipping & Delivery',
      content: 'Content for KB article.',
      status: 'Published',
    });

    const checks = [
      request(app).get('/api/analytics/overview').set(auth(agentToken)),
      request(app).get('/api/analytics/conversations').set(auth(agentToken)),
      request(app).get('/api/analytics/ai-performance').set(auth(agentToken)),
      request(app).get('/api/analytics/refunds').set(auth(agentToken)),
      request(app).get('/api/analytics/escalations').set(auth(agentToken)),
      request(app).get('/api/analytics/orders').set(auth(agentToken)),
      request(app).get('/api/security').set(auth(agentToken)),
      request(app).get('/api/security/stats').set(auth(agentToken)),
      request(app).patch(`/api/security/${sec._id}/status`).set(auth(agentToken)).send({ status: 'Reviewed' }),
      request(app).get('/api/audit-logs').set(auth(agentToken)),
      request(app).get('/api/settings').set(auth(agentToken)),
      request(app).patch('/api/settings').set(auth(agentToken)).send({ ai: { confidenceThreshold: 0.7 } }),
      request(app).get('/api/users').set(auth(agentToken)),
      request(app).post('/api/users').set(auth(agentToken)).send({ name: 'X', email: 'x@test.dev', role: 'admin' }),
      request(app).patch(`/api/users/${agentUserId}`).set(auth(agentToken)).send({ role: 'admin' }),
      request(app).delete(`/api/users/${agent2Id}`).set(auth(agentToken)),
      request(app).delete(`/api/knowledge/${kb._id}`).set(auth(agentToken)),
      request(app).post('/api/orders').set(auth(agentToken)).send({
        customerName: 'A',
        customerEmail: 'a@test.dev',
        customerPhone: '1',
        shippingAddress: 'addr',
        items: [{ sku: 'S1', name: 'Item', quantity: 1, unitPrice: 10, category: 'Cat' }],
      }),
    ];

    const results = await Promise.all(checks);
    for (const res of results) {
      expect(res.status).toBe(403);
    }
  });

  it('allows Admin to access audit-logs and create users', async () => {
    const createUser = await request(app)
      .post('/api/users')
      .set(auth(adminToken))
      .send({ name: 'New Admin', email: 'newadmin@test.dev', role: 'admin', department: 'Ops' });
    expect(createUser.status).toBe(201);
    expect(createUser.body.data.role).toBe('admin');

    await new Promise((r) => setTimeout(r, 150));
    const logs = await request(app).get('/api/audit-logs').set(auth(adminToken));
    expect(logs.status).toBe(200);
    expect(logs.body.data.some((l: { action: string }) => l.action === 'user.create')).toBe(true);
  });
});

describe('RBAC: Refund approval workflow and self-approval protection', () => {
  it('Support Agent can create a refund request, but CANNOT approve, reject, or process it', async () => {
    const order = await Order.create({
      orderNumber: 'ORD-RBAC-1',
      customerName: 'Buyer',
      customerEmail: customerEmail,
      customerPhone: '123',
      shippingAddress: '123 St',
      items: [{ sku: 'S1', name: 'Item', quantity: 1, unitPrice: 40, category: 'C' }],
      totalAmount: 40,
      paymentStatus: 'Paid',
    });

    const created = await request(app)
      .post('/api/refunds')
      .set(auth(agentToken))
      .send({ orderNumber: order.orderNumber, amount: 40, reason: 'Damaged item' });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('Pending Approval');
    expect(created.body.data.requestedBy).toBe('Support Agent');
    const refundId = created.body.data._id;

    // Agent cannot approve or reject or process
    const approveAttempt = await request(app)
      .patch(`/api/refunds/${refundId}/approve`)
      .set(auth(agentToken))
      .send({ note: 'self approve' });
    expect(approveAttempt.status).toBe(403);

    const rejectAttempt = await request(app)
      .patch(`/api/refunds/${refundId}/reject`)
      .set(auth(agentToken))
      .send({ note: 'self reject' });
    expect(rejectAttempt.status).toBe(403);

    const processAttempt = await request(app)
      .patch(`/api/refunds/${refundId}/process`)
      .set(auth(agentToken));
    expect(processAttempt.status).toBe(403);

    // Tool layer also blocks agent from refund.approve
    await expect(
      executeTool('refund.approve', { refundId }, { id: agentUserId, role: 'agent', name: 'Agent' }),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Admin cannot process before approval
    const processBeforeApproval = await request(app)
      .patch(`/api/refunds/${refundId}/process`)
      .set(auth(adminToken));
    expect(processBeforeApproval.status).toBe(409);

    // Admin approves, then processes
    const approved = await request(app)
      .patch(`/api/refunds/${refundId}/approve`)
      .set(auth(adminToken))
      .send({ note: 'Verified' });
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('Approved');

    const processed = await request(app)
      .patch(`/api/refunds/${refundId}/process`)
      .set(auth(adminToken));
    expect(processed.status).toBe(200);
    expect(processed.body.data.status).toBe('Processed');
  });

  it('prevents an Admin from approving a refund request they created themselves', async () => {
    const order = await Order.create({
      orderNumber: 'ORD-RBAC-2',
      customerName: 'Buyer',
      customerEmail: customerEmail,
      customerPhone: '123',
      shippingAddress: '123 St',
      items: [{ sku: 'S1', name: 'Item', quantity: 1, unitPrice: 25, category: 'C' }],
      totalAmount: 25,
      paymentStatus: 'Paid',
    });

    const created = await request(app)
      .post('/api/refunds')
      .set(auth(adminToken))
      .send({ orderNumber: order.orderNumber, amount: 25, reason: 'Admin filed request' });
    expect(created.status).toBe(201);
    const refundId = created.body.data._id;

    const selfApprove = await request(app)
      .patch(`/api/refunds/${refundId}/approve`)
      .set(auth(adminToken))
      .send({});
    expect(selfApprove.status).toBe(403);

    await expect(
      executeTool('refund.approve', { refundId }, { id: adminUserId, role: 'admin', name: 'Admin' }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe('RBAC: Identity, role parameter tampering, and JWT enforcement', () => {
  it('ignores role tampering on login and rejects admin self-registration', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Hacker', email: 'hacker@test.dev', password: 'Password123', role: 'admin' });
    expect(reg.status).toBe(403);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'agent@test.dev', password: 'Agent@123', role: 'admin' });
    expect(login.status).toBe(200);
    expect(login.body.data.user.role).toBe('agent');
  });

  it('authorizes using database user role even if JWT payload claims admin', async () => {
    const forgedRoleToken = signToken({
      id: agentUserId,
      email: 'agent@test.dev',
      role: 'admin',
      name: 'Test Agent',
    });
    const res = await request(app).get('/api/settings').set(auth(forgedRoleToken));
    expect(res.status).toBe(403);
  });
});

describe('RBAC: Ticket, conversation, return, and customer data scoping', () => {
  it('Support Agent cannot view or mutate escalations assigned to another agent', async () => {
    const esc = await Escalation.create({
      customerName: 'VIP',
      customerEmail: customerEmail,
      priority: 'High',
      reason: 'Assigned to Agent 2',
      intent: 'PAYMENT_ISSUE',
      status: 'In Progress',
      assignedAgentId: agent2Id,
      assignedAgentName: 'Agent Two',
    });

    // List for agentToken excludes agent2's ticket
    const listRes = await request(app).get('/api/escalations').set(auth(agentToken));
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.some((e: { _id: string }) => e._id === String(esc._id))).toBe(false);

    // Direct access, resolve, note, reassign by another agent -> 403
    expect((await request(app).get(`/api/escalations/${esc._id}`).set(auth(agentToken))).status).toBe(403);
    expect((await request(app).patch(`/api/escalations/${esc._id}/resolve`).set(auth(agentToken)).send({})).status).toBe(403);
    expect((await request(app).post(`/api/escalations/${esc._id}/notes`).set(auth(agentToken)).send({ content: 'hi' })).status).toBe(403);
    expect((await request(app).patch(`/api/escalations/${esc._id}/assign`).set(auth(agentToken)).send({ agentId: agentUserId })).status).toBe(403);

    // Assigned agent (agent2) and Admin CAN access it
    expect((await request(app).get(`/api/escalations/${esc._id}`).set(auth(agent2Token))).status).toBe(200);
    expect((await request(app).get(`/api/escalations/${esc._id}`).set(auth(adminToken))).status).toBe(200);
  });

  it('Support Agent cannot access conversations assigned to another agent', async () => {
    const conv = await Conversation.create({
      customerName: 'C1',
      customerEmail: customerEmail,
      channel: 'Web Chat',
      assignedAgentId: agent2Id,
      messages: [],
    });

    expect((await request(app).get(`/api/conversations/${conv._id}`).set(auth(agentToken))).status).toBe(403);
    expect((await request(app).get(`/api/conversations/${conv._id}`).set(auth(agent2Token))).status).toBe(200);
    expect((await request(app).get(`/api/conversations/${conv._id}`).set(auth(adminToken))).status).toBe(200);
  });

  it('Customer is isolated from escalations, other customers returns, and /users/agents', async () => {
    await Order.create({
      orderNumber: 'ORD-OTHER-RET',
      customerName: 'Other',
      customerEmail: otherCustomerEmail,
      customerPhone: '1',
      shippingAddress: 'addr',
      items: [{ sku: 'S', name: 'I', quantity: 1, unitPrice: 15, category: 'C' }],
      totalAmount: 15,
    });
    const otherRet = await ReturnRequest.create({
      orderId: new (await import('mongoose')).default.Types.ObjectId(),
      orderNumber: 'ORD-OTHER-RET',
      customerName: 'Other',
      customerEmail: otherCustomerEmail,
      type: 'Return',
      reason: 'Wrong size',
      itemCondition: 'Unopened',
      eligibility: 'Eligible',
      status: 'Pending Approval',
    });

    expect((await request(app).get('/api/users/agents').set(auth(customerToken))).status).toBe(403);
    expect((await request(app).get('/api/escalations').set(auth(customerToken))).status).toBe(403);
    expect((await request(app).get(`/api/returns/${otherRet._id}`).set(auth(customerToken))).status).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/returns')
          .set(auth(customerToken))
          .send({ orderNumber: 'ORD-OTHER-RET', type: 'Return', reason: 'Stealing return', itemCondition: 'New' })
      ).status,
    ).toBe(403);
  });

  it('records audit logs for sensitive operations', async () => {
    await request(app)
      .patch('/api/settings')
      .set(auth(adminToken))
      .send({ ai: { confidenceThreshold: 0.72 } });
    await request(app).get('/api/settings').set(auth(agentToken));

    await new Promise((r) => setTimeout(r, 150));
    const logs = await AuditLog.find({}).lean();
    expect(logs.some((l) => l.action === 'settings.update')).toBe(true);
    expect(logs.some((l) => l.action === 'rbac.denied')).toBe(true);
  });
});
