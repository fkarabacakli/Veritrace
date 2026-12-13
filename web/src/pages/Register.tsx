import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { ApiError } from '../api'
import { useAuth } from '../auth'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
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

  return (
    <AuthShell title="Create your account" lead="A manager can then add you to a project by email.">
      <form className="grid gap-4" noValidate onSubmit={async e => {
        e.preventDefault(); setBusy(true); setError(null)
        try { await register(name, email, password); navigate('/', { replace: true }) }
        catch (err) { setError(err instanceof ApiError ? err.message : 'Could not create the account. Try again.') }
        finally { setBusy(false) }
      }}>
        <Field label="Name"><Input autoComplete="name" autoFocus required value={name} onChange={e => setName(e.target.value)} /></Field>
        <Field label="Email"><Input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
        <Field label="Password" hint="At least 8 characters." error={tooShort ? 'Too short: use at least 8 characters.' : error}>
          <div className="relative">
            <Input type={show ? 'text' : 'password'} autoComplete="new-password" required value={password}
              onChange={e => setPassword(e.target.value)} aria-invalid={tooShort || !!error} className="pr-14" />
            <button type="button" onClick={() => setShow(!show)} aria-pressed={show}
              className="absolute right-1 top-1 h-6 rounded px-2 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground">{show ? 'Hide' : 'Show'}</button>
          </div>
        </Field>
        <Button type="submit" size="lg" className="mt-1 w-full" disabled={busy || !name.trim() || !email.trim() || password.length < 8}>
          {busy ? <><Loader2 className="animate-spin" />Creating…</> : 'Create account'}
        </Button>
      </form>
      <div className="mt-8 rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
        <div className="mb-1 font-medium text-foreground">Roles are given per project</div>
        Manager: sets up the project, epics, sprints and members. Analyst: writes requirements. QA: writes and runs tests.
      </div>
      <p className="mt-6 text-sm text-muted-foreground">Already registered? <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">Sign in</Link></p>
    </AuthShell>
  )
}
