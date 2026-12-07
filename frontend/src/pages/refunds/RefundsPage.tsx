import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock, Plus, RotateCcw, Search, ShieldCheck, X } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAppStore } from '@/context/AppStoreContext';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatShortDate } from '@/lib/utils';
import { RefundRequest } from '@/types';

const PAGE_SIZE = 5;

export const RefundsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { refunds, orders, reviewRefund, processRefund, createRefundRequest } = useAppStore();
  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [search, setSearch] = useState('');
  const [eligibilityFilter, setEligibilityFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [reviewTarget, setReviewTarget] = useState<{
    refund: RefundRequest;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const pendingList = refunds.filter((r) => r.status === 'Pending Approval');
  const historyList = refunds.filter((r) => r.status !== 'Pending Approval');

  const activeList = useMemo(() => {
    const base = tab === 'pending' ? pendingList : historyList;
    const q = search.trim().toLowerCase();
    return base.filter((r) => {
      const matchesQ =
        !q ||
        r.id.toLowerCase().includes(q) ||
        r.orderNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q);
      const matchesElig = eligibilityFilter === 'ALL' || r.eligibility === eligibilityFilter;
      return matchesQ && matchesElig;
    });
  }, [tab, pendingList, historyList, search, eligibilityFilter]);

  const paginated = activeList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPendingValue = pendingList.reduce((acc, r) => acc + r.amount, 0);

  const handleConfirmReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    reviewRefund(reviewTarget.refund.id, reviewTarget.decision, reviewNote.trim());
    setReviewTarget(null);
    setReviewNote('');
  };

  const handleCreateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrder = orderNumber || orders[0]?.orderNumber || '';
    const parsedAmount = Number(amount);
    if (!targetOrder || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || reason.trim().length < 3) return;
    await createRefundRequest({ orderNumber: targetOrder, amount: parsedAmount, reason: reason.trim() });
    setOrderNumber('');
    setAmount('');
    setReason('');
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Refund Management"
        description="Human-in-the-loop approval desk. Support agents create refund requests; only Administrators approve or reject payouts."
        actions={
          <Button
            onClick={() => {
              const first = orders[0];
              setOrderNumber(first?.orderNumber || '');
              setAmount(first ? String(first.totalAmount) : '');
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Request Refund
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Pending Approvals"
          value={pendingList.length}
          subtitle={`${formatCurrency(totalPendingValue)} awaiting sign-off`}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          title="Approved / Processed"
          value={refunds.filter((r) => r.status === 'Approved' || r.status === 'Processed').length}
          subtitle="Settled under policy"
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          title="AI Guardrail Compliance"
          value="100%"
          subtitle="0 unapproved autonomous refunds"
          icon={ShieldCheck}
          tone="indigo"
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onChange={(next) => {
            setTab(next);
            setPage(1);
          }}
          options={[
            { value: 'pending', label: 'Pending Approval', count: pendingList.length },
            { value: 'history', label: 'Refund History', count: historyList.length },
          ]}
        />

        <div className="flex flex-wrap gap-2">
          <div className="relative w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search refund or order ID..."
              className="pl-9"
            />
          </div>
          <Select
            value={eligibilityFilter}
            onChange={(e) => {
              setEligibilityFilter(e.target.value);
              setPage(1);
            }}
            className="w-44"
            aria-label="Filter by eligibility"
          >
            <option value="ALL">All Eligibility</option>
            <option value="Eligible">Eligible</option>
            <option value="Needs Review">Needs Review</option>
            <option value="Ineligible">Ineligible</option>
          </Select>
        </div>
      </div>

      {activeList.length === 0 ? (
        <EmptyState
          icon={RotateCcw}
          title={tab === 'pending' ? 'No pending refund approvals' : 'No refund history matches'}
          description="All refund requests matching your criteria have been processed."
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Refund ID</TableHead>
                <TableHead>Order / Customer</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Eligibility</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">{tab === 'pending' ? 'Decision' : 'Reviewed By'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((refItem) => (
                <TableRow key={refItem.id}>
                  <TableCell className="font-semibold text-foreground">
                    {refItem.id}
                    <p className="text-[11px] font-normal text-muted-foreground">
                      {formatShortDate(refItem.createdAt)} · {refItem.requestedBy}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="font-semibold text-primary">{refItem.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">{refItem.customerName}</p>
                  </TableCell>
                  <TableCell className="font-semibold">{formatCurrency(refItem.amount)}</TableCell>
                  <TableCell>
                    <StatusBadge value={refItem.eligibility} />
                    <p className="mt-1 max-w-[200px] text-[11px] text-muted-foreground">
                      {refItem.eligibilityNote}
                    </p>
                  </TableCell>
                  <TableCell className="max-w-[220px] text-xs text-foreground">{refItem.reason}</TableCell>
                  <TableCell>
                    <StatusBadge value={refItem.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {tab === 'pending' ? (
                      isAdmin ? (
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => {
                              setReviewTarget({ refund: refItem, decision: 'Approved' });
                              setReviewNote('');
                            }}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setReviewTarget({ refund: refItem, decision: 'Rejected' });
                              setReviewNote('');
                            }}
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-muted-foreground">Pending Admin Approval</span>
                      )
                    ) : (
                      <div className="flex flex-col items-end gap-1 text-right text-xs">
                        <p className="font-medium text-foreground">{refItem.reviewedBy || 'System'}</p>
                        {refItem.reviewNote && (
                          <p className="max-w-[180px] truncate text-muted-foreground">{refItem.reviewNote}</p>
                        )}
                        {isAdmin && refItem.status === 'Approved' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void processRefund(refItem.id)}
                          >
                            Process Payout
                          </Button>
                        )}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            currentPage={page}
            totalItems={activeList.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </Card>
      )}

      <Dialog
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={
          reviewTarget
            ? `${reviewTarget.decision === 'Approved' ? 'Approve' : 'Reject'} Refund ${reviewTarget.refund.id}`
            : ''
        }
        description={
          reviewTarget
            ? `${reviewTarget.refund.orderNumber} · ${formatCurrency(reviewTarget.refund.amount)} (${reviewTarget.refund.customerName})`
            : ''
        }
        maxWidthClass="max-w-md"
      >
        {reviewTarget && (
          <form onSubmit={handleConfirmReview} className="space-y-4">
            <div className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
              <strong className="text-foreground">AI Policy Note:</strong> {reviewTarget.refund.eligibilityNote}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reviewNote">Audit / Review Note</Label>
              <Textarea
                id="reviewNote"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Provide justification for audit trail (optional)..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReviewTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={reviewTarget.decision === 'Approved' ? 'success' : 'destructive'}
              >
                Confirm {reviewTarget.decision}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Refund Request"
        description="Submitted requests enter Pending Approval for Administrator review."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateRefund} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="refOrder">Order</Label>
            <Select
              id="refOrder"
              value={orderNumber}
              onChange={(e) => {
                setOrderNumber(e.target.value);
                const ord = orders.find((o) => o.orderNumber === e.target.value);
                if (ord) setAmount(String(ord.totalAmount));
              }}
            >
              {orders.map((o) => (
                <option key={o.id} value={o.orderNumber}>
                  {o.orderNumber} — {o.customerName} ({formatCurrency(o.totalAmount)})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="refAmount">Refund Amount (USD)</Label>
            <Input
              id="refAmount"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="refReason">Reason</Label>
            <Textarea
              id="refReason"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why the customer is requesting a refund..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Request</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
