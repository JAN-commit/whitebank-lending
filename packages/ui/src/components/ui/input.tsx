import * as React from 'react';
import { cn } from '../../lib/utils';

const control = 'min-h-10 w-full rounded-sm border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-subtle focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:bg-hover disabled:text-muted-foreground aria-[invalid=true]:border-destructive';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, type = 'text', ...props }, ref) => (
  <input ref={ref} type={type} className={cn(control, className)} {...props} />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(control, 'min-h-[70px] resize-y', className)} {...props} />
));
Textarea.displayName = 'Textarea';
