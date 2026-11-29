import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import * as React from 'react';
import { cn } from '../../lib/utils';

/**
 * shadcn alert dialog for confirm and irreversible steps (revamp-ui D6). Radix keeps focus inside while open, closes on
 * Escape, puts first focus on Cancel and returns focus to the button that opened it. A click on the overlay does not
 * close it, so an irreversible action is never confirmed or dismissed by accident.
 */
export const AlertDialog = AlertDialogPrimitive.Root;
export const AlertDialogCancel = AlertDialogPrimitive.Cancel;
export const AlertDialogTitle = React.forwardRef<React.ElementRef<typeof AlertDialogPrimitive.Title>, React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Title>>(
  ({ className, ...props }, ref) => <AlertDialogPrimitive.Title ref={ref} className={cn('text-[17px] font-semibold text-foreground', className)} {...props} />,
);
AlertDialogTitle.displayName = 'AlertDialogTitle';
export const AlertDialogDescription = React.forwardRef<React.ElementRef<typeof AlertDialogPrimitive.Description>, React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Description>>(
  ({ className, ...props }, ref) => <AlertDialogPrimitive.Description ref={ref} className={cn('mt-1 text-[13px] text-muted-foreground', className)} {...props} />,
);
AlertDialogDescription.displayName = 'AlertDialogDescription';

export const AlertDialogContent = React.forwardRef<React.ElementRef<typeof AlertDialogPrimitive.Content>, React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Content>>(
  ({ className, children, ...props }, ref) => (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-overlay" />
      <AlertDialogPrimitive.Content
        ref={ref}
        className={cn('fixed left-1/2 top-1/2 z-[95] max-h-[90vh] w-[min(520px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-md border border-border bg-background shadow-lg focus:outline-none', className)}
        {...props}
      >
        {children}
      </AlertDialogPrimitive.Content>
    </AlertDialogPrimitive.Portal>
  ),
);
AlertDialogContent.displayName = 'AlertDialogContent';

export const AlertDialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('px-5 pb-2 pt-5', className)} {...props} />;
export const AlertDialogBody = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('px-5 py-2 text-[13.5px]', className)} {...props} />;
export const AlertDialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('mt-2 flex flex-wrap justify-end gap-2 border-t border-border-soft px-5 pb-4 pt-3', className)} {...props} />
);
