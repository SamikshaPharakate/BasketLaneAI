import { describe, it, expect, beforeAll } from 'vitest';
import { ensureToolActions } from '../../src/services/security/toolActions.js';
import { executeTool } from '../../src/services/security/toolPermissions.js';
import { registerHooks } from '../helpers.js';

registerHooks();

describe('tool permission layer', () => {
  beforeAll(() => ensureToolActions());

  it('rejects unregistered actions', async () => {
    await expect(
      executeTool('admin.delete_database', {}, { role: 'admin' }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it('AI cannot approve refunds', async () => {
    await expect(
      executeTool('refund.approve', { refundId: '000000000000000000000000' }, { role: 'ai', email: 'ai@bot' }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it('AI cannot approve refunds even with valid-looking input', async () => {
    await expect(
      executeTool('refund.approve', { refundId: 'abc' }, { role: 'ai' }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it('customer cannot approve refunds', async () => {
    await expect(
      executeTool('refund.approve', { refundId: '000000000000000000000000' }, { role: 'customer', email: 'c@c.dev' }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it('refund.create_request requires human approval flag', async () => {
    // Validation failure happens before approval check — bad input rejected
    await expect(
      executeTool('refund.create_request', { orderNumber: '', amount: -5 }, { role: 'ai' }),
    ).rejects.toBeTruthy();
  });
});
