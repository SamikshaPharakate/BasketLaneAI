import { describe, it, expect } from 'vitest';
import { evaluateEligibility } from '../../src/services/refund.service.js';

describe('refund eligibility rules', () => {
  const base = {
    totalAmount: 100,
    paymentStatus: 'Paid',
    deliveryStatus: 'Delivered',
    createdAt: new Date(),
  };

  it('marks recent paid orders as Eligible', () => {
    const r = evaluateEligibility(base);
    expect(r.eligibility).toBe('Eligible');
  });

  it('marks fully refunded orders as Ineligible', () => {
    expect(evaluateEligibility({ ...base, paymentStatus: 'Refunded' }).eligibility).toBe('Ineligible');
  });

  it('marks unpaid orders as Needs Review', () => {
    expect(evaluateEligibility({ ...base, paymentStatus: 'Pending' }).eligibility).toBe('Needs Review');
    expect(evaluateEligibility({ ...base, paymentStatus: 'Failed' }).eligibility).toBe('Needs Review');
  });

  it('marks orders older than the window as Ineligible', () => {
    const old = new Date(Date.now() - 40 * 86400000);
    expect(evaluateEligibility({ ...base, createdAt: old }).eligibility).toBe('Ineligible');
  });

  it('marks high-value orders as Needs Review', () => {
    expect(evaluateEligibility({ ...base, totalAmount: 600 }).eligibility).toBe('Needs Review');
  });
});
