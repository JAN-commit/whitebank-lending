'use client';
import * as React from 'react';
import { BadgeBase } from './components/ui/badge';
import { Button as ButtonBase } from './components/ui/button';
import { CardContent, CardHeader, CardRoot, CardTitle } from './components/ui/card';
import { Checkbox as CheckboxBase } from './components/ui/checkbox';
import { AlertDialog, AlertDialogBody, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './components/ui/alert-dialog';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './components/ui/dialog';
import { SkeletonBase } from './components/ui/skeleton';
import { ToasterBase, toast as toastBase } from './components/ui/sonner';
import { Input as InputBase, Textarea as TextareaBase } from './components/ui/input';
import { Select as SelectRoot, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from './components/ui/popover';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from './components/ui/command';
import { Check, ChevronDown } from 'lucide-react';
import { TabsList, TabsRoot, TabsTrigger } from './components/ui/tabs';
import { cn } from './lib/utils';
import { Icon } from './icons';
import { describeError } from './errors';
import { applyTheme, currentTheme, storeTheme, type Theme } from './theme';
import { caretAfterGrouping, caretSkippingComma, groupPesosInput, php, slaText, STAGE, STATUS_META } from './format';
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
            {label}{n !== undefined && <span className="ml-1 rounded-full bg-muted px-1.5 font-mono text-xs font-semibold">{n}</span>}
          </TabsTrigger>
        ))}
      </TabsList>
    </TabsRoot>
  );
}

export function Grade({ g }: { g: string | null | undefined }) {
  return g ? <span className={cx('grade', g)}>{g}</span> : <span className="muted">-</span>;
}

export function Button({ variant = 'primary', size, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'accent' | 'ghost'; size?: 'sm'; ref?: React.Ref<HTMLButtonElement> }) {
  return <ButtonBase variant={variant} size={size ?? 'default'} {...p} />;
}

