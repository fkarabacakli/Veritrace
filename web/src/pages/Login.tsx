import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '../auth'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { AuthShell } from './AuthShell'
import { Field } from '../ui'

/** Only same-site paths are followed after sign-in. */
const safePath = (p: string | undefined) => (p && p.startsWith('/') && !p.startsWith('//') && !p.includes('\\') ? p : '/')

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const from = safePath((useLocation().state as { from?: string } | null)?.from)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={from} replace />

  const attempt = async () => {
    setBusy(true); setError(null)
    try { await login(email, password); navigate(from, { replace: true }) } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <AuthShell title="Sign in" lead="Welcome back. Use the email and password you registered with.">
      <form className="grid gap-4" noValidate onSubmit={e => { e.preventDefault(); attempt() }}>
        <Field label="Email">
          <Input type="email" autoComplete="email" autoFocus required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        <Field label="Password" error={error}>
          <div className="relative">
            <Input type={show ? 'text' : 'password'} autoComplete="current-password" required value={password}
              onChange={e => setPassword(e.target.value)} aria-invalid={!!error} className="pr-14" />
            <button type="button" onClick={() => setShow(!show)} aria-pressed={show}
              className="absolute right-1 top-1 h-6 rounded px-2 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground">{show ? 'Hide' : 'Show'}</button>
          </div>
        </Field>
        <Button type="submit" size="lg" className="mt-1 w-full" disabled={busy || !email.trim() || !password}>
          {busy ? <><Loader2 className="animate-spin" />Signing in…</> : 'Sign in'}
        </Button>
      </form>

      <p className="mt-8 text-sm text-muted-foreground">New here? <Link to="/register" className="font-medium text-foreground underline-offset-4 hover:underline">Create an account</Link></p>
    </AuthShell>
  )
}
