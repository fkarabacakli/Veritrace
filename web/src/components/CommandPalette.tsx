import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as D from '@radix-ui/react-dialog'
import { CornerDownLeft, FlaskConical, FolderKanban, History, LayoutDashboard, ListChecks, Search, Timer, Users } from 'lucide-react'
import { reqKey, testKey, type ProjectCard, type Requirement, type Sprint, type TestRow } from '../api'
import { useApi } from '../hooks'
import { cn } from '../lib/utils'
import { Badge } from '../ui'

interface Item { id: string; group: string; label: string; hint?: string; status?: string; icon: typeof Search; to: string }

/** Opens the palette from anywhere (buttons dispatch this event). */
export const openCommandPalette = () => window.dispatchEvent(new Event('veritrace:command'))

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
export const shortcutLabel = isMac ? '⌘K' : 'Ctrl K'

/** Ctrl/Cmd+K: jump to any page, requirement, test, sprint or project. */
export function CommandPalette({ projectId }: { projectId?: string }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(o => !o) }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('veritrace:command', onOpen)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('veritrace:command', onOpen) }
  }, [])
  useEffect(() => { if (!open) { setQ(''); setActive(0) } }, [open])

  // Loaded only while the palette is open.
  const projects = useApi<ProjectCard[]>(open ? '/projects' : null)
  const reqs = useApi<Requirement[]>(open && projectId ? `/projects/${projectId}/requirements` : null)
  const tests = useApi<TestRow[]>(open && projectId ? `/projects/${projectId}/tests` : null)
  const sprints = useApi<Sprint[]>(open && projectId ? `/projects/${projectId}/sprints` : null)

  const items = useMemo(() => {
    const base = `/projects/${projectId}`
    const all: Item[] = []
    if (projectId) {
      ([['Overview', 'overview', LayoutDashboard], ['Requirements', 'requirements', ListChecks], ['Tests', 'tests', FlaskConical],
        ['Sprints', 'sprints', Timer], ['History', 'history', History], ['Members', 'members', Users]] as const)
        .forEach(([label, path, icon]) => all.push({ id: `page-${path}`, group: 'Go to', label, icon, to: `${base}/${path}` }))
    }
    all.push({ id: 'page-home', group: 'Go to', label: 'All projects', icon: FolderKanban, to: '/' })
    reqs.data?.forEach(r => all.push({ id: r.id, group: 'Requirements', label: r.title, hint: reqKey(r.number), status: r.status, icon: ListChecks, to: `${base}/requirements/${r.id}` }))
    tests.data?.forEach(t => all.push({ id: t.id, group: 'Tests', label: t.title, hint: testKey(t.number), status: t.status, icon: FlaskConical, to: `${base}/tests/${t.id}` }))
    sprints.data?.forEach(s => all.push({ id: s.id, group: 'Sprints', label: s.name, hint: s.goal || undefined, status: s.state, icon: Timer, to: `${base}/sprints/${s.id}` }))
    projects.data?.filter(p => p.id !== projectId).forEach(p => all.push({ id: p.id, group: 'Projects', label: p.name, icon: FolderKanban, to: `/projects/${p.id}` }))

    const needle = q.trim().toLowerCase().replace(/^(req|test)-?/, m => m.replace('-', ''))
    const match = (i: Item) => !needle || i.label.toLowerCase().includes(needle) || (i.hint ?? '').toLowerCase().replace('-', '').includes(needle)
    const byGroup = new Map<string, Item[]>()
    for (const i of all.filter(match)) {
      const g = byGroup.get(i.group) ?? []
      if (g.length < (needle ? 8 : 5)) g.push(i)
      byGroup.set(i.group, g)
    }
    return [...byGroup.values()].flat()
  }, [projectId, q, reqs.data, tests.data, sprints.data, projects.data])

  useEffect(() => { setActive(0) }, [q])
  useEffect(() => { listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [active])

  const go = (i: Item | undefined) => { if (!i) return; setOpen(false); navigate(i.to) }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, items.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(items[active]) }
  }
  const loading = open && (!projects.data || (projectId && (!reqs.data || !tests.data)))

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-fade-in" />
        <D.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-pop focus:outline-none data-[state=open]:animate-fade-in">
          <D.Title className="sr-only">Command menu</D.Title>
          <D.Description className="sr-only">Search pages, requirements, tests, sprints and projects</D.Description>
          <div className="flex items-center gap-2 border-b px-4">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKeyDown}
              placeholder={projectId ? 'Search requirements, tests, sprints… or REQ-12' : 'Search projects…'}
              role="combobox" aria-expanded="true" aria-controls="command-list" aria-activedescendant={items[active] ? `cmd-${items[active].id}` : undefined}
              className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
            <kbd className="rounded border bg-muted px-1.5 py-0.5 text-2xs text-muted-foreground">Esc</kbd>
          </div>
          <div ref={listRef} id="command-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
            {items.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted-foreground">{loading ? 'Loading…' : 'No results.'}</p>}
            {items.map((i, idx) => (
              <div key={`${i.group}-${i.id}`}>
                {(idx === 0 || items[idx - 1].group !== i.group) && <div className="px-2 pb-1 pt-3 text-2xs font-medium uppercase tracking-wide text-muted-foreground first:pt-1">{i.group}</div>}
                <div id={`cmd-${i.id}`} role="option" aria-selected={idx === active} onMouseMove={() => setActive(idx)} onClick={() => go(i)}
                  className={cn('flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm', idx === active && 'bg-accent')}>
                  <i.icon className="size-4 shrink-0 text-muted-foreground" />
                  {i.hint && (i.group === 'Requirements' || i.group === 'Tests') && <span className="shrink-0 font-mono text-xs text-muted-foreground">{i.hint}</span>}
                  <span className="min-w-0 flex-1 truncate">{i.label}</span>
                  {i.status && <Badge value={i.status} className="shrink-0" />}
                  {idx === active && <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />}
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 border-t bg-muted/40 px-4 py-2 text-2xs text-muted-foreground">
            <span><kbd className="font-sans">↑ ↓</kbd> move</span><span><kbd className="font-sans">Enter</kbd> open</span><span className="ml-auto">{shortcutLabel} anywhere</span>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
