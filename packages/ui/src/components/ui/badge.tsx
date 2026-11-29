import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils';

/** Pill with a dot, as in the prototype. */
export const badgeVariants = cva(
  "inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-[9px] py-0.5 text-[11.5px] font-bold before:size-1.5 before:rounded-full before:bg-current before:opacity-75 before:content-['']",
  {
    variants: {
      tone: {
        gray: 'bg-muted text-[var(--ink-700)]',
        blue: 'bg-[var(--blue-050)] text-[var(--blue-700)]',
        violet: 'bg-[var(--blue-050)] text-[var(--blue-700)]',
        amber: 'bg-gold-soft text-gold-text',
        green: 'bg-[var(--green-050)] text-[var(--green-700)]',
        red: 'bg-destructive-soft text-destructive',
        dark: 'bg-primary text-primary-foreground',
      },
      box: { true: 'rounded-[7px] border border-[var(--gold-200)]', false: '' },
    },
    defaultVariants: { tone: 'gray', box: false },
  },
);

export function BadgeBase({ className, tone, box, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone, box }), className)} {...props} />;
}
