import React from 'react';
import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { useAppStore } from '@/context/AppStoreContext';
import { cn } from '@/lib/utils';

export const Toaster: React.FC = () => {
  const { toasts, dismissToast } = useAppStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((t) => {
        const Icon =
          t.variant === 'success'
            ? CheckCircle2
            : t.variant === 'error'
            ? ShieldAlert
            : t.variant === 'warning'
            ? AlertCircle
            : Info;

        return (
          <div
            key={t.id}
            className={cn(
              'flex items-start gap-3 rounded-xl border bg-card p-3.5 shadow-card transition-all',
              t.variant === 'success' && 'border-emerald-500/30',
              t.variant === 'error' && 'border-destructive/40',
              t.variant === 'warning' && 'border-amber-500/40',
              t.variant === 'info' && 'border-primary/30'
            )}
          >
            <Icon
              className={cn(
                'mt-0.5 h-4 w-4 shrink-0',
                t.variant === 'success' && 'text-emerald-600',
                t.variant === 'error' && 'text-destructive',
                t.variant === 'warning' && 'text-amber-500',
                t.variant === 'info' && 'text-primary'
              )}
            />
            <div className="flex-1 text-xs">
              <p className="font-semibold text-foreground">{t.title}</p>
              {t.description && <p className="mt-0.5 text-muted-foreground">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 text-muted-foreground hover:text-foreground"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
