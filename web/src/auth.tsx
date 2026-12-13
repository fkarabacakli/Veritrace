import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api, type User } from './api'

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  demoLogin: (email: string) => Promise<void>
  logout: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api<User>('/auth/me').then(setUser).catch(() => setUser(null)).finally(() => setLoading(false))
    const onExpired = () => setUser(null)
    window.addEventListener('veritrace:unauthorized', onExpired)
    return () => window.removeEventListener('veritrace:unauthorized', onExpired)
  }, [])

  const login = useCallback(async (email: string, password: string) => setUser(await api<User>('/auth/login', 'POST', { email, password })), [])
  const register = useCallback(async (name: string, email: string, password: string) => setUser(await api<User>('/auth/register', 'POST', { name, email, password })), [])
  const demoLogin = useCallback(async (email: string) => setUser(await api<User>('/auth/demo-login', 'POST', { email })), [])
  const logout = useCallback(async () => { await api('/auth/logout', 'POST'); setUser(null) }, [])

  const value = useMemo(() => ({ user, loading, login, register, demoLogin, logout }), [user, loading, login, register, demoLogin, logout])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth outside AuthProvider')
  return c
}

/** Sends signed-out visitors to /login and brings them back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="grid min-h-screen place-items-center"><div className="size-5 animate-spin rounded-full border-2 border-muted border-t-foreground" aria-label="Loading" /></div>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  return <>{children}</>
}
