import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type Project } from '../api'
import { useApi } from '../hooks'
import { ErrorNote, Section, useAction } from '../ui'

export default function Projects() {
  const [showArchived, setShowArchived] = useState(false)
  const { data, error, reload } = useApi<Project[]>(`/projects?includeArchived=${showArchived}`)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const { error: actionError, run } = useAction()

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (await run(() => api('/projects', 'POST', { name, description }))) {
      setName(''); setDescription(''); reload()
    }
  }

  return (
    <>
      <h1>Projects</h1>
      <Section title="New project">
        <form className="row" onSubmit={create}>
          <input className="grow" placeholder="Project name" value={name} onChange={e => setName(e.target.value)} />
          <input className="grow" placeholder="Description (optional)" value={description} onChange={e => setDescription(e.target.value)} />
          <button className="primary" disabled={!name.trim()}>Create</button>
        </form>
        <ErrorNote error={actionError} />
      </Section>
      <Section title="All projects" actions={
        <label className="row"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} /> Show archived</label>
      }>
        <ErrorNote error={error} />
        {data?.length === 0 && <p className="muted">No projects yet. Create the first one above.</p>}
        <table>
          <tbody>
            {data?.map(p => (
              <tr key={p.id}>
                <td>
                  <Link to={`/projects/${p.id}`}>{p.name}</Link> {p.isArchived && <span className="badge b-Low">Archived</span>}
                  <div className="muted">{p.description}</div>
                </td>
                <td className="muted">{p.epicCount} epics · {p.requirementCount} requirements</td>
                <td>
                  <button className="link" onClick={async () => { await run(() => api(`/projects/${p.id}/${p.isArchived ? 'unarchive' : 'archive'}`, 'POST')); reload() }}>
                    {p.isArchived ? 'Restore' : 'Archive'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}
