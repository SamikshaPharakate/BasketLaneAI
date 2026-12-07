import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: string;
  trendPositive?: boolean;
  icon: LucideIcon;
  tone?: 'indigo' | 'violet' | 'success' | 'warning' | 'error';
  onClick?: () => void;
}

const toneClasses: Record<NonNullable<StatCardProps['tone']>, string> = {
  indigo: 'bg-primary/10 text-primary',
  violet: 'bg-accent/10 text-accent',
  success: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  warning: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  error: 'bg-red-500/10 text-red-600 dark:text-red-400',
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  trend,
  trendPositive = true,
  icon: Icon,
  tone = 'indigo',
  onClick,
}) => (
  <Card
    onClick={onClick}
    className={cn(
      'p-5 transition-all',
      onClick && 'cursor-pointer hover:border-primary/40 hover:shadow-card'
    )}
  >
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">{value}</p>
      </div>
      <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl', toneClasses[tone])}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
    {(subtitle || trend) && (
      <div className="mt-3 flex items-center gap-2 text-xs">
        {trend && (
          <span
            className={cn(
              'font-semibold',
              trendPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
            )}
          >
            {trend}
          </span>
        )}
        {subtitle && <span className="text-muted-foreground">{subtitle}</span>}
      </div>
    )}
  </Card>
);
