import { Link, useParams } from 'react-router-dom'
import { type Requirement, type Summary } from '../api'
import { useApi } from '../hooks'
import { Badge, SummaryBar } from '../ui'

interface Board { sprint: { id: string; name: string; state: string }; summary: Summary; requirements: Requirement[] }

const COLUMNS = [
  { key: 'WaitingForTests', title: 'Waiting for tests' },
  { key: 'Failed', title: 'Failed' },
  { key: 'Verified', title: 'Verified' },
] as const

export default function BoardPage() {
  const { projectId, sprintId } = useParams()
  // Polls every 3s so results entered elsewhere show up without a reload.
  const { data, error } = useApi<Board>(`/sprints/${sprintId}/board`, 3000)
  if (error) return <p className="error">{error}</p>
  if (!data) return <p className="muted">Loading…</p>

  return (
    <>
      <Link to={`/projects/${projectId}`}>← Back to project</Link>
      <h1>{data.sprint.name} <Badge value={data.sprint.state} /></h1>
      <SummaryBar s={data.summary} />
      <div className="cols" style={{ marginTop: 16 }}>
        {COLUMNS.map(c => {
          const items = data.requirements.filter(r => r.status === c.key)
          return (
            <div className="col" key={c.key}>
              <h3><Badge value={c.key} /> <span className="muted">{items.length}</span></h3>
              {items.map(r => (
                <div className="tile" key={r.id}>
                  <Link to={`/projects/${projectId}/requirements/${r.id}`}>{r.title}</Link>
                  <div className="muted">{r.epicName} · {r.testCount} tests</div>
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </>
  )
}
