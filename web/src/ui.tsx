import { useState, type ReactNode } from 'react'
import { PRIORITIES, STATUS_LABEL, type Priority } from './api'

export function Badge({ value }: { value: string }) {
  return <span className={`badge b-${value}`}>{STATUS_LABEL[value] ?? value}</span>
}

export function PrioritySelect({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value as Priority)}>
      {PRIORITIES.map(p => <option key={p}>{p}</option>)}
    </select>
  )
}

export function ErrorNote({ error }: { error: string | null }) {
  return error ? <p className="error" role="alert">{error}</p> : null
}

/** Runs an async action and shows its error. */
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
      <div className="row between"><h2>{title}</h2>{actions}</div>
      {children}
    </section>
  )
}

export function SummaryBar({ s }: { s: { total: number; verified: number; failed: number; waiting: number } }) {
  const pct = (n: number) => (s.total ? (n / s.total) * 100 : 0)
  return (
    <div>
      <div className="bar" title={`${s.verified} verified, ${s.failed} failed, ${s.waiting} waiting`}>
        <span className="g" style={{ width: pct(s.verified) + '%' }} />
        <span className="r" style={{ width: pct(s.failed) + '%' }} />
        <span className="y" style={{ width: pct(s.waiting) + '%' }} />
      </div>
      <small className="muted">{s.verified}/{s.total} verified · {s.failed} failed · {s.waiting} waiting</small>
    </div>
  )
}
