import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, Bot, Building2, Plus, RotateCcw, Save, ShieldAlert, Trash2, Users } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs } from '@/components/ui/tabs';
import { useAppStore } from '@/context/AppStoreContext';
import {
  SettingsFormValues,
  settingsSchema,
  TeamMemberFormValues,
  teamMemberSchema,
} from '@/lib/validations';
import { User } from '@/types';

type SettingsTab = 'business' | 'ai' | 'refunds' | 'escalation' | 'team' | 'notifications';

export const SettingsPage: React.FC = () => {
  const { settings, teamMembers, updateSettings, addTeamMember, toggleTeamMemberStatus, removeTeamMember } =
    useAppStore();

  const [activeTab, setActiveTab] = useState<SettingsTab>('business');
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<User | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: settings,
  });

  useEffect(() => {
    reset(settings);
  }, [settings, reset]);

  const memberForm = useForm<TeamMemberFormValues>({
    resolver: zodResolver(teamMemberSchema),
    defaultValues: {
      name: '',
      email: '',
      role: 'agent',
      department: 'Tier-1 Support',
    },
  });

  const autoEscalate = watch('ai.autoEscalateLowConfidence');
  const strictGuard = watch('ai.strictPromptGuard');
  const allowPartial = watch('refundPolicy.allowPartialRefunds');
  const roundRobin = watch('escalation.autoAssignRoundRobin');
  const notifEscalation = watch('notifications.emailOnEscalation');
  const notifSecurity = watch('notifications.emailOnSecurityAlert');
  const notifSlack = watch('notifications.slackWebhookEnabled');
  const notifDigest = watch('notifications.dailyDigest');

  const onSaveSettings = (values: SettingsFormValues) => {
    updateSettings(values);
  };

  const onAddMember = (values: TeamMemberFormValues) => {
    addTeamMember(values);
    memberForm.reset();
    setAddMemberOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Team Management"
        description="Configure store identity, AI confidence thresholds, refund policies, escalation SLAs, and role access."
      />

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: 'business', label: 'Business Info' },
          { value: 'ai', label: 'AI Configuration' },
          { value: 'refunds', label: 'Refund Policy' },
          { value: 'escalation', label: 'Escalation Rules' },
          { value: 'team', label: 'Team Management', count: teamMembers.length },
          { value: 'notifications', label: 'Notifications' },
        ]}
      />

      {activeTab !== 'team' ? (
        <form onSubmit={handleSubmit(onSaveSettings)} className="space-y-6">
          {activeTab === 'business' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" />
                  <CardTitle>Business Information</CardTitle>
                </div>
                <CardDescription>Organization metadata displayed in support transcripts and receipts.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="companyName">Company Name</Label>
                  <Input id="companyName" {...register('business.companyName')} />
                  {errors.business?.companyName && (
                    <p className="text-xs text-destructive">{errors.business.companyName.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="supportEmail">Support Email</Label>
                  <Input id="supportEmail" type="email" {...register('business.supportEmail')} />
                  {errors.business?.supportEmail && (
                    <p className="text-xs text-destructive">{errors.business.supportEmail.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="storeDomain">Store Domain</Label>
                  <Input id="storeDomain" {...register('business.storeDomain')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="timezone">Default Timezone</Label>
                  <Input id="timezone" {...register('business.timezone')} />
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'ai' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-accent" />
                  <CardTitle>AI Agent & Guardrail Configuration</CardTitle>
                </div>
                <CardDescription>Control intent confidence thresholds, context window, and prompt injection defenses.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="modelName">Active AI Pipeline</Label>
                    <Select id="modelName" {...register('ai.modelName')}>
                      <option value="BasketLane-Guard-v2 (Modular RAG)">BasketLane-Guard-v2 (Modular RAG)</option>
                      <option value="BasketLane-Fast-v1 (Low Latency)">BasketLane-Fast-v1 (Low Latency)</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="confThreshold">Confidence Escalation Threshold (0.30 - 0.99)</Label>
                    <Input
                      id="confThreshold"
                      type="number"
                      step="0.01"
                      {...register('ai.confidenceThreshold')}
                    />
                    {errors.ai?.confidenceThreshold && (
                      <p className="text-xs text-destructive">{errors.ai.confidenceThreshold.message}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="maxCtx">Max Context Window (messages)</Label>
                    <Input id="maxCtx" type="number" {...register('ai.maxContextMessages')} />
                  </div>
                </div>

                <div className="divide-y divide-border rounded-xl border border-border">
                  <div className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-sm font-medium text-foreground">Auto-Escalate Low Confidence Queries</p>
                      <p className="text-xs text-muted-foreground">
                        Route conversations below the threshold to human agents automatically.
                      </p>
                    </div>
                    <Switch
                      checked={autoEscalate}
                      onCheckedChange={(v) => setValue('ai.autoEscalateLowConfidence', v)}
                      ariaLabel="Toggle auto escalation"
                    />
                  </div>
                  <div className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-sm font-medium text-foreground">Strict Prompt Injection Guardrail</p>
                      <p className="text-xs text-muted-foreground">
                        Block instruction overrides, role spoofing, and unauthorized refund prompts.
                      </p>
                    </div>
                    <Switch
                      checked={strictGuard}
                      onCheckedChange={(v) => setValue('ai.strictPromptGuard', v)}
                      ariaLabel="Toggle strict prompt guard"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'refunds' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-primary" />
                  <CardTitle>Refund & Return Policy</CardTitle>
                </div>
                <CardDescription>Policy thresholds used by AI eligibility scoring. Human approval remains mandatory.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="returnDays">Return Window (Days)</Label>
                    <Input id="returnDays" type="number" {...register('refundPolicy.returnWindowDays')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="approvalLimit">High-Value Review Threshold ($)</Label>
                    <Input id="approvalLimit" type="number" {...register('refundPolicy.requireHumanApprovalAbove')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="restockFee">Restock Fee (%)</Label>
                    <Input id="restockFee" type="number" {...register('refundPolicy.autoRestockFeePercent')} />
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border p-4">
                  <div>
                    <p className="text-sm font-medium text-foreground">Allow Partial Refunds</p>
                    <p className="text-xs text-muted-foreground">Permit agents to approve partial line-item adjustments.</p>
                  </div>
                  <Switch
                    checked={allowPartial}
                    onCheckedChange={(v) => setValue('refundPolicy.allowPartialRefunds', v)}
                    ariaLabel="Toggle partial refunds"
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'escalation' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-warning" />
                  <CardTitle>Escalation & SLA Routing</CardTitle>
                </div>
                <CardDescription>Response targets and default specialist assignment for escalated chats.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="slaCrit">Critical SLA (minutes)</Label>
                    <Input id="slaCrit" type="number" {...register('escalation.slaMinutesCritical')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="slaHigh">High Priority SLA (minutes)</Label>
                    <Input id="slaHigh" type="number" {...register('escalation.slaMinutesHigh')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="defAssignee">Default Escalation Assignee</Label>
                    <Select id="defAssignee" {...register('escalation.defaultAssignee')}>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.name}>
                          {m.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border p-4">
                  <div>
                    <p className="text-sm font-medium text-foreground">Round-Robin Agent Assignment</p>
                    <p className="text-xs text-muted-foreground">Distribute incoming escalations evenly across active agents.</p>
                  </div>
                  <Switch
                    checked={roundRobin}
                    onCheckedChange={(v) => setValue('escalation.autoAssignRoundRobin', v)}
                    ariaLabel="Toggle round robin"
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-primary" />
                  <CardTitle>Notification Preferences</CardTitle>
                </div>
                <CardDescription>Choose when alerts are dispatched to support operators and admins.</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border rounded-xl border border-border p-0">
                {[
                  {
                    title: 'Email on New Escalation',
                    desc: 'Notify assigned agent immediately when AI hands off a thread.',
                    checked: notifEscalation,
                    field: 'notifications.emailOnEscalation' as const,
                  },
                  {
                    title: 'Email on Security / Prompt Injection Alert',
                    desc: 'Send real-time alert for Critical or High security blocks.',
                    checked: notifSecurity,
                    field: 'notifications.emailOnSecurityAlert' as const,
                  },
                  {
                    title: 'Slack Operations Webhook',
                    desc: 'Stream pending refund approvals to #support-approvals.',
                    checked: notifSlack,
                    field: 'notifications.slackWebhookEnabled' as const,
                  },
                  {
                    title: 'Daily Performance Digest',
                    desc: 'Receive a 9:00 AM summary of resolution rate and CSAT.',
                    checked: notifDigest,
                    field: 'notifications.dailyDigest' as const,
                  },
                ].map((item) => (
                  <div key={item.field} className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <Switch
                      checked={item.checked}
                      onCheckedChange={(v) => setValue(item.field, v)}
                      ariaLabel={item.title}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <div className="flex justify-end">
            <Button type="submit">
              <Save className="h-4 w-4" />
              Save Configuration
            </Button>
          </div>
        </form>
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <CardTitle>Support Team & Role Access</CardTitle>
              </div>
              <CardDescription>Manage Admin and Support Agent accounts.</CardDescription>
            </div>
            <Button size="sm" onClick={() => setAddMemberOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Member
            </Button>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teamMembers.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar initials={member.avatarInitials} />
                      <div>
                        <p className="font-medium text-foreground">{member.name}</p>
                        <p className="text-xs text-muted-foreground">{member.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="capitalize text-xs font-medium">{member.role}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{member.department}</TableCell>
                  <TableCell>
                    <StatusBadge value={member.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleTeamMemberStatus(member.id)}
                      >
                        {member.status === 'active' ? 'Deactivate' : 'Activate'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setRemoveTarget(member)}
                        aria-label={`Remove ${member.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog
        open={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        title="Add Support Team Member"
        description="Provision access for a new Administrator or Support Agent."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={memberForm.handleSubmit(onAddMember)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tmName">Full Name</Label>
            <Input id="tmName" placeholder="e.g., Riya Verma" {...memberForm.register('name')} />
            {memberForm.formState.errors.name && (
              <p className="text-xs text-destructive">{memberForm.formState.errors.name.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tmEmail">Work Email</Label>
            <Input id="tmEmail" type="email" placeholder="riya@basketlane.ai" {...memberForm.register('email')} />
            {memberForm.formState.errors.email && (
              <p className="text-xs text-destructive">{memberForm.formState.errors.email.message}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tmRole">Role</Label>
              <Select id="tmRole" {...memberForm.register('role')}>
                <option value="agent">Support Agent</option>
                <option value="admin">Admin</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tmDept">Department</Label>
              <Input id="tmDept" {...memberForm.register('department')} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddMemberOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Member</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => removeTarget && removeTeamMember(removeTarget.id)}
        title={`Remove ${removeTarget?.name}?`}
        description="They will immediately lose access to the Basket Lane AI workspace."
        confirmLabel="Remove Member"
        destructive
      />
    </div>
  );
};
