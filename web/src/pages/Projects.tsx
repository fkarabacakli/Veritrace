import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type Project } from '../api'
import { useApi } from '../hooks'
import { Badge, EmptyState, ErrorNote, Field, Section, Skeleton, plural, useAction } from '../ui'

export default function Projects() {
  const [showArchived, setShowArchived] = useState(false)
  const { data, error, reload } = useApi<Project[]>(`/projects?includeArchived=${showArchived}`)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [showNew, setShowNew] = useState(false)
  const { error: actionError, run } = useAction()

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (await run(() => api('/projects', 'POST', { name, description }))) { setName(''); setDescription(''); setShowNew(false); reload() }
  }

  return (
    <>
      <div className="row between">
        <div>
          <h1>Projects</h1>
          <p className="muted">Projects you are a member of. You become the manager of every project you create.</p>
        </div>
        <button className="btn primary" aria-expanded={showNew} onClick={() => setShowNew(!showNew)}>{showNew ? 'Close form' : 'New project'}</button>
      </div>

      {showNew && (
      <Section title="New project">
        <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={create}>
          <div className="grow"><Field label="Name"><input value={name} onChange={e => setName(e.target.value)} /></Field></div>
          <div className="grow"><Field label="Description (optional)"><input value={description} onChange={e => setDescription(e.target.value)} /></Field></div>
          <button className="btn primary" disabled={!name.trim()}>Create project</button>
        </form>
        <ErrorNote error={actionError} />
      </Section>
      )}

      <Section title="Your projects" actions={
        <label className="row tight"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} /> Show archived</label>
      }>
        <ErrorNote error={error} />
        {!data && !error && <Skeleton />}
        {data?.length === 0 && <EmptyState title="No projects yet">Create your first project above, or ask a manager to add you to theirs.</EmptyState>}
        {data && data.length > 0 && (
          <div className="table-wrap"><table>
            <thead><tr><th>Project</th><th>Your role</th><th>Content</th><th /></tr></thead>
            <tbody>
              {data.map(p => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/projects/${p.id}`}>{p.name}</Link> {p.isArchived && <Badge value="Planned" />}
                    {p.description && <div className="muted">{p.description}</div>}
                  </td>
                  <td><Badge value={p.role} /></td>
                  <td className="muted">{plural(p.epicCount, 'epic')} · {plural(p.requirementCount, 'requirement')}</td>
                  <td className="right">
                    {p.role === 'Manager' && (
                      <button className="btn ghost" onClick={async () => { await run(() => api(`/projects/${p.id}/${p.isArchived ? 'unarchive' : 'archive'}`, 'POST')); reload() }}>
                        {p.isArchived ? 'Restore' : 'Archive'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Section>
    </>
  )
}
