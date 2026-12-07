// Simulated payment provider for demo purposes.
// NEVER performs a real charge or refund — returns deterministic fake references.

export interface RefundExecutionResult {
  success: boolean;
  paymentReference: string;
  executedAt: Date;
  simulated: true;
}

export function simulateRefund(amount: number, _currency = 'USD'): RefundExecutionResult {
  return {
    success: true,
    paymentReference: `SIM-REF-${Date.now()}-${Math.round(amount * 100)}`,
    executedAt: new Date(),
    simulated: true,
  };
}

export function simulateCharge(amount: number, _currency = 'USD') {
  return {
    success: true,
    paymentReference: `SIM-CHG-${Date.now()}-${Math.round(amount * 100)}`,
    simulated: true as const,
  };
}
