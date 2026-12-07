import React from 'react';
import { cn } from '@/lib/utils';

interface AvatarProps {
  initials: string;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({ initials, className }) => (
  <div
    className={cn(
      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary',
      className
    )}
  >
    {initials}
  </div>
);
