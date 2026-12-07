import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertOctagon, CheckCircle2, MessageSquarePlus, RotateCcw, Search, UserCheck } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { useAppStore } from '@/context/AppStoreContext';
import { EscalationNoteValues, escalationNoteSchema } from '@/lib/validations';
import { formatDateTime } from '@/lib/utils';
import { Escalation } from '@/types';

const PAGE_SIZE = 5;

export const EscalationsPage: React.FC = () => {
  const { escalations, teamMembers, assignEscalation, updateEscalationStatus, addEscalationNote } =
    useAppStore();
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeEscalation: Escalation | undefined = escalations.find((e) => e.id === selectedId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EscalationNoteValues>({
    resolver: zodResolver(escalationNoteSchema),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return escalations.filter((esc) => {
      const matchesQ =
        !q ||
        esc.id.toLowerCase().includes(q) ||
        esc.customerName.toLowerCase().includes(q) ||
        esc.reason.toLowerCase().includes(q) ||
        (esc.orderNumber || '').toLowerCase().includes(q);
      const matchesPriority = priorityFilter === 'ALL' || esc.priority === priorityFilter;
      const matchesStatus = statusFilter === 'ALL' || esc.status === statusFilter;
      return matchesQ && matchesPriority && matchesStatus;
    });
  }, [escalations, search, priorityFilter, statusFilter]);

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const onSubmitNote = (values: EscalationNoteValues) => {
    if (!activeEscalation) return;
    addEscalationNote(activeEscalation.id, values.content);
    reset();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Human Escalation Queue"
        description="Manage low-confidence AI handoffs, sensitive payment issues, and priority customer escalations."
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
              placeholder="Search escalation ID, customer, order, or reason..."
              className="pl-9"
            />
          </div>
          <Select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by priority"
          >
            <option value="ALL">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by escalation status"
          >
            <option value="ALL">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Reopened">Reopened</option>
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={AlertOctagon}
          title="No escalations match your filters"
          description="Great news—or try resetting your priority and status filters."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setPriorityFilter('ALL');
            setStatusFilter('ALL');
          }}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Escalation</TableHead>
                <TableHead>Customer / Order</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Assigned Agent</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Controls</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((esc) => (
                <TableRow key={esc.id}>
                  <TableCell className="font-semibold">
                    {esc.id}
                    <p className="text-[11px] font-normal text-muted-foreground">
                      {esc.conversationId} · {Math.round(esc.aiConfidence * 100)}% AI conf.
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-foreground">{esc.customerName}</p>
                    <p className="text-xs text-primary">{esc.orderNumber || 'No linked order'}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={esc.priority} />
                  </TableCell>
                  <TableCell className="max-w-[240px] text-xs text-foreground">{esc.reason}</TableCell>
                  <TableCell>
                    <Select
                      value={esc.assignedAgent}
                      onChange={(e) => assignEscalation(esc.id, e.target.value)}
                      className="h-8 w-40 text-xs"
                      aria-label={`Assign agent for ${esc.id}`}
                    >
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.name}>
                          {m.name}
                        </option>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={esc.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => setSelectedId(esc.id)}>
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        Notes ({esc.notes.length})
                      </Button>
                      {esc.status !== 'Resolved' ? (
                        <Button
                          variant="success"
                          size="sm"
                          onClick={() => updateEscalationStatus(esc.id, 'Resolved')}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Resolve
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateEscalationStatus(esc.id, 'Reopened')}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reopen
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
        open={Boolean(activeEscalation)}
        onClose={() => {
          setSelectedId(null);
          reset();
        }}
        title={activeEscalation ? `Escalation ${activeEscalation.id} — Internal Notes` : ''}
        description={
          activeEscalation
            ? `${activeEscalation.customerName} · Assigned to ${activeEscalation.assignedAgent}`
            : ''
        }
        maxWidthClass="max-w-lg"
      >
        {activeEscalation && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">Escalation Reason</span>
                <StatusBadge value={activeEscalation.priority} />
              </div>
              <p className="mt-1 text-muted-foreground">{activeEscalation.reason}</p>
            </div>

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {activeEscalation.notes.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No internal agent notes recorded yet.
                </p>
              ) : (
                activeEscalation.notes.map((n) => (
                  <div key={n.id} className="rounded-xl border border-border p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                        <UserCheck className="h-3.5 w-3.5 text-primary" />
                        {n.author}
                      </span>
                      <span className="text-[11px] text-muted-foreground">{formatDateTime(n.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 text-foreground">{n.content}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSubmit(onSubmitNote)} className="space-y-2 border-t border-border pt-3">
              <Label htmlFor="internalNote">Add Internal Note (Agent-only)</Label>
              <Textarea
                id="internalNote"
                placeholder="Document gateway checks, carrier outreach, or resolution context..."
                {...register('content')}
              />
              {errors.content && <p className="text-xs text-destructive">{errors.content.message}</p>}
              <div className="flex justify-end gap-2">
                <Button type="submit" size="sm">
                  Save Note
                </Button>
              </div>
            </form>
          </div>
        )}
      </Dialog>
    </div>
  );
};
