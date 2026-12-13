/** "just now", "5 min ago", "3 h ago", "2 days ago", else a date. */
export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 7 * 86400) { const d = Math.floor(s / 86400); return `${d} day${d === 1 ? '' : 's'} ago` }
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' })
}

const KEY = 'veritrace-last-project'
export const rememberProject = (id: string) => { try { localStorage.setItem(KEY, id) } catch { /* private mode */ } }
export const lastProject = () => { try { return localStorage.getItem(KEY) } catch { return null } }
