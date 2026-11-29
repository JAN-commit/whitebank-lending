import * as React from 'react';
import { cn } from '../../lib/utils';

export const CardRoot = ({ className, ...props }: React.HTMLAttributes<HTMLElement>) => (
  <section className={cn('min-w-0 rounded-md border border-border bg-background shadow-card', className)} {...props} />
);
export const CardHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex items-center justify-between gap-2.5 border-b border-border-soft px-4 py-3', className)} {...props} />
);
export const CardTitle = ({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => <h3 className={cn('text-sm font-extrabold', className)} {...props} />;
export const CardContent = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('px-4 py-3.5', className)} {...props} />;
