'use client';
/**
 * The one entry point apps use for forms (ADR-003 R6, design D6): one copy of react-hook-form and Zod, from here.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useState, type ReactNode } from 'react';
import { useForm, type FieldValues, type Resolver, type UseFormProps, type UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import { applyServerErrors, type SetsFieldErrors } from './form-errors';
import { ConfirmDialog, ProblemBanner } from './ui';

export { Controller, FormProvider, useForm, useFormContext, useWatch } from 'react-hook-form';
export type { FieldValues, SubmitHandler, UseFormReturn } from 'react-hook-form';
export { z } from 'zod';
export { Form, FormField, FormMessage, useFieldError } from './components/ui/form';
export { applyServerErrors };

export type FormProblem = ReturnType<typeof applyServerErrors>;

/**
 * Banner state for one form: `fail(error)` puts API field errors on the form's fields (`fieldMap` renames API fields)
 * and keeps the rest for `<ProblemBanner problem={problem} />`; `clear()` empties it before a new request.
 */
export function useServerErrors(form: SetsFieldErrors, fieldMap: Record<string, string> = {}) {
  const [problem, setProblem] = useState<FormProblem>(null);
  const clear = useCallback(() => setProblem(null), []);
  const fail = (error: unknown) => setProblem(applyServerErrors(form, error, fieldMap));
  return { problem, clear, fail };
}

/**
 * react-hook-form wired to a Zod schema. Fields are checked on submit, then again on each change once a field is
 * invalid; `handleSubmit` never calls the API while any field is invalid (spec staff-form-validation). The value types
 * come from the schema only (`NoInfer`), so a default like `'APPROVE'` cannot widen an enum field to `string`.
 */
export function useZodForm<TIn extends FieldValues, TOut extends FieldValues>(
  schema: z.ZodType<TOut, TIn>,
  options: Omit<UseFormProps<NoInfer<TIn>, unknown, NoInfer<TOut>>, 'resolver'> = {},
) {
  const form = useForm<TIn, unknown, TOut>({ mode: 'onSubmit', reValidateMode: 'onChange', shouldFocusError: true, ...options, resolver: zodResolver(schema) });
  // Facade controls such as Select take no ref, so react-hook-form cannot focus them; always bring the first error into view.
  const handleSubmit: typeof form.handleSubmit = (onValid, onInvalid) =>
    form.handleSubmit(onValid, (errors, event) => { focusFirstInvalid(); return onInvalid?.(errors, event); });
  return { ...form, handleSubmit };
}

/**
 * After a failed submit, scroll the first invalid field (or form-level error) into view and focus it, inside an open
 * dialog first. Without this, an error at the top of a long form is invisible to someone who clicked Submit at the bottom.
 */
export function focusFirstInvalid() {
  if (typeof window === 'undefined') return;
  requestAnimationFrame(() => {
    const pick = (root: ParentNode) => root.querySelector<HTMLElement>('[aria-invalid="true"], [data-form-error]');
    const dialog = document.querySelector('[role="dialog"]');
    const el = (dialog && pick(dialog)) || pick(document);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.focus({ preventScroll: true });
  });
}

/**
 * A resolver whose Zod schema depends on state (for example the product chosen). Pass that state as react-hook-form's
 * `context` option: it is refreshed on every render and handed to the resolver at validation time, so no ref is needed.
 */
export function contextZodResolver<TIn extends FieldValues, TOut extends FieldValues, TCtx>(build: (ctx: TCtx) => z.ZodType<TOut, TIn>): Resolver<TIn, TCtx, TOut> {
  return (values, context, options) => zodResolver(build(context as TCtx))(values, context, options);
}

/**
 * A confirm dialog that holds one small form (a note, a reason, an amount). The confirm button validates first, so an
 * invalid form never calls `send`; an error thrown by `send` lands on the fields or in the dialog's banner. Render it
 * only while open, with a `key` per opening, so each opening starts from `defaultValues`. The schema may be built per
 * render (limits from the record): react-hook-form reads the latest resolver on every render.
 */
export function FormDialog<TIn extends FieldValues, TOut extends FieldValues>({ schema, defaultValues, title, confirmLabel, danger, fieldMap, send, onCancel, children }: {
  schema: z.ZodType<TOut, TIn>; defaultValues: NoInfer<TIn>; title: string; confirmLabel: string; danger?: boolean;
  fieldMap?: Record<string, string>; send: (values: NoInfer<TOut>) => Promise<unknown>; onCancel: () => void;
  children: (form: UseFormReturn<NoInfer<TIn>, unknown, NoInfer<TOut>>) => ReactNode;
}) {
  const form = useZodForm(schema, { defaultValues: defaultValues as UseFormProps<TIn, unknown, TOut>['defaultValues'] });
  const { problem, clear, fail } = useServerErrors(form, fieldMap);
  const [busy, setBusy] = useState(false);
  const confirm = form.handleSubmit(async (v) => {
    setBusy(true);
    clear();
    try { await send(v); } catch (e) { fail(e); } finally { setBusy(false); }
  });
  return (
    <ConfirmDialog open title={title} confirmLabel={confirmLabel} danger={danger} busy={busy} onConfirm={() => void confirm()} onCancel={onCancel}>
      <ProblemBanner problem={problem} />
      {children(form)}
    </ConfirmDialog>
  );
}
