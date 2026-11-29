import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as React from 'react';
import { cn } from '../../lib/utils';

export const TabsRoot = TabsPrimitive.Root;

export const TabsList = React.forwardRef<React.ElementRef<typeof TabsPrimitive.List>, React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>>(
  ({ className, ...props }, ref) => <TabsPrimitive.List ref={ref} className={cn('mb-3.5 flex gap-0.5 overflow-x-auto border-b border-border', className)} {...props} />,
);
TabsList.displayName = 'TabsList';

/** Underlined tab with a gold bar when active, as in the prototype. */
export const TabsTrigger = React.forwardRef<React.ElementRef<typeof TabsPrimitive.Trigger>, React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>>(
  ({ className, ...props }, ref) => (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn('-mb-px cursor-pointer whitespace-nowrap border-b-2 border-transparent bg-transparent px-[13px] py-[9px] font-bold text-muted-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 data-[state=active]:border-accent data-[state=active]:text-foreground', className)}
      {...props}
    />
  ),
);
TabsTrigger.displayName = 'TabsTrigger';
