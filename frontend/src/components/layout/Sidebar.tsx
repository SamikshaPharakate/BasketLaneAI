import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  AlertOctagon,
  BarChart3,
  BookOpen,
  Bot,
  LayoutDashboard,
  MessageSquare,
  MessagesSquare,
  Package,
  RotateCcw,
  Settings,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react';
import { useAppStore } from '@/context/AppStoreContext';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onClose }) => {
  const { user } = useAuth();
  const { refunds, escalations, securityEvents } = useAppStore();

  const pendingRefunds = refunds.filter((r) => r.status === 'Pending Approval').length;
  const openEscalations = escalations.filter((e) => e.status === 'Open' || e.status === 'Reopened').length;
  const blockedSecurity = securityEvents.filter((s) => s.status === 'Blocked' || s.status === 'Flagged').length;

  const navGroups = [
    {
      label: 'Operations',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/chat', label: 'AI Support Chat', icon: MessageSquare },
        { to: '/conversations', label: 'Conversations', icon: MessagesSquare },
      ],
    },
    {
      label: 'Commerce & Approvals',
      items: [
        { to: '/orders', label: 'Orders', icon: Package },
        { to: '/refunds', label: 'Refunds', icon: RotateCcw, badge: pendingRefunds },
        { to: '/returns', label: 'Returns & Cancels', icon: Undo2 },
        { to: '/escalations', label: 'Escalations', icon: AlertOctagon, badge: openEscalations },
      ],
    },
    {
      label: 'Intelligence & Governance',
      items: [
        { to: '/knowledge-base', label: 'Knowledge Base', icon: BookOpen },
        { to: '/analytics', label: 'AI Analytics', icon: BarChart3 },
        ...(user?.role === 'admin' || !user
          ? [
              { to: '/security', label: 'Security Monitor', icon: ShieldCheck, badge: blockedSecurity },
              { to: '/settings', label: 'Settings & Team', icon: Settings },
            ]
          : []),
      ],
    },
  ];

  const content = (
    <div className="flex h-full w-64 flex-col bg-navy text-slate-100">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-brand to-violet-brand shadow-lg">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">Basket Lane AI</p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-indigo-300">Support Command</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-gradient-to-r from-indigo-brand to-violet-brand text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      )
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/5 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-200">AI Safety Guard</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Active
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Human approval enforced on all financial mutations.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
