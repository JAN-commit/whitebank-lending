import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as React from 'react';
import { cn } from '../../lib/utils';

export const TabsRoot = TabsPrimitive.Root;

export const TabsList = React.forwardRef<React.ElementRef<typeof TabsPrimitive.List>, React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>>(
  ({ className, ...props }, ref) => <TabsPrimitive.List ref={ref} className={cn('mb-3.5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', className)} {...props} />,
);
TabsList.displayName = 'TabsList';

/** Underlined tab with a gold bar when active. No box: keyboard focus shows as an underline on the label (revamp-ui). */
export const TabsTrigger = React.forwardRef<React.ElementRef<typeof TabsPrimitive.Trigger>, React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>>(
  ({ className, ...props }, ref) => (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn('-mb-px cursor-pointer whitespace-nowrap rounded-none border-0 border-b-2 border-transparent bg-transparent px-3 py-2.5 font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:shadow-none focus-visible:outline-none focus-visible:text-foreground focus-visible:underline focus-visible:underline-offset-4 data-[state=active]:border-b-accent data-[state=active]:text-foreground', className)}
      {...props}
    />
  ),
);
TabsTrigger.displayName = 'TabsTrigger';
