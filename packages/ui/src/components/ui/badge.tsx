import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils';

/** Pill with a dot and its label (D3: color is never the only signal). Tones are the badge tokens in wb.css. */
export const badgeVariants = cva(
  "inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium before:size-1.5 before:rounded-full before:bg-current before:content-['']",
  {
    variants: {
      tone: {
        gray: 'bg-[var(--tone-gray-bg)] text-[var(--tone-gray-fg)]',
        blue: 'bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]',
        violet: 'bg-[var(--tone-violet-bg)] text-[var(--tone-violet-fg)]',
        amber: 'bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]',
        green: 'bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]',
        red: 'bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]',
        dark: 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
      },
      box: { true: 'rounded-[7px] border border-current/25', false: '' },
    },
    defaultVariants: { tone: 'gray', box: false },
  },
);

export function BadgeBase({ className, tone, box, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone, box }), className)} {...props} />;
}
