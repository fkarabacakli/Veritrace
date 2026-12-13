import { useCallback, useEffect, useState } from 'react'
import { api, type Project } from './api'

export function useApi<T>(path: string | null, pollMs?: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    if (path === null) return
    try { setData(await api<T>(path)); setError(null) } catch (e) { setError((e as Error).message) }
  }, [path])
  useEffect(() => {
    load()
    if (!pollMs) return
    const t = setInterval(load, pollMs)
    return () => clearInterval(t)
  }, [load, pollMs])
  return { data, error, reload: load }
}

/** The project (with the caller's role) that a page belongs to. */
export function useProject(projectId: string | undefined) {
  return useApi<Project>(projectId ? `/projects/${projectId}` : null)
}
