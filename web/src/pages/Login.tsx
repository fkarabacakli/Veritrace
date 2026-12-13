import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { AuthShell } from './AuthShell'
import { Field } from '../ui'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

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
      <p className="auth-foot">New here? <Link to="/register">Create an account</Link></p>
    </AuthShell>
  )
}
