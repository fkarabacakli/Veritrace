import { Link, useOutletContext, useParams } from 'react-router-dom'
import { CircleCheck, CircleDashed, CircleX, Radio } from 'lucide-react'
import { reqKey, type Requirement, type Summary } from '../api'
import { useApi } from '../hooks'
import { cn } from '../lib/utils'
import { Badge, Key, PageHeader, PriorityLabel, Skeleton, SummaryBar, plural } from '../ui'
import type { ProjectCtx } from './ProjectTabs'
import NotFound from './NotFound'

interface Board { sprint: { id: string; name: string; goal: string; state: string; startDate: string | null; endDate: string | null }; summary: Summary; requirements: Requirement[] }

const COLUMNS = [
  { key: 'WaitingForTests', title: 'Waiting for tests', icon: CircleDashed, tone: 'text-warning' },
  { key: 'Failed', title: 'Failed', icon: CircleX, tone: 'text-danger' },
  { key: 'Verified', title: 'Verified', icon: CircleCheck, tone: 'text-success' },
] as const

export default function BoardPage() {
  const { sprintId } = useParams()
  const { project } = useOutletContext<ProjectCtx>()
  const base = `/projects/${project.id}`
  // Polls every 3 s so results recorded elsewhere appear without a reload.
  const { data, error } = useApi<Board>(`/sprints/${sprintId}/board`, 3000)
  if (error) return <NotFound />
  if (!data) return <Skeleton rows={5} />
  const s = data.sprint

  return (
    <>
      <PageHeader back={{ to: `${base}/sprints`, label: 'Sprints' }} title={s.name} badges={<Badge value={s.state} />}
        description={<>{s.goal && <span className="text-foreground/80">{s.goal} · </span>}{s.startDate ?? 'No start'} → {s.endDate ?? 'No end'}</>}
        actions={<span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite"><Radio className="size-3.5 animate-pulse text-brand" />Live</span>} />
      <div className="mb-6 max-w-xl"><SummaryBar s={data.summary} /></div>

      <div className="grid gap-4 md:min-h-[calc(100vh-15rem)] md:grid-cols-3">
        {COLUMNS.map(c => {
          const items = data.requirements.filter(r => r.status === c.key)
          return (
            <section key={c.key} aria-label={c.title} className="flex min-h-48 flex-col rounded-lg border border-dashed border-transparent bg-muted/50 p-2">
              <h2 className="flex items-center gap-2 px-2 py-1.5 text-sm font-medium">
                <c.icon className={cn('size-4', c.tone)} />{c.title}<span className="ml-auto text-xs text-muted-foreground tabular">{items.length}</span>
              </h2>
              <div className="mt-1 grid gap-2">
                {items.length === 0 && <p className="rounded-md border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">{c.key === 'Verified' ? 'Nothing verified yet' : c.key === 'Failed' ? 'No failures' : 'Every requirement has results'}</p>}
                {items.map(r => (
                  <Link key={r.id} to={`${base}/requirements/${r.id}`}
                    className="group rounded-md border bg-card p-3 shadow-xs transition-colors hover:border-foreground/20 focus-visible:ring-2 focus-visible:ring-ring">
                    <Key>{reqKey(r.number)}</Key>
                    <div className="mt-0.5 text-sm font-medium leading-snug group-hover:underline underline-offset-4">{r.title}</div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{r.epicName}</span>
                      <PriorityLabel value={r.priority} />
                    </div>
                    {r.testCount > 0
                      ? (
                        <div className="mt-2.5 flex items-center gap-2" title={`${r.passedTests} of ${plural(r.testCount, 'test')} passed`}>
                          <div className="flex h-1 flex-1 gap-0.5">
                            {Array.from({ length: r.testCount }, (_, i) => <span key={i} className={cn('flex-1 rounded-full', i < r.passedTests ? 'bg-success' : 'bg-muted-foreground/20')} />)}
                          </div>
                          <span className="shrink-0 text-2xs text-muted-foreground tabular">{r.passedTests}/{r.testCount}</span>
                        </div>
                      )
                      : <div className="mt-2.5 text-2xs text-warning">No tests yet</div>}
                  </Link>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </>
  )
}
