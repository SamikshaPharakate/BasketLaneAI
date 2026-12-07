import React from 'react';
import { Badge, BadgeProps } from '@/components/ui/badge';

const STATUS_VARIANT_MAP: Record<string, BadgeProps['variant']> = {
  // Delivery & Orders
  Delivered: 'success',
  'Out for Delivery': 'violet',
  'In Transit': 'default',
  Packed: 'secondary',
  Processing: 'warning',
  Cancelled: 'destructive',
  Returned: 'outline',

  // Payments & Refunds
  Paid: 'success',
  Approved: 'success',
  Processed: 'success',
  Completed: 'success',
  Eligible: 'success',
  'Pending Approval': 'warning',
  'Needs Review': 'warning',
  Pending: 'warning',
  Rejected: 'destructive',
  Ineligible: 'destructive',
  Failed: 'destructive',
  Refunded: 'secondary',

  // Conversations & Escalations
  'AI Resolved': 'success',
  Active: 'default',
  Escalated: 'warning',
  Closed: 'outline',
  Resolved: 'success',
  Open: 'destructive',
  'In Progress': 'warning',
  Reopened: 'warning',

  // Priorities & Security
  Critical: 'destructive',
  High: 'warning',
  Medium: 'default',
  Low: 'outline',
  Blocked: 'destructive',
  Reviewed: 'success',
  Flagged: 'warning',

  // KB & Users
  Published: 'success',
  Draft: 'outline',
  active: 'success',
  inactive: 'outline',
};

export const StatusBadge: React.FC<{ value: string; className?: string }> = ({ value, className }) => {
  const variant = STATUS_VARIANT_MAP[value] || 'secondary';
  return (
    <Badge variant={variant} className={className}>
      {value}
    </Badge>
  );
};
