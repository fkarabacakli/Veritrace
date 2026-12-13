import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, ClipboardList, FlaskConical, Loader2, ShieldCheck } from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { AuthShell } from './AuthShell'
import { Field } from '../ui'

interface DemoAccount { role: string; email: string; description: string }
const DEMO_ICON: Record<string, typeof ShieldCheck> = { Manager: ShieldCheck, Analyst: ClipboardList, QA: FlaskConical }

/** Only same-site paths are followed after sign-in. */
const safePath = (p: string | undefined) => (p && p.startsWith('/') && !p.startsWith('//') && !p.includes('\\') ? p : '/')

export default function Login() {
  const { user, login, demoLogin } = useAuth()
  const navigate = useNavigate()
  const from = safePath((useLocation().state as { from?: string } | null)?.from)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [demo, setDemo] = useState<DemoAccount[]>([])

  useEffect(() => {
    api<{ enabled: boolean; accounts: DemoAccount[] }>('/auth/demo').then(d => setDemo(d.enabled ? d.accounts : [])).catch(() => setDemo([]))
  }, [])

  if (user) return <Navigate to={from} replace />

  const attempt = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setError(null)
    try { await fn(); navigate(from, { replace: true }) } catch (err) { setError((err as Error).message) } finally { setBusy(null) }
  }

  return (
    <AuthShell title="Sign in" lead="Welcome back. Use the email and password you registered with.">
      <form className="grid gap-4" noValidate onSubmit={e => { e.preventDefault(); attempt('form', () => login(email, password)) }}>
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
        <Button type="submit" size="lg" className="mt-1 w-full" disabled={!!busy || !email.trim() || !password}>
          {busy === 'form' ? <><Loader2 className="animate-spin" />Signing in…</> : 'Sign in'}
        </Button>
      </form>

      {demo.length > 0 && (
        <div className="mt-8">
          <div className="relative mb-4 text-center text-xs text-muted-foreground before:absolute before:inset-x-0 before:top-1/2 before:border-t">
            <span className="relative bg-background px-2">or try a demo account</span>
          </div>
          <div className="grid gap-2">
            {demo.map(a => {
              const Icon = DEMO_ICON[a.role] ?? ShieldCheck
              return (
                <button key={a.email} type="button" disabled={!!busy} onClick={() => attempt(a.email, () => demoLogin(a.email))}
                  className="group flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-left shadow-xs transition-colors hover:border-foreground/20 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
                  <span className="grid size-8 shrink-0 place-items-center rounded-md border bg-background"><Icon className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{a.role}</span>
                    <span className="block truncate text-xs text-muted-foreground">{a.description}</span>
                  </span>
                  {busy === a.email ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <p className="mt-8 text-sm text-muted-foreground">New here? <Link to="/register" className="font-medium text-foreground underline-offset-4 hover:underline">Create an account</Link></p>
    </AuthShell>
  )
}
