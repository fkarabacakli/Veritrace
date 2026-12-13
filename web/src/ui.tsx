import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, Inbox } from 'lucide-react'
import { PRIORITIES, STATUS_LABEL, type Priority } from './api'
import { cn } from './lib/utils'
import { Badge as UiBadge } from './components/ui/badge'
import { Button } from './components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from './components/ui/dialog'
import { Select } from './components/ui/input'

/** 1 epic, 2 epics */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

type Tone = 'neutral' | 'success' | 'danger' | 'warning' | 'brand' | 'outline'
const TONE: Record<string, Tone> = {
  Verified: 'success', Passed: 'success', Completed: 'success',
  Failed: 'danger',
  WaitingForTests: 'warning', NotRun: 'warning',
  Active: 'brand', Manager: 'brand',
  Planned: 'neutral', Analyst: 'neutral', QA: 'neutral', Archived: 'neutral',
}

/** Status, state or role. Always a dot plus text, never colour alone. */
export function Badge({ value, className }: { value: string; className?: string }) {
  const tone = TONE[value] ?? 'neutral'
  return (
    <UiBadge tone={tone} className={className}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {STATUS_LABEL[value] ?? value}
    </UiBadge>
  )
}

/** Priority as signal bars plus text (Linear-style). */
export function PriorityLabel({ value }: { value: Priority }) {
  const level = PRIORITIES.indexOf(value) + 1
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs', value === 'Critical' ? 'text-danger' : 'text-muted-foreground')}>
      <svg aria-hidden width="14" height="14" viewBox="0 0 14 14">
        {[0, 1, 2, 3].map(i => (
          <rect key={i} x={1 + i * 3.4} y={10 - i * 2.6} width="2.4" height={3 + i * 2.6} rx="0.6"
            className={i < level ? 'fill-current' : 'fill-current opacity-25'} />
        ))}
      </svg>
      <span className={value === 'Critical' ? 'font-medium' : 'text-foreground/80'}>{value}</span>
    </span>
  )
}

export function PrioritySelect({ value, onChange, disabled, label = 'Priority', className }:
  { value: Priority; onChange: (p: Priority) => void; disabled?: boolean; label?: string; className?: string }) {
  return (
    <Select aria-label={label} value={value} disabled={disabled} className={className} onChange={e => onChange(e.target.value as Priority)}>
      {PRIORITIES.map(p => <option key={p}>{p}</option>)}
    </Select>
  )
}

export function ErrorNote({ error, className }: { error: string | null | undefined; className?: string }) {
  return error ? <p className={cn('mt-2 text-sm text-danger', className)} role="alert">{error}</p> : null
}

/** Runs an async action and keeps its error for display. */
export function useAction() {
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    try { setError(null); await fn(); return true } catch (e) { setError((e as Error).message); return false }
  }
  return { error, run, setError }
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={cn('grid gap-1.5', className)}>
      <span className="text-xs font-medium">{label}</span>
      {children}
      {hint && !error && <span className="text-xs text-muted-foreground">{hint}</span>}
      {error && <span className="text-xs text-danger" role="alert">{error}</span>}
    </label>
  )
}

export function PageHeader({ title, description, actions, back, badges }:
  { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { to: string; label: string }; badges?: ReactNode }) {
  return (
    <div className="mb-6">
      {back && (
        <Link to={back.to} className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-3.5" />{back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
            {badges}
          </div>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}

export function EmptyState({ title, children, action, icon: Icon = Inbox, className }:
  { title: string; children?: ReactNode; action?: ReactNode; icon?: typeof Inbox; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center', className)}>
      <div className="mb-3 grid size-9 place-items-center rounded-md border bg-muted/50"><Icon className="size-4 text-muted-foreground" /></div>
      <p className="text-sm font-medium">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Skeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div aria-busy="true" aria-label="Loading" className={cn('space-y-3', className)}>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-4 animate-pulse rounded bg-muted" style={{ width: `${92 - i * 14}%` }} />)}
    </div>
  )
}

/** Asks before a destructive action, in a dialog. */
export function ConfirmButton({ label, title, description, confirmLabel = 'Delete', onConfirm, trigger }:
  { label: string; title?: string; description?: string; confirmLabel?: string; onConfirm: () => void | Promise<unknown>; trigger?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button variant="ghost-destructive" size="sm">{label}</Button>}</DialogTrigger>
      <DialogContent title={title ?? `${label}?`} description={description ?? 'This cannot be undone.'}>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="destructive" disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm() } finally { setBusy(false); setOpen(false) } }}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Segmented bar for verified / failed / waiting, with a text legend (colour is never the only signal). */
export function SummaryBar({ s, compact }: { s: { total: number; verified: number; failed: number; waiting: number }; compact?: boolean }) {
  const pct = (n: number) => (s.total ? (n / s.total) * 100 : 0)
  return (
    <div>
      <div className="flex h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${s.verified} verified, ${s.failed} failed, ${s.waiting} waiting for tests`}>
        <span className="bg-success transition-all" style={{ width: pct(s.verified) + '%' }} />
        <span className="bg-danger transition-all" style={{ width: pct(s.failed) + '%' }} />
        <span className="bg-warning/70 transition-all" style={{ width: pct(s.waiting) + '%' }} />
      </div>
      {!compact && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular">
          <span><span className="font-medium text-foreground">{s.verified}</span>/{s.total} verified</span>
          <span><span className="font-medium text-danger">{s.failed}</span> failed</span>
          <span><span className="font-medium text-warning">{s.waiting}</span> waiting</span>
        </div>
      )}
    </div>
  )
}

export function Logo({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <rect width="24" height="24" rx="6" className="fill-foreground" />
      <path d="M7 7.5l5 9 5-9" className="stroke-background" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="17" cy="7.5" r="1.6" className="fill-brand" />
    </svg>
  )
}

/** Small "label: value" stat used inside cards. */
export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'success' | 'danger' | 'warning' }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn('mt-0.5 text-lg font-semibold tabular', tone === 'success' && 'text-success', tone === 'danger' && 'text-danger', tone === 'warning' && 'text-warning')}>{value}</div>
    </div>
  )
}

/** Short identifier such as REQ-12. Monospace because it is an identifier, not decoration. */
export function Key({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('shrink-0 font-mono text-xs text-muted-foreground tabular', className)}>{children}</span>
}
