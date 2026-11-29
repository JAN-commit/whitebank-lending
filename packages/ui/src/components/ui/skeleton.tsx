import * as React from 'react';
import { cn } from '../../lib/utils';

/** shadcn skeleton: a grey block shown while data loads. Hidden from screen readers; the caller announces loading. */
export function SkeletonBase({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span aria-hidden="true" className={cn('skel', className)} {...props} />;
}
