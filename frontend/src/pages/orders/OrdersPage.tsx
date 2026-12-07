import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, CreditCard, Eye, MapPin, Package, Search, Truck } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAppStore } from '@/context/AppStoreContext';
import { formatCurrency, formatDateTime, formatShortDate } from '@/lib/utils';
import { Order } from '@/types';

const PAGE_SIZE = 5;

export const OrdersPage: React.FC = () => {
  const { orders } = useAppStore();
  const [search, setSearch] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((ord) => {
      const matchesSearch =
        !q ||
        ord.orderNumber.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerEmail.toLowerCase().includes(q) ||
        ord.trackingNumber.toLowerCase().includes(q);
      const matchesDelivery = deliveryFilter === 'ALL' || ord.deliveryStatus === deliveryFilter;
      const matchesPayment = paymentFilter === 'ALL' || ord.paymentStatus === paymentFilter;
      return matchesSearch && matchesDelivery && matchesPayment;
    });
  }, [orders, search, deliveryFilter, paymentFilter]);

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Order Management & Tracking"
        description="Search orders by Order ID, inspect payment and shipping milestones, and verify delivery timelines."
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Order ID (e.g., ORD-10421), customer, or tracking #..."
              className="pl-9"
            />
          </div>
          <Select
            value={deliveryFilter}
            onChange={(e) => {
              setDeliveryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by delivery status"
          >
            <option value="ALL">All Delivery Statuses</option>
            <option value="Processing">Processing</option>
            <option value="Packed">Packed</option>
            <option value="In Transit">In Transit</option>
            <option value="Out for Delivery">Out for Delivery</option>
            <option value="Delivered">Delivered</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Returned">Returned</option>
          </Select>
          <Select
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by payment status"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
            <option value="Refunded">Refunded</option>
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders match your filters"
          description="Try clearing your search query or selecting another delivery/payment status."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setDeliveryFilter('ALL');
            setPaymentFilter('ALL');
          }}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Delivery</TableHead>
                <TableHead>Est. Delivery</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((ord) => (
                <TableRow key={ord.id}>
                  <TableCell className="font-semibold text-primary">{ord.orderNumber}</TableCell>
                  <TableCell>
                    <p className="font-medium text-foreground">{ord.customerName}</p>
                    <p className="text-xs text-muted-foreground">{ord.customerEmail}</p>
                  </TableCell>
                  <TableCell className="max-w-[210px] truncate text-xs text-muted-foreground">
                    {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </TableCell>
                  <TableCell className="font-semibold">{formatCurrency(ord.totalAmount)}</TableCell>
                  <TableCell>
                    <StatusBadge value={ord.paymentStatus} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={ord.deliveryStatus} />
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatShortDate(ord.estimatedDelivery)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => setSelectedOrder(ord)}>
                      <Eye className="h-3.5 w-3.5" />
                      Inspect
                    </Button>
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
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order ${selectedOrder.orderNumber}` : ''}
        description={selectedOrder ? `Placed ${formatDateTime(selectedOrder.createdAt)}` : ''}
        maxWidthClass="max-w-2xl"
      >
        {selectedOrder && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  Customer & Shipping
                </div>
                <p className="text-sm font-semibold text-foreground">{selectedOrder.customerName}</p>
                <p className="text-xs text-muted-foreground">{selectedOrder.customerEmail}</p>
                <p className="text-xs text-muted-foreground">{selectedOrder.customerPhone}</p>
                <p className="pt-1 text-xs text-foreground">{selectedOrder.shippingAddress}</p>
              </div>

              <div className="rounded-xl border border-border p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <CreditCard className="h-3.5 w-3.5 text-primary" />
                  Payment & Carrier
                </div>
                <p className="text-sm font-semibold text-foreground">
                  {formatCurrency(selectedOrder.totalAmount)} · <StatusBadge value={selectedOrder.paymentStatus} />
                </p>
                <p className="text-xs text-muted-foreground">{selectedOrder.paymentMethod}</p>
                <div className="flex items-center gap-1.5 pt-1 text-xs text-foreground">
                  <Truck className="h-3.5 w-3.5 text-accent" />
                  <span>
                    {selectedOrder.carrier} ({selectedOrder.trackingNumber})
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">Est. Delivery: {selectedOrder.estimatedDelivery}</p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Line Items
              </h4>
              <div className="divide-y divide-border rounded-xl border border-border">
                {selectedOrder.items.map((item) => (
                  <div key={item.sku} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <div>
                      <p className="font-medium text-foreground">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        SKU: {item.sku} · Qty: {item.quantity} · {item.category}
                      </p>
                    </div>
                    <span className="font-semibold">{formatCurrency(item.unitPrice * item.quantity)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Order Fulfillment Timeline
              </h4>
              <div className="space-y-3">
                {selectedOrder.timeline.map((step) => (
                  <div key={step.id} className="flex items-start gap-3">
                    {step.completed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/50" />
                    )}
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-foreground">{step.label}</p>
                        <span className="text-[11px] text-muted-foreground">{formatDateTime(step.timestamp)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
