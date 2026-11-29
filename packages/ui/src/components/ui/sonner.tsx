'use client';
import { Toaster as Sonner, toast } from 'sonner';

/** shadcn toaster on sonner. Toasts are announced politely to screen readers and styled with the WhiteBank tokens. */
export function ToasterBase() {
  return (
    <Sonner
      position="top-right"
      closeButton
      toastOptions={{
        style: { fontFamily: 'var(--font)', fontSize: 13, borderRadius: 'var(--r-md)', border: '1px solid var(--border)', color: 'var(--text-strong)', background: 'var(--surface)', boxShadow: 'var(--shadow-lg)' },
        classNames: { error: 'wb-toast-err', success: 'wb-toast-ok' },
      }}
    />
  );
}
export { toast };
