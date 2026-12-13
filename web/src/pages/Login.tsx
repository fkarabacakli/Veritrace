import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { AuthShell } from './AuthShell'
import { api } from '../api'
import { Field } from '../ui'

export default function Login() {
  const { user, login, demoLogin } = useAuth()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [demo, setDemo] = useState<{ role: string; email: string; description: string }[]>([])

  useEffect(() => {
    api<{ enabled: boolean; accounts: { role: string; email: string; description: string }[] }>('/auth/demo')
      .then(d => setDemo(d.enabled ? d.accounts : [])).catch(() => setDemo([]))
  }, [])

  if (user) return <Navigate to={from} replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try { await login(email, password); navigate(from, { replace: true }) }
    catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }

  return (
    <AuthShell title="Sign in" lead="Use the email and password you registered with.">
      <form onSubmit={submit} noValidate>
        <Field label="Email">
          <input type="email" autoComplete="email" autoFocus required value={email} onChange={e => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" error={error}>
          <span className="pw">
            <input type={show ? 'text' : 'password'} autoComplete="current-password" required value={password}
              onChange={e => setPassword(e.target.value)} aria-invalid={!!error} />
            <button type="button" className="btn ghost" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
          </span>
        </Field>
        <button className="btn primary" disabled={busy || !email.trim() || !password}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      {demo.length > 0 && (
        <div className="demo-box">
          <strong>Demo accounts</strong>
          <p className="muted">One click, no password. Each role sees the same project differently.</p>
          <div className="demo-list">
            {demo.map(a => (
              <button key={a.email} type="button" className="btn demo-btn" disabled={busy} onClick={async () => {
                setBusy(true); setError(null)
                try { await demoLogin(a.email); navigate(from, { replace: true }) }
                catch (err) { setError((err as Error).message) }
                finally { setBusy(false) }
              }}>
                <span>{a.role}</span><small className="muted">{a.description}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="auth-foot">New here? <Link to="/register">Create an account</Link></p>
    </AuthShell>
  )
}
