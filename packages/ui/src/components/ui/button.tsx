import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils';

/** shadcn button. Variants match the prototype: ink primary, white secondary, gold accent, red-outline danger. */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sm border font-bold no-underline cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:bg-muted disabled:border-disabled disabled:text-subtle',
  {
    variants: {
      variant: {
        primary: 'bg-primary border-primary text-primary-foreground hover:bg-primary-hover',
        secondary: 'bg-background border-input text-foreground hover:bg-hover',
        accent: 'bg-accent border-accent text-accent-foreground hover:bg-accent-hover',
        danger: 'bg-background border-destructive-border text-destructive hover:bg-destructive-soft',
        ghost: 'bg-transparent border-transparent text-muted-foreground hover:text-foreground',
      },
      size: { default: 'min-h-10 px-4 py-2 text-sm', sm: 'min-h-8 px-3 py-1 text-[13px]' },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, type, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} type={asChild ? undefined : (type ?? 'button')} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = 'Button';
