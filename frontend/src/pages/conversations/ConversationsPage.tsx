import React, { useMemo, useState } from 'react';
import { Eye, MessagesSquare, Search, UserCheck, XCircle } from 'lucide-react';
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
import { formatDateTime, formatTimeOnly } from '@/lib/utils';
import { Conversation } from '@/types';

const PAGE_SIZE = 6;

export const ConversationsPage: React.FC = () => {
  const { conversations, escalateConversation, closeConversation } = useAppStore();
  const [search, setSearch] = useState('');
  const [intentFilter, setIntentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      const matchesQ =
        !q ||
        c.id.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.customerEmail.toLowerCase().includes(q) ||
        (c.linkedOrderNumber || '').toLowerCase().includes(q);
      const matchesIntent = intentFilter === 'ALL' || c.intent === intentFilter;
      const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
      return matchesQ && matchesIntent && matchesStatus;
    });
  }, [conversations, search, intentFilter, statusFilter]);

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Conversation Management"
        description="Audit customer support transcripts, detected intents, AI confidence scores, and escalation status."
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
              placeholder="Search by conversation ID, customer, email, or order..."
              className="pl-9"
            />
          </div>
          <Select
            value={intentFilter}
            onChange={(e) => {
              setIntentFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by intent"
          >
            <option value="ALL">All Intents</option>
            <option value="ORDER_TRACKING">ORDER_TRACKING</option>
            <option value="REFUND_REQUEST">REFUND_REQUEST</option>
            <option value="ORDER_CANCELLATION">ORDER_CANCELLATION</option>
            <option value="PAYMENT_ISSUE">PAYMENT_ISSUE</option>
            <option value="PRODUCT_ISSUE">PRODUCT_ISSUE</option>
            <option value="RETURN_REQUEST">RETURN_REQUEST</option>
            <option value="HUMAN_HANDOFF">HUMAN_HANDOFF</option>
            <option value="GENERAL_QUERY">GENERAL_QUERY</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="AI Resolved">AI Resolved</option>
            <option value="Escalated">Escalated</option>
            <option value="Closed">Closed</option>
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title="No conversations found"
          description="No support threads match your active search or intent filter."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch('');
            setIntentFilter('ALL');
            setStatusFilter('ALL');
          }}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Conversation</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Intent Category</TableHead>
                <TableHead>AI Confidence</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((conv) => (
                <TableRow key={conv.id}>
                  <TableCell className="font-semibold">
                    {conv.id}
                    <p className="text-[11px] font-normal text-muted-foreground">
                      {conv.messages.length} msgs · {formatDateTime(conv.lastMessageAt)}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-foreground">{conv.customerName}</p>
                    <p className="text-xs text-muted-foreground">{conv.customerEmail}</p>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{conv.channel}</TableCell>
                  <TableCell>
                    <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-foreground">
                      {conv.intent}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.round(conv.confidence * 100)}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold">{Math.round(conv.confidence * 100)}%</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={conv.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => setSelectedConv(conv)}>
                        <Eye className="h-3.5 w-3.5" />
                        Transcript
                      </Button>
                      {conv.status !== 'Closed' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => closeConversation(conv.id)}
                          title="Close conversation"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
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
        open={Boolean(selectedConv)}
        onClose={() => setSelectedConv(null)}
        title={selectedConv ? `${selectedConv.id} — ${selectedConv.customerName}` : ''}
        description={
          selectedConv ? `${selectedConv.channel} · Intent: ${selectedConv.intent}` : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedConv && (
          <div className="space-y-4">
            <div className="max-h-96 space-y-3 overflow-y-auto rounded-xl border border-border bg-background/50 p-4">
              {selectedConv.messages.map((m) => (
                <div key={m.id} className="rounded-lg border border-border/70 bg-card p-3 text-xs">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="font-semibold uppercase text-foreground">{m.sender}</span>
                    <span>{formatTimeOnly(m.timestamp)}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-foreground whitespace-pre-wrap">{m.content}</p>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              {selectedConv.status !== 'Escalated' && (
                <Button
                  variant="outline"
                  onClick={() => {
                    escalateConversation(selectedConv.id, 'Escalated from transcript audit view.', 'Medium');
                    setSelectedConv(null);
                  }}
                >
                  <UserCheck className="h-4 w-4" />
                  Escalate Thread
                </Button>
              )}
              <Button onClick={() => setSelectedConv(null)}>Done</Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
