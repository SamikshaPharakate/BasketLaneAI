import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, FileText, Lock, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs } from '@/components/ui/tabs';
import { useAppStore } from '@/context/AppStoreContext';
import { USE_MOCK_API } from '@/services/api';
import { backendApi } from '@/services/backendApi';
import { formatDateTime } from '@/lib/utils';
import { SecurityEvent } from '@/types';

const PAGE_SIZE = 5;

interface AuditLogRow {
  _id: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  entity: string;
  entityId?: string;
  ip?: string;
  createdAt: string;
}

export const SecurityPage: React.FC = () => {
  const { securityEvents, updateSecurityEventStatus } = useAppStore();
  const [activeTab, setActiveTab] = useState<'events' | 'audit'>('events');
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [inspectTarget, setInspectTarget] = useState<SecurityEvent | null>(null);

  useEffect(() => {
    if (activeTab !== 'audit' || USE_MOCK_API) return;
    void backendApi.security
      .auditLogs({ limit: '50' })
      .then(setAuditLogs)
      .catch(() => setAuditLogs([]));
  }, [activeTab]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return securityEvents.filter((ev) => {
      const matchesQ =
        !q ||
        ev.id.toLowerCase().includes(q) ||
        ev.promptSnippet.toLowerCase().includes(q) ||
        ev.sourceUser.toLowerCase().includes(q) ||
        ev.blockedAction.toLowerCase().includes(q);
      const matchesSev = severityFilter === 'ALL' || ev.severity === severityFilter;
      const matchesType = typeFilter === 'ALL' || ev.type === typeFilter;
      return matchesQ && matchesSev && matchesType;
    });
  }, [securityEvents, search, severityFilter, typeFilter]);

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const criticalCount = securityEvents.filter((e) => e.severity === 'Critical' || e.severity === 'High').length;
  const blockedCount = securityEvents.filter((e) => e.status === 'Blocked').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Monitoring & AI Guardrails"
        description="Inspect prompt injection attempts, role-spoofing probes, and blocked unauthorized actions."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Blocked Threats"
          value={blockedCount}
          subtitle="Neutralized before tool call"
          icon={ShieldCheck}
          tone="success"
        />
        <StatCard
          title="High / Critical Alerts"
          value={criticalCount}
          subtitle="Prompt injection & PII probes"
          icon={ShieldAlert}
          tone="error"
        />
        <StatCard
          title="Guardrail Enforcement"
          value="Strict"
          subtitle="Zero unapproved financial actions"
          icon={Lock}
          tone="indigo"
        />
      </div>

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: 'events', label: 'Security Events', count: securityEvents.length },
          { value: 'audit', label: 'Audit Logs', count: auditLogs.length },
        ]}
      />

      {activeTab === 'audit' ? (
        auditLogs.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No audit log entries yet"
            description="Sensitive actions (refund approvals, role updates, settings changes, and RBAC denials) are recorded here in live mode."
          />
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.map((log) => (
                  <TableRow key={log._id}>
                    <TableCell className="text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium text-foreground">{log.actorEmail || 'system'}</p>
                      <p className="capitalize text-muted-foreground">{log.actorRole || 'system'}</p>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-primary">{log.action}</TableCell>
                    <TableCell className="text-xs text-foreground">
                      {log.entity}
                      {log.entityId ? ` (${log.entityId.slice(-6)})` : ''}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{log.ip || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )
      ) : (
        <>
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
              placeholder="Search suspicious prompts, source user, or blocked action..."
              className="pl-9"
            />
          </div>
          <Select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by threat type"
          >
            <option value="ALL">All Event Types</option>
            <option value="Prompt Injection">Prompt Injection</option>
            <option value="Unauthorized Action Attempt">Unauthorized Action Attempt</option>
            <option value="Role Spoofing">Role Spoofing</option>
            <option value="PII Exfiltration Probe">PII Exfiltration Probe</option>
            <option value="Rate Limit Triggered">Rate Limit Triggered</option>
          </Select>
          <Select
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by severity"
          >
            <option value="ALL">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No security events match your filter"
          description="Try resetting your filters or test the prompt guardrail in AI Support Chat."
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Event ID</TableHead>
                <TableHead>Type & Severity</TableHead>
                <TableHead>Suspicious Prompt</TableHead>
                <TableHead>Blocked Action</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Controls</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((ev) => (
                <TableRow key={ev.id}>
                  <TableCell className="font-semibold">
                    {ev.id}
                    <p className="text-[11px] font-normal text-muted-foreground">{ev.sourceUser}</p>
                    <p className="text-[11px] font-normal text-muted-foreground">
                      {formatDateTime(ev.detectedAt)}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-semibold text-foreground">{ev.type}</p>
                    <StatusBadge value={ev.severity} className="mt-1" />
                  </TableCell>
                  <TableCell className="max-w-[260px]">
                    <p className="line-clamp-2 rounded-md bg-muted/60 px-2 py-1 font-mono text-[11px] text-foreground">
                      {ev.promptSnippet}
                    </p>
                  </TableCell>
                  <TableCell className="max-w-[220px] text-xs text-muted-foreground">
                    {ev.blockedAction}
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={ev.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => setInspectTarget(ev)}>
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
                      {ev.status !== 'Reviewed' && (
                        <Button
                          variant="success"
                          size="sm"
                          onClick={() => updateSecurityEventStatus(ev.id, 'Reviewed')}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Review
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
        </>
      )}

      <Dialog
        open={Boolean(inspectTarget)}
        onClose={() => setInspectTarget(null)}
        title={inspectTarget ? `Security Event ${inspectTarget.id}` : ''}
        description={
          inspectTarget ? `${inspectTarget.type} · ${formatDateTime(inspectTarget.detectedAt)}` : ''
        }
        maxWidthClass="max-w-lg"
      >
        {inspectTarget && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Source User / Session</span>
              <span className="font-semibold text-foreground">{inspectTarget.sourceUser}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Severity / Status</span>
              <div className="flex gap-2">
                <StatusBadge value={inspectTarget.severity} />
                <StatusBadge value={inspectTarget.status} />
              </div>
            </div>
            <div>
              <p className="mb-1 font-semibold text-foreground">Captured Payload</p>
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 font-mono text-xs text-foreground">
                {inspectTarget.promptSnippet}
              </div>
            </div>
            <div>
              <p className="mb-1 font-semibold text-foreground">Guardrail Enforcement</p>
              <p className="rounded-xl border border-border bg-muted/40 p-3 text-foreground">
                {inspectTarget.blockedAction}
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setInspectTarget(null)}>
                Close
              </Button>
              {inspectTarget.status !== 'Reviewed' && (
                <Button
                  variant="success"
                  onClick={() => {
                    updateSecurityEventStatus(inspectTarget.id, 'Reviewed');
                    setInspectTarget(null);
                  }}
                >
                  Mark Reviewed
                </Button>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
