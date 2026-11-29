import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as React from 'react';
import { cn } from '../../lib/utils';

export const TabsRoot = TabsPrimitive.Root;

export const TabsList = React.forwardRef<React.ElementRef<typeof TabsPrimitive.List>, React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>>(
  ({ className, ...props }, ref) => <TabsPrimitive.List ref={ref} className={cn('mb-3.5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', className)} {...props} />,
);
TabsList.displayName = 'TabsList';

/** Underlined tab with an accent bar when active; keyboard focus shows the accent ring like every control (spec ui-theme). */
export const TabsTrigger = React.forwardRef<React.ElementRef<typeof TabsPrimitive.Trigger>, React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>>(
  ({ className, ...props }, ref) => (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn('-mb-px cursor-pointer whitespace-nowrap rounded-none border-0 border-b-2 border-transparent bg-transparent px-3 py-2.5 font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-offset-[-2px] data-[state=active]:border-b-accent data-[state=active]:text-foreground data-[state=active]:font-semibold', className)}
      {...props}
    />
  ),
);
TabsTrigger.displayName = 'TabsTrigger';
