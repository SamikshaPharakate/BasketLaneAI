import { beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { Order } from '../src/models/Order.js';
import { Conversation } from '../src/models/Conversation.js';
import { Refund } from '../src/models/Refund.js';
import { Escalation } from '../src/models/Escalation.js';
import { KnowledgeArticle } from '../src/models/KnowledgeArticle.js';
import { SecurityEvent } from '../src/models/SecurityEvent.js';
import { AppSettings } from '../src/models/AppSettings.js';
import { Customer } from '../src/models/Customer.js';
import { Product } from '../src/models/Product.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { Notification } from '../src/models/Notification.js';

export let adminToken = '';
export let agentToken = '';
export let adminUserId = '';
export let agentUserId = '';

export async function setupTestDb() {
  await connectDatabase();
}

export async function cleanDb() {
  await Promise.all([
    User.deleteMany({}),
    Order.deleteMany({}),
    Conversation.deleteMany({}),
    Refund.deleteMany({}),
    Escalation.deleteMany({}),
    KnowledgeArticle.deleteMany({}),
    SecurityEvent.deleteMany({}),
    AppSettings.deleteMany({}),
    Customer.deleteMany({}),
    Product.deleteMany({}),
    AuditLog.deleteMany({}),
    Notification.deleteMany({}),
  ]);
}

export async function seedAuthUsers() {
  const hash = await bcrypt.hash('Admin@123', 10);
  const agentHash = await bcrypt.hash('Agent@123', 10);
  const admin = await User.create({ name: 'Test Admin', email: 'admin@test.dev', passwordHash: hash, role: 'admin' });
  const agent = await User.create({ name: 'Test Agent', email: 'agent@test.dev', passwordHash: agentHash, role: 'agent' });
  adminUserId = String(admin._id);
  agentUserId = String(agent._id);
  return { admin, agent };
}

export function registerHooks() {
  beforeAll(async () => {
    await setupTestDb();
    await cleanDb();
    await seedAuthUsers();
    const { signToken } = await import('../src/middleware/auth.js');
    adminToken = signToken({ id: adminUserId, email: 'admin@test.dev', role: 'admin', name: 'Test Admin' });
    agentToken = signToken({ id: agentUserId, email: 'agent@test.dev', role: 'agent', name: 'Test Agent' });
  });

  beforeEach(async () => {
    await cleanDb();
    await seedAuthUsers();
    const { signToken } = await import('../src/middleware/auth.js');
    adminToken = signToken({ id: adminUserId, email: 'admin@test.dev', role: 'admin', name: 'Test Admin' });
    agentToken = signToken({ id: agentUserId, email: 'agent@test.dev', role: 'agent', name: 'Test Agent' });
  });

  afterAll(async () => {
    await disconnectDatabase();
  });
}
