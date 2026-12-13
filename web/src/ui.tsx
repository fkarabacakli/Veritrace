import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PRIORITIES, STATUS_LABEL, type Priority } from './api'

/** 1 epic, 2 epics */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function Badge({ value }: { value: string }) {
  return <span className={`badge b-${value}`}><i aria-hidden />{STATUS_LABEL[value] ?? value}</span>
}

export function PrioritySelect({ value, onChange, disabled, label = 'Priority' }:
  { value: Priority; onChange: (p: Priority) => void; disabled?: boolean; label?: string }) {
  return (
    <select aria-label={label} value={value} disabled={disabled} onChange={e => onChange(e.target.value as Priority)}>
      {PRIORITIES.map(p => <option key={p}>{p}</option>)}
    </select>
  )
}

export function ErrorNote({ error }: { error: string | null }) {
  return error ? <p className="error" role="alert">{error}</p> : null
}

/** Runs an async action and keeps its error for display. */
export function useAction() {
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    try { setError(null); await fn(); return true } catch (e) { setError((e as Error).message); return false }
  }
  return { error, run }
}

export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <div className="card-head"><h2>{title}</h2>{actions}</div>
      {children}
    </section>
  )
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="error" role="alert">{error}</span>}
    </label>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><strong>{title}</strong>{children && <p>{children}</p>}</div>
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return <div aria-busy="true" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <div key={i} className="skel" style={{ height: 18, margin: '12px 0', width: `${90 - i * 12}%` }} />)}</div>
}

/** Two-step delete: the first click asks, the second one acts. Replaces window.confirm. */
export function ConfirmButton({ label, confirmLabel = 'Delete', onConfirm, disabled }:
  { label: string; confirmLabel?: string; onConfirm: () => void | Promise<void>; disabled?: boolean }) {
  const [asking, setAsking] = useState(false)
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (asking) first.current?.focus() }, [asking])
  if (!asking) return <button className="btn ghost danger" disabled={disabled} onClick={() => setAsking(true)}>{label}</button>
  return (
    <span className="row tight" role="group" aria-label="Confirm">
      <button ref={first} className="btn danger-solid" onClick={() => { setAsking(false); onConfirm() }}>{confirmLabel}</button>
      <button className="btn ghost" onClick={() => setAsking(false)}>Cancel</button>
    </span>
  )
}

/** Shows text with a Rename button; edits in place. Replaces window.prompt. */
export function InlineEdit({ value, onSave, disabled, label = 'Rename' }:
  { value: string; onSave: (v: string) => void | Promise<void>; disabled?: boolean; label?: string }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(value)
  if (!editing) return (
    <span className="row tight">
      <span>{value}</span>
      {!disabled && <button className="btn ghost" onClick={() => { setText(value); setEditing(true) }}>{label}</button>}
    </span>
  )
  const save = async () => { if (text.trim()) { await onSave(text.trim()); setEditing(false) } }
  return (
    <form className="row tight" onSubmit={e => { e.preventDefault(); save() }}>
      <input autoFocus aria-label={label} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Escape' && setEditing(false)} />
      <button className="btn primary" disabled={!text.trim()}>Save</button>
      <button type="button" className="btn ghost" onClick={() => setEditing(false)}>Cancel</button>
    </form>
  )
}

export function SummaryBar({ s }: { s: { total: number; verified: number; failed: number; waiting: number } }) {
  const pct = (n: number) => (s.total ? (n / s.total) * 100 : 0)
  return (
    <div>
      <div className="bar" role="img" aria-label={`${s.verified} verified, ${s.failed} failed, ${s.waiting} waiting for tests`}>
        <span className="g" style={{ width: pct(s.verified) + '%' }} />
        <span className="r" style={{ width: pct(s.failed) + '%' }} />
        <span className="y" style={{ width: pct(s.waiting) + '%' }} />
      </div>
      <small className="muted">{s.verified} of {s.total} verified · {s.failed} failed · {s.waiting} waiting</small>
    </div>
  )
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="1" y="1" width="22" height="22" rx="6" fill="var(--accent)" />
      <path d="M5 8h4l2 3 4-6h4" stroke="var(--on-accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 16.5l3 3 7-7" stroke="var(--on-accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
