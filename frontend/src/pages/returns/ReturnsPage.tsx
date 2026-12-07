import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, Undo2, X } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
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
import { formatShortDate } from '@/lib/utils';

const PAGE_SIZE = 5;

export const ReturnsPage: React.FC = () => {
  const { returns, orders, reviewReturn, createReturnRequest } = useAppStore();
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Return' | 'Cancellation'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);

  const [orderNumber, setOrderNumber] = useState(orders[0]?.orderNumber || 'ORD-10421');
  const [reqType, setReqType] = useState<'Return' | 'Cancellation'>('Return');
  const [itemCondition, setItemCondition] = useState('Unopened / Original packaging');
  const [reason, setReason] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return returns.filter((item) => {
      const matchesType = typeFilter === 'ALL' || item.type === typeFilter;
      const matchesQ =
        !q ||
        item.id.toLowerCase().includes(q) ||
        item.orderNumber.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q);
      return matchesType && matchesQ;
    });
  }, [returns, typeFilter, search]);

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    createReturnRequest({ orderNumber, type: reqType, reason: reason.trim(), itemCondition });
    setReason('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Returns & Cancellations"
        description="Verify pre-shipment cancellations and authorize product return labels with human approval."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Return / Cancel Request
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={typeFilter}
          onChange={(val) => {
            setTypeFilter(val);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'All Requests', count: returns.length },
            { value: 'Return', label: 'Returns', count: returns.filter((r) => r.type === 'Return').length },
            {
              value: 'Cancellation',
              label: 'Cancellations',
              count: returns.filter((r) => r.type === 'Cancellation').length,
            },
          ]}
        />

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID, order, customer..."
            className="pl-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Undo2}
          title="No return or cancellation requests"
          description="Submit a new return or cancellation request or adjust your filter."
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request</TableHead>
                <TableHead>Order / Customer</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Condition & Reason</TableHead>
                <TableHead>Eligibility</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-semibold">
                    {item.id}
                    <p className="text-[11px] font-normal text-muted-foreground">
                      {formatShortDate(item.createdAt)}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="font-semibold text-primary">{item.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">{item.customerName}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={item.type} />
                  </TableCell>
                  <TableCell className="max-w-[240px]">
                    <p className="text-xs font-medium text-foreground">{item.itemCondition}</p>
                    <p className="truncate text-xs text-muted-foreground">{item.reason}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={item.eligibility} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={item.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {item.status === 'Pending Approval' ? (
                      <div className="inline-flex gap-1.5">
                        <Button size="sm" variant="success" onClick={() => reviewReturn(item.id, 'Approved')}>
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => reviewReturn(item.id, 'Rejected')}>
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    ) : item.status === 'Approved' ? (
                      <Button size="sm" variant="outline" onClick={() => reviewReturn(item.id, 'Completed')}>
                        Mark Completed
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">{item.reviewedBy || 'Closed'}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </Card>
      )}

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log Return or Cancellation Request"
        description="Requests enter Pending Approval until reviewed by an authorized support agent."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="retOrder">Order ID</Label>
            <Select id="retOrder" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)}>
              {orders.map((o) => (
                <option key={o.id} value={o.orderNumber}>
                  {o.orderNumber} — {o.customerName} ({o.deliveryStatus})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="retType">Request Type</Label>
            <Select
              id="retType"
              value={reqType}
              onChange={(e) => setReqType(e.target.value as 'Return' | 'Cancellation')}
            >
              <option value="Return">Return</option>
              <option value="Cancellation">Cancellation</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="retCond">Item Condition</Label>
            <Input
              id="retCond"
              required
              value={itemCondition}
              onChange={(e) => setItemCondition(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="retReason">Reason</Label>
            <Textarea
              id="retReason"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why the customer is requesting a return or cancellation..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Request</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