export function Card({ title, tag, actions, children, className, flush }: { title?: React.ReactNode; tag?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; flush?: boolean }) {
  return (
    <CardRoot className={className}>
      {(title || actions || tag) && (
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {actions ?? (tag && <span className="text-xs text-muted-foreground">{tag}</span>)}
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
    // content-start: in a row of fields, a taller neighbour (a two-line error) must not stretch this one and move its box.
    <label className="mb-4 grid content-start gap-1.5">
      <span className="text-[13px] font-semibold text-foreground">
        {label}
        {required && <><span className="text-destructive" aria-hidden="true"> *</span><span className="sr-only"> (required)</span></>}
      </span>
      {children}
      {hint && !error && <span className="text-xs text-muted-foreground">{hint}</span>}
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
  // '' (not undefined) keeps it controlled, so clearing the value shows the placeholder again instead of the old label.
  return (
    <SelectRoot value={value ?? ''} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger id={id} aria-invalid={invalid || undefined} aria-label={ariaLabel} className={className}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </SelectRoot>
  );
}

/** One choice in a `Combobox`: value, what the list shows, and the item `filter` reads (searchable-customer-picker D3). */
export type ComboboxOption<T> = [value: string, label: React.ReactNode, item: T];

export interface ComboboxProps<T> {
  value: string | undefined; onValueChange: (v: string) => void;
  /** Shown in this order; filtering keeps it, so a sorted list stays sorted. */
  options: ComboboxOption<T>[];
  /** Our own match rule (D2): cmdk's fuzzy scorer is off, so it never reorders or matches loose letters. */
  filter: (item: T, query: string) => boolean;
  placeholder?: string; searchPlaceholder?: string;
  /** What the list says when nothing matches; gets the trimmed search text. */
  emptyText?: (query: string) => React.ReactNode;
  disabled?: boolean; invalid?: boolean; id?: string; className?: string; 'aria-label'?: string;
}

/**
 * Select with a search box (spec assisted-application-stepper "Search the customer list"). Looks like `Select`.
 * Opening moves focus into the search box; arrows move, Enter picks, Escape closes and keeps the old choice
 * (cmdk and Radix Popover). The search text resets on close. Disabled means the list cannot open.
 */
export function Combobox<T>({ value, onValueChange, options, filter, placeholder = 'Choose', searchPlaceholder = 'Search', emptyText, disabled, invalid, id, className, 'aria-label': ariaLabel }: ComboboxProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const listId = React.useId();
  const shown = options.filter(([, , item]) => filter(item, query));
  const selected = options.find(([v]) => v === value);
  const setOpenAndReset = (o: boolean) => { setOpen(o); if (!o) setQuery(''); };
  return (
    <Popover open={open} onOpenChange={setOpenAndReset}>
      <PopoverTrigger asChild>
        <button type="button" id={id} role="combobox" aria-expanded={open} aria-controls={listId} aria-haspopup="listbox" aria-label={ariaLabel} aria-invalid={invalid || undefined} disabled={disabled}
          className={cn('flex min-h-10 w-full items-center justify-between gap-2 rounded-sm border border-input bg-background px-3 py-2 text-left text-sm text-foreground disabled:bg-hover disabled:text-muted-foreground aria-[invalid=true]:border-destructive', className)}>
          <span className={cn('truncate', !selected && 'text-subtle')}>{selected ? selected[1] : placeholder}</span>
          <ChevronDown className="size-4 shrink-0 opacity-60" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent id={listId} className="p-0">
        <Command shouldFilter={false} label={ariaLabel}>
          <CommandInput value={query} onValueChange={setQuery} placeholder={searchPlaceholder} aria-label={searchPlaceholder} maxLength={100} />
          <CommandList>
            <CommandEmpty>{emptyText ? emptyText(query.trim()) : 'No match'}</CommandEmpty>
            {shown.map(([v, label]) => (
              <CommandItem key={v} value={v} onSelect={() => { onValueChange(v); setOpenAndReset(false); }}>
                <span className="absolute left-2 flex size-4 items-center justify-center">{v === value && <Check className="size-3.5" aria-hidden />}</span>
                {label}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Search field with a magnifier and a clear button (spec case-list-search). `label` is read to screen readers; the
 * visible placeholder says what can be searched. Escape clears it.
 */
export function SearchInput({ value, onChange, label, placeholder, maxLength = 100, busy }: {
  value: string; onChange: (v: string) => void; label: string; placeholder?: string; maxLength?: number; busy?: boolean;
}) {
  return (
    <div className="search" role="search">
      <Icon.search />
      <InputBase type="search" className="pl-9 pr-10" value={value} aria-label={label} placeholder={placeholder ?? label} maxLength={maxLength} autoComplete="off"
        aria-busy={busy || undefined} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange(''); } }} />
      {value && <button type="button" className="search-x" aria-label="Clear search" onClick={() => onChange('')}><Icon.x /></button>}
    </div>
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
        {fieldErrors.length > 0 && <ul className="mt-1 mb-0 pl-[18px]">{fieldErrors.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      </div>
    </div>
  );
}

/**
 * Label-and-value list: each label sits above its value, in a grid with as many columns as fit, so the eye never has to
 * jump across a wide card (Andrei's review). `tight` packs more columns, for dialogs and small cards.
 */
export function Kv({ items, tight }: { items: [React.ReactNode, React.ReactNode][]; tight?: boolean }) {
  return (
    <dl className={tight ? 'kv tight' : 'kv'}>
      {items.map(([k, v], i) => (
        <div key={i} className="kv-i"><dt>{k}</dt><dd>{v}</dd></div>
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

/** Set by `PanelDialog`: a `ConfirmDialog` inside it calls this with +1 on open and -1 on close. Null outside a panel. */
const PanelConfirmContext = React.createContext<((delta: number) => void) | null>(null);

/**
 * Confirm step before every irreversible action (spec staff-screen-feedback "Confirm dialog with a summary"). `summary`
 * rows name the applicant, the amount and the outcome. Nothing is sent until Confirm; Cancel, Escape and closing send
 * nothing. It is always its own modal. Inside a `PanelDialog` the panel is hidden while it is open, so only one dialog
 * shows; the panel stays mounted and keeps what was typed, and shows again on Cancel, Escape or a refused request.
 * Focus moves into it and returns to the button that opened it.
 */
export function ConfirmDialog({ open, title, children, summary, confirmLabel, cancelLabel = 'Cancel', description = 'Check the details below. Nothing is sent until you confirm.', danger, busy, onConfirm, onCancel }: {
  open: boolean; title: string; children?: React.ReactNode; summary?: [string, React.ReactNode][]; confirmLabel: string; cancelLabel?: string; description?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  // Dialogs open from code (after form validation), not from a Radix trigger, so remember what had focus and give it
  // back on close (spec staff-screen-feedback "Dialog focus"). Without this, focus falls to the page body.
  const opener = React.useRef<HTMLElement | null>(null);
  // Layout effect: runs before Radix moves focus into the dialog (its focus scope uses a passive effect).
  React.useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) opener.current = document.activeElement;
  }, [open]);
  // Tell the enclosing panel (if any) to hide while this is open. Layout effect, so the panel is shown again before
  // Radix returns focus to the opener on close.
  const panelConfirming = React.useContext(PanelConfirmContext);
  React.useLayoutEffect(() => {
    if (!open || !panelConfirming) return;
    panelConfirming(1);
    return () => panelConfirming(-1);
  }, [open, panelConfirming]);
  const body = (
    <>
      {summary && summary.length > 0 && (
        <div className={children ? 'mb-3.5' : undefined}><Kv tight items={summary} /></div>
      )}
      {children}
    </>
  );
  const confirm = (
    <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy} aria-busy={busy || undefined}>{busy ? 'Working...' : confirmLabel}</Button>
  );
  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o && !busy) onCancel(); }}>
      <AlertDialogContent onCloseAutoFocus={(e) => { if (opener.current?.isConnected) { e.preventDefault(); opener.current.focus(); } }}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogBody>{body}</AlertDialogBody>
        <AlertDialogFooter>
          <AlertDialogCancel asChild><Button variant="secondary" disabled={busy}>{cancelLabel}</Button></AlertDialogCancel>
          {confirm}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** A read-only dialog (for example a document preview). Closes on Close, Escape or a click outside; sends nothing. */
export function ViewDialog({ open, title, children, onClose }: { open: boolean; title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <DialogBody>{children}</DialogBody>
        <DialogFooter><Button variant="secondary" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * A larger dialog that holds a whole form (case actions opened from the page header). Closes on Escape, the close
 * button or a click outside. While a `ConfirmDialog` inside it is open, the panel and its backdrop are hidden
 * (opacity 0, no pointer events) so the two never overlap; it stays mounted, so what was typed is kept and the
 * button that opened the confirmation can take focus back. Escape and clicks reach only the confirmation.
 */
export function PanelDialog({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const [confirms, setConfirms] = React.useState(0);
  const track = React.useCallback((delta: number) => setConfirms((c) => Math.max(0, c + delta)), []);
  const hidden = confirms > 0 ? 'opacity-0 pointer-events-none' : undefined;
  return (
    <PanelConfirmContext.Provider value={track}>
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined} overlayClassName={hidden} className={cn('panel-dialog w-[min(640px,calc(100vw-32px))]', hidden)}>
        <DialogHeader className="flex items-center justify-between gap-3 border-b border-border-soft pb-3">
          <DialogTitle>{title}</DialogTitle>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">Close</Button>
        </DialogHeader>
        <DialogBody className="panel-body py-4">
          {children}
        </DialogBody>
      </DialogContent>
    </Dialog>
    </PanelConfirmContext.Provider>
  );
}

/** What a result modal shows (`outcomeSummary` in action-text builds it for case actions). */
export interface ResultOutcome { title: string; description?: string; rows: [string, string][] }

// One host per app (D4): the action component that calls `showResult` often unmounts as the case moves on, so the
// modal's state lives here, like the toaster's.
let resultListener: ((o: ResultOutcome) => void) | null = null;

/** Opens the result modal after a confirmed case action succeeds. Replaces the success toast. */
export function showResult(outcome: ResultOutcome) {
  resultListener?.(outcome);
}

/**
 * Result modal host; the back office layout renders it once next to `Toaster` (spec staff-screen-feedback "Result
 * modal after a confirmed case action"). Done, Escape or a click outside close it and send nothing. No button opened
 * it and the action's button is usually gone, so on close focus goes to the page heading (spec "Focus after a dialog
 * with no opener").
 */
export function ResultHost() {
  const [outcome, setOutcome] = React.useState<ResultOutcome | null>(null);
  React.useEffect(() => {
    resultListener = setOutcome;
    return () => { if (resultListener === setOutcome) resultListener = null; };
  }, []);
  const close = () => setOutcome(null);
  return (
    <Dialog open={!!outcome} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent
        onCloseAutoFocus={(e) => { const h = document.querySelector<HTMLElement>('main h1'); if (h) { e.preventDefault(); h.focus(); } }}
        className="result-dialog">
        <DialogHeader>
          <div className="result-head">
            <span className="result-icon" aria-hidden="true"><Icon.check /></span>
            <DialogTitle>{outcome?.title}</DialogTitle>
          </div>
          {outcome?.description && <DialogDescription className="muted mt-1.5 mb-0 text-sm">{outcome.description}</DialogDescription>}
        </DialogHeader>
        <DialogBody>{outcome && outcome.rows.length > 0 && <Kv tight items={outcome.rows} />}</DialogBody>
        <DialogFooter><Button onClick={close}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Toast host; each app layout renders it once. */
export const Toaster = ToasterBase;

/**
 * Outcome toasts (spec staff-screen-feedback "Toast for every action outcome"). Pass plain text only; the error
 * title comes from `describeError`, never a raw code.
 */
export const toast = {
  success: (title: string, description?: string) => toastBase.success(title, description ? { description } : undefined),
  error: (error: unknown) => { const d = describeError(error); toastBase.error(d.title, d.message ? { description: d.message } : undefined); },
};

/** Loading placeholder rows. `label` is read to screen readers while the blocks are hidden from them. */
export function Skeleton({ rows = 4, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="skel-list">
      <span className="sr-only">{label}...</span>
      {Array.from({ length: rows }, (_, i) => <SkeletonBase key={i} className="h-3.5" style={{ width: `${92 - (i % 3) * 18}%` }} />)}
    </div>
  );
}

/** Nothing to show (spec staff-screen-feedback "Empty queue"). */
export function EmptyState({ title, children, icon, action }: { title: string; children?: React.ReactNode; icon?: React.ReactNode; action?: React.ReactNode }) {
  return <div className="state" role="status">{icon}<b>{title}</b>{children && <p>{children}</p>}{action && <div className="state-act">{action}</div>}</div>;
}

/** Load failed (spec staff-screen-feedback "API unreachable"): plain title, explanation and a retry button. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const d = describeError(error);
  return (
    <div className="state err" role="alert">
      <b>{d.title}</b>
      {d.message && <p>{d.message}</p>}
      {onRetry && <div className="state-act"><Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button></div>}
    </div>
  );
}

/**
 * One switch for every list: error (with retry), then loading, then empty, then the rows (spec staff-screen-feedback
 * "Loading, empty and error states on lists and case detail").
 */
export function ListState({ loading, error, onRetry, empty, emptyHint, emptyAction, children }: {
  loading: boolean; error: unknown; onRetry?: () => void; empty: string | false; emptyHint?: React.ReactNode; emptyAction?: React.ReactNode; children: React.ReactNode;
}) {
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (loading) return <Skeleton rows={5} label="Loading the list" />;
  if (empty) return <EmptyState title={empty} action={emptyAction}>{emptyHint}</EmptyState>;
  return <>{children}</>;
}

/**
 * Step indicator for a multi-step form (spec assisted-application-stepper): done steps show a tick, the current one is
 * marked `aria-current="step"` and the label says "Step n of m" to screen readers. With `onOpen`, every step that
 * `canOpen` allows (done or current, polish-ui-production D6) is a button that opens it; later steps stay plain items,
 * so Next is the only way forward. `disabled` blocks the buttons while the form is busy.
 */
export function Stepper({ steps, current, canOpen, onOpen, disabled }: {
  steps: string[]; current: number; canOpen?: (i: number) => boolean; onOpen?: (i: number) => void; disabled?: boolean;
}) {
  return (
    <ol className="stepper" aria-label={`Step ${current + 1} of ${steps.length}`}>
      {steps.map((s, i) => {
        const body = <><span className="n" aria-hidden="true">{i < current ? '✓' : i + 1}</span><span className="t">{s}</span>{i < current && <span className="sr-only"> (done)</span>}</>;
        return (
          <li key={s} className={cx(i < current && 'done', i === current && 'cur')} aria-current={i === current ? 'step' : undefined}>
            {onOpen && (canOpen ? canOpen(i) : i <= current)
              ? <button type="button" className="step-i" disabled={disabled} onClick={() => onOpen(i)}>{body}</button>
              : <span className="step-i">{body}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Light and dark switch (spec ui-theme, D5). Its accessible name says which theme it switches to; the icon is drawn by
 * CSS from the page theme, so it is right before this runs. If storage is blocked the page still switches (no error).
 */
export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = React.useState<Theme | null>(null);
  // Read after mount: the server does not know the theme, so the first render must match it.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the page theme after hydration
  React.useEffect(() => { setTheme(currentTheme()); }, []);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  const label = `Switch to ${next} theme`;
  const toggle = () => {
    const to: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(to);
    storeTheme(to);
    setTheme(to);
  };
  return (
    <button type="button" className={cx('wb-theme', className)} aria-label={label} title={label} onClick={toggle}>
      <span className="i-moon" aria-hidden="true"><Icon.moon /></span>
      <span className="i-sun" aria-hidden="true"><Icon.sun /></span>
    </button>
  );
}

/** Read-only note shown where a hidden action would be (spec permission-aware-actions). */
export function Note({ children }: { children: React.ReactNode }) {
  return <div className="note" role="note">{children}</div>;
}

/** A peso amount in the money face (tabular figures). */
export function Money({ c }: { c: number | null | undefined }) {
  return <span className="money">{php(c)}</span>;
}

export function SimTag() {
  return <span className="simtag">Simulated</span>;
}

export const initials = (name: string) => name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

/**
 * Page header (spec staff-screen-layout "One title and one primary action per screen"): one title, an optional
 * one-line description, and the page's actions on the right. Give it at most one primary-styled action (`btn acc` or a
 * primary Button); anything else is secondary or ghost, so it reads quieter.
 */
export function PageHeader({ icon, title, desc, actions }: { icon?: React.ReactNode; title: string; desc?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="ph">
      <div className="ttl">
        {icon && <div className="pic" aria-hidden="true">{icon}</div>}
        <div className="min-w-0"><h1>{title}</h1>{desc && <p className="d">{desc}</p>}</div>
      </div>
      {actions && <div className="acts">{actions}</div>}
    </div>
  );
}
