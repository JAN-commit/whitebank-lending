'use client';
import * as React from 'react';
import { BadgeBase } from './components/ui/badge';
import { Button as ButtonBase } from './components/ui/button';
import { CardContent, CardHeader, CardRoot, CardTitle } from './components/ui/card';
import { Checkbox as CheckboxBase } from './components/ui/checkbox';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from './components/ui/dialog';
import { Input as InputBase, Textarea as TextareaBase } from './components/ui/input';
import { Select as SelectRoot, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { TabsList, TabsRoot, TabsTrigger } from './components/ui/tabs';
import { cn } from './lib/utils';
import { describeError } from './errors';
import { caretAfterGrouping, caretSkippingComma, groupPesosInput, slaText, STAGE, STATUS_META } from './format';
import type { Sla, Status } from './types';

/**
 * Facade over the shadcn primitives in `components/ui/` (ADR-003 R5). Apps import only from here, so the primitives can
 * change without touching pages. Props and variants match the hand-made components they replace.
 */
export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

export type Tone = 'gray' | 'blue' | 'amber' | 'green' | 'red' | 'violet' | 'dark';

export function Badge({ tone = 'gray', children, box }: { tone?: Tone; children: React.ReactNode; box?: boolean }) {
  return <BadgeBase tone={tone} box={!!box}>{children}</BadgeBase>;
}

export function StatusBadge({ status }: { status: Status }) {
  const m = STATUS_META[status];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

/** Prototype stage pill (Draft, Checks, Review, Approval, Offer, Booking, Pending checker, Disbursed, Declined). */
export function StagePill({ status }: { status: Status }) {
  const m = STAGE[status];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

/** "6h left" in green, "2h left" in amber, "3h over" in red; a dash when the status has no timer. */
export function SlaCell({ sla }: { sla: Sla | null | undefined }) {
  const t = slaText(sla);
  if (!sla || !t) return <span className="subtle">-</span>;
  return <span className={cx('sla', sla.state === 'BREACHED' ? 'bad' : sla.state === 'WARN' ? 'warn' : 'ok')} title={`Due ${new Date(sla.dueAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })} (${sla.targetHours}h target, ${sla.version})`}>{t}</span>;
}

export function Kpi({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return <div className="card kpi"><p>{label}</p><b>{value}</b>{sub && <small>{sub}</small>}</div>;
}

/** Underlined tabs with counts, as in the prototype. */
export function Tabs<K extends string>({ items, value, onChange }: { items: [K, string, number?][]; value: K; onChange: (k: K) => void }) {
  return (
    <TabsRoot value={value} onValueChange={(v) => onChange(v as K)}>
      <TabsList>
        {items.map(([k, label, n]) => (
          <TabsTrigger key={k} value={k}>
            {label}{n !== undefined && <span className="ml-1 rounded-full bg-muted px-1.5 font-mono text-[11px] font-semibold">{n}</span>}
          </TabsTrigger>
        ))}
      </TabsList>
    </TabsRoot>
  );
}

export function Grade({ g }: { g: string | null | undefined }) {
  return g ? <span className={cx('grade', g)}>{g}</span> : <span className="muted">-</span>;
}

export function Button({ variant = 'primary', size, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'accent' | 'ghost'; size?: 'sm' }) {
  return <ButtonBase variant={variant} size={size ?? 'default'} {...p} />;
}

export function Card({ title, tag, actions, children, className, flush }: { title?: React.ReactNode; tag?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; flush?: boolean }) {
  return (
    <CardRoot className={className}>
      {(title || actions || tag) && (
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {actions ?? (tag && <span className="text-[11.5px] text-muted-foreground">{tag}</span>)}
        </CardHeader>
      )}
      <CardContent className={cn(flush && 'p-0')}>{children}</CardContent>
    </CardRoot>
  );
}

/**
 * Label, control, hint and error. A `<label>` so a click on the text focuses the control inside it. `required` adds a
 * red asterisk (and "required" for screen readers); it is a cue only, the schema and the API do the checking.
 */
export function Field({ label, hint, error, required, children }: { label: string; hint?: React.ReactNode; error?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="mb-3 grid gap-[5px]">
      <span className="text-xs font-bold text-foreground">
        {label}
        {required && <><span className="text-destructive" aria-hidden="true"> *</span><span className="sr-only"> (required)</span></>}
      </span>
      {children}
      {hint && !error && <span className="text-[11.5px] text-muted-foreground">{hint}</span>}
      {error && <span className="text-xs font-semibold text-destructive" role="alert">{error}</span>}
    </label>
  );
}

/** Kept for old call sites; the facade controls carry their own styles. */
export const inputCls = '';

export const Input = InputBase;

/**
 * A peso text field that adds thousands commas as the user types ("600000" shows as "600,000"). Works with
 * `form.register`: the formatted text is what the form holds, and the peso schemas accept the commas.
 */
export const MoneyInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function MoneyInput({ onChange, onKeyDown, ...props }, ref) {
  return (
    <InputBase ref={ref} inputMode="decimal" autoComplete="off" {...props} onKeyDown={(e) => {
      const el = e.currentTarget;
      const to = caretSkippingComma(el.value, el.selectionStart ?? 0, el.selectionEnd ?? 0, e.key);
      if (to !== null) el.setSelectionRange(to, to);
      onKeyDown?.(e);
    }} onChange={(e) => {
      const el = e.target;
      const next = groupPesosInput(el.value);
      if (next !== el.value) {
        const caret = caretAfterGrouping(el.value, el.selectionStart ?? el.value.length, next);
        el.value = next;
        el.setSelectionRange(caret, caret);
      }
      onChange?.(e);
    }} />
  );
});
export const Textarea = TextareaBase;

/** Single-choice dropdown on Radix Select. `options` are [value, label] pairs; an empty value means nothing chosen. */
export function Select({ value, onValueChange, options, placeholder = 'Choose', disabled, invalid, id, className, 'aria-label': ariaLabel }: {
  value: string | undefined; onValueChange: (v: string) => void; options: [string, React.ReactNode][]; placeholder?: string;
  disabled?: boolean; invalid?: boolean; id?: string; className?: string; 'aria-label'?: string;
}) {
  return (
    <SelectRoot value={value || undefined} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger id={id} aria-invalid={invalid || undefined} aria-label={ariaLabel} className={className}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </SelectRoot>
  );
}

/** Checkbox with its label to the right, as in the consent list. */
export function Checkbox({ checked, onCheckedChange, label, disabled, id }: {
  checked: boolean; onCheckedChange: (v: boolean) => void; label: React.ReactNode; disabled?: boolean; id?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 py-2 text-[13px] leading-[1.45] [&+&]:border-t [&+&]:border-border">
      <CheckboxBase id={id} checked={checked} onCheckedChange={(v) => onCheckedChange(v === true)} disabled={disabled} />
      <span className="min-w-0 flex-1">{label}</span>
    </label>
  );
}

export function Banner({ tone = 'warn', title, children }: { tone?: 'warn' | 'bad' | 'ok' | 'info' | 'mc'; title?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className={cx('trig', tone !== 'warn' && tone)} role={tone === 'bad' ? 'alert' : undefined}>
      <div>{title && <b>{title} </b>}{children}</div>
    </div>
  );
}

/** Shows an API error as a plain-language title and message, plus field messages. No codes or HTTP statuses. */
export function ErrorBanner({ error }: { error: unknown }) {
  if (!error) return null;
  return <ProblemBanner problem={describeError(error)} />;
}

/** The banner part of a form error, as returned by `applyServerErrors` (field messages it could not place). */
export function ProblemBanner({ problem }: { problem: { title: string; message: string | null; fieldErrors: string[] } | null }) {
  if (!problem) return null;
  const { title, message, fieldErrors } = problem;
  return (
    <div className="trig bad" role="alert">
      <div>
        <b>{title}</b>
        {message && <div>{message}</div>}
        {fieldErrors.length > 0 && <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{fieldErrors.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      </div>
    </div>
  );
}

export function Kv({ items }: { items: [React.ReactNode, React.ReactNode][] }) {
  return (
    <dl className="kv">
      {items.map(([k, v], i) => (
        <div key={i} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>
      ))}
    </dl>
  );
}
/** Back-compat alias. */
export const Dl = Kv;

/** Label-over-value stack, used in summary cards. */
export function Stat({ items }: { items: [string, React.ReactNode][] }) {
  return <div className="stat">{items.map(([k, v]) => <div key={k}><div className="lbl">{k}</div><b>{v}</b></div>)}</div>;
}

/** Confirmation step before consequential actions. */
export function ConfirmDialog({ open, title, children, confirmLabel, danger, busy, onConfirm, onCancel }: {
  open: boolean; title: string; children: React.ReactNode; confirmLabel: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) onCancel(); }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <DialogBody>{children}</DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>{busy ? 'Working...' : confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SimTag() {
  return <span className="simtag">Simulated</span>;
}

export const initials = (name: string) => name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

export function PageHeader({ icon, title, desc, actions }: { icon: React.ReactNode; title: string; desc?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="ph">
      <div className="ttl">
        <div className="pic">{icon}</div>
        <div><h1>{title}</h1>{desc && <p className="d">{desc}</p>}</div>
      </div>
      {actions && <div className="acts">{actions}</div>}
    </div>
  );
}
