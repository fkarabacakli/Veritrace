export type Theme = 'system' | 'light' | 'dark'

/** Viewer preference only; falls back to the system setting when storage is unavailable. */
export function getTheme(): Theme {
  try { return (localStorage.getItem('veritrace-theme') as Theme) || 'system' } catch { return 'system' }
}

export function applyTheme(t: Theme) {
  const root = document.documentElement
  if (t === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', t)
  try { localStorage.setItem('veritrace-theme', t) } catch { /* private mode */ }
}
