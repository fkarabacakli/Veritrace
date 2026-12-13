import { useState } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router-dom'
import { api, type Sprint } from '../api'
import { useApi, useProject } from '../hooks'
import { can } from '../permissions'
import { Badge, ErrorNote, Skeleton, useAction } from '../ui'
import NotFound from './NotFound'

/** Sidebar + content for everything inside one project. */
export default function ProjectLayout() {
  const { projectId } = useParams()
  const { data: project, error, reload } = useProject(projectId)
  const sprints = useApi<Sprint[]>(projectId ? `/projects/${projectId}/sprints` : null)
  const { error: actionError, run } = useAction()
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')

  if (error) return <NotFound />
  if (!project) return <div className="page-pad"><Skeleton rows={4} /></div>
  const base = `/projects/${project.id}`

  return (
    <div className="with-side">
      <aside className="side">
        <Link to="/" className="side-back">← All projects</Link>

        <div className="side-head">
          {renaming ? (
            <form className="stack" onSubmit={async e => {
              e.preventDefault()
              if (name.trim() && await run(() => api(`/projects/${project.id}`, 'PUT', { name: name.trim(), description: project.description }))) { setRenaming(false); reload() }
            }}>
              <input autoFocus aria-label="Project name" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Escape' && setRenaming(false)} />
              <div className="row tight">
                <button className="btn primary" disabled={!name.trim()}>Save</button>
                <button type="button" className="btn ghost" onClick={() => setRenaming(false)}>Cancel</button>
              </div>
            </form>
          ) : (
            <>
              <strong className="side-title">{project.name}</strong>
              <div className="row tight"><Badge value={project.role} />{project.isArchived && <Badge value="Planned" />}</div>
              {project.description && <p className="muted side-desc">{project.description}</p>}
              {can(project.role, 'ManageProject') && <button className="btn ghost side-rename" onClick={() => { setName(project.name); setRenaming(true) }}>Rename</button>}
            </>
          )}
          <ErrorNote error={actionError} />
        </div>

        <nav aria-label="Project" className="side-nav">
          <NavLink to={`${base}/overview`}>Overview</NavLink>
          <NavLink to={`${base}/requirements`}>Requirements <span className="count">{project.requirementCount}</span></NavLink>
          <NavLink to={`${base}/tests`}>Tests</NavLink>
          <NavLink to={`${base}/sprints`} end>Sprints <span className="count">{sprints.data?.length ?? ''}</span></NavLink>
          {sprints.data && sprints.data.length > 0 && (
            <div className="side-sub" aria-label="Sprint boards">
              {sprints.data.map(s => (
                <NavLink key={s.id} to={`${base}/sprints/${s.id}`}>
                  <span className={`dot d-${s.state}`} aria-hidden />{s.name}
                </NavLink>
              ))}
            </div>
          )}
          <NavLink to={`${base}/history`}>History</NavLink>
          <NavLink to={`${base}/members`}>Members</NavLink>
        </nav>
      </aside>

      <div className="content">
        {project.isArchived && <div className="banner">This project is archived. Restore it from the project list to keep working.</div>}
        <Outlet context={{ project, reload, reloadSprints: sprints.reload }} />
      </div>
    </div>
  )
}
