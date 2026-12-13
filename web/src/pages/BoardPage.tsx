import { Link, useParams } from 'react-router-dom'
import { type Requirement, type Summary } from '../api'
import { useApi, useProject } from '../hooks'
import { Badge, Skeleton, SummaryBar, plural } from '../ui'
import NotFound from './NotFound'

interface Board { sprint: { id: string; name: string; goal: string; state: string }; summary: Summary; requirements: Requirement[] }

const COLUMNS = [
  { key: 'WaitingForTests', title: 'Waiting for tests' },
  { key: 'Failed', title: 'Failed' },
  { key: 'Verified', title: 'Verified' },
] as const

export default function BoardPage() {
  const { projectId, sprintId } = useParams()
  const { data: project } = useProject(projectId)
  // Polls every 3 s so results recorded elsewhere appear without a reload.
  const { data, error } = useApi<Board>(`/sprints/${sprintId}/board`, 3000)
  if (error) return <NotFound />
  if (!data || !project) return <Skeleton rows={4} />

  return (
    <>
      <div className="crumbs"><Link to={`/projects/${projectId}/sprints`}>← Sprints</Link></div>
      <div className="title-row"><h1>{data.sprint.name}</h1><Badge value={data.sprint.state} /></div>
      {data.sprint.goal && <p><strong>Goal:</strong> {data.sprint.goal}</p>}
      <p className="muted" aria-live="polite">Live board. Updates every few seconds.</p>
      <SummaryBar s={data.summary} />
      <div className="cols">
        {COLUMNS.map(c => {
          const items = data.requirements.filter(r => r.status === c.key)
          return (
            <section className="col" key={c.key} aria-label={c.title}>
              <h3><Badge value={c.key} /> <span className="muted">{items.length}</span></h3>
              {items.length === 0 && <p className="muted">None</p>}
              {items.map(r => (
                <div className="tile" key={r.id}>
                  <Link to={`/projects/${projectId}/requirements/${r.id}`}>{r.title}</Link>
                  <div className="muted">{r.epicName} · {plural(r.testCount, 'test')}</div>
                </div>
              ))}
            </section>
          )
        })}
      </div>
    </>
  )
}
