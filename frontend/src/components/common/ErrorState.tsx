import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Unable to load data',
  message,
  onRetry,
}) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-10 text-center">
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-destructive/15 text-destructive">
      <AlertTriangle className="h-5 w-5" />
    </div>
    <h3 className="mt-3 text-sm font-semibold text-foreground">{title}</h3>
    <p className="mt-1 max-w-md text-xs text-muted-foreground">{message}</p>
    {onRetry && (
      <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
        <RotateCw className="h-3.5 w-3.5" />
        Retry
      </Button>
    )}
  </div>
);
