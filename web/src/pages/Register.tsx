import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ApiError } from '../api'
import { useAuth } from '../auth'
import { AuthShell } from './AuthShell'
import { Field } from '../ui'

export default function Register() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />
  const tooShort = password.length > 0 && password.length < 8

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try { await register(name, email, password); navigate('/', { replace: true }) }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not create the account. Try again.') }
    finally { setBusy(false) }
  }

  return (
    <AuthShell title="Create your account" lead="You can be added to projects by email afterwards.">
      <form onSubmit={submit} noValidate>
        <Field label="Name"><input autoComplete="name" autoFocus required value={name} onChange={e => setName(e.target.value)} /></Field>
        <Field label="Email"><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <Field label="Password" hint="At least 8 characters." error={tooShort ? 'Too short: use at least 8 characters.' : error}>
          <span className="pw">
            <input type={show ? 'text' : 'password'} autoComplete="new-password" required value={password}
              onChange={e => setPassword(e.target.value)} aria-invalid={tooShort || !!error} />
            <button type="button" className="btn ghost" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
          </span>
        </Field>
        <button className="btn primary" disabled={busy || !name.trim() || !email.trim() || password.length < 8}>
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </form>
      <p className="auth-foot">Already registered? <Link to="/login">Sign in</Link></p>
    </AuthShell>
  )
}
