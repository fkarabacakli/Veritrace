import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, PRIORITIES, type Epic, type Priority, type Project, type Requirement, type ReqStatus, type Sprint, type SprintState } from '../api'
import { useApi } from '../hooks'
import { Badge, ErrorNote, PrioritySelect, Section, SummaryBar, useAction } from '../ui'

type Tab = 'requirements' | 'sprints' | 'history'

export default function ProjectPage() {
  const { projectId } = useParams()
  const { data: project, error, reload: reloadProject } = useApi<Project>(`/projects/${projectId}`)
  const [tab, setTab] = useState<Tab>('requirements')
  const { run } = useAction()
  if (error) return <p className="error">{error}</p>
  if (!project) return <p className="muted">Loading…</p>

  return (
    <>
      <Link to="/">← Projects</Link>
      <h1>{project.name} {project.isArchived && <span className="badge b-Low">Archived</span>}</h1>
      <p className="muted">{project.description}</p>
      <div className="row">
        <button className="link" onClick={async () => {
          const name = prompt('Project name', project.name)
          if (name?.trim()) { await run(() => api(`/projects/${project.id}`, 'PUT', { name, description: project.description })); reloadProject() }
        }}>Rename</button>
      </div>
      <div className="tabs">
        {(['requirements', 'sprints', 'history'] as Tab[]).map(t =>
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
      </div>
      {tab === 'requirements' && <RequirementsTab projectId={project.id} onChange={reloadProject} />}
      {tab === 'sprints' && <SprintsTab projectId={project.id} />}
      {tab === 'history' && <HistoryTab projectId={project.id} />}
    </>
  )
}

function RequirementsTab({ projectId, onChange }: { projectId: string; onChange: () => void }) {
  const [epicId, setEpicId] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [q, setQ] = useState('')
  const params = new URLSearchParams()
  if (epicId) params.set('epicId', epicId)
  if (status) params.set('status', status)
  if (priority) params.set('priority', priority)
  if (q.trim()) params.set('q', q.trim())

  const epics = useApi<Epic[]>(`/projects/${projectId}/epics`)
  const reqs = useApi<Requirement[]>(`/projects/${projectId}/requirements?${params}`)
  const { error, run } = useAction()
  const [epicName, setEpicName] = useState('')
  const [epicPriority, setEpicPriority] = useState<Priority>('Medium')
  const [reqTitle, setReqTitle] = useState('')
  const [reqEpic, setReqEpic] = useState('')
  const [reqPriority, setReqPriority] = useState<Priority>('Medium')
  const [criteria, setCriteria] = useState('')

  const refresh = () => { epics.reload(); reqs.reload(); onChange() }

  return (
    <>
      <Section title="Epics">
        <form className="row" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/projects/${projectId}/epics`, 'POST', { name: epicName, priority: epicPriority }))) { setEpicName(''); refresh() }
        }}>
          <input className="grow" placeholder="New epic" value={epicName} onChange={e => setEpicName(e.target.value)} />
          <PrioritySelect value={epicPriority} onChange={setEpicPriority} />
          <button className="primary" disabled={!epicName.trim()}>Add epic</button>
        </form>
        <table>
          <tbody>
            {epics.data?.map(ep => (
              <tr key={ep.id}>
                <td>{ep.name}</td>
                <td><Badge value={ep.priority} /></td>
                <td className="muted">{ep.requirementCount} requirements</td>
                <td>
                  <button className="link" onClick={async () => {
                    const name = prompt('Epic name', ep.name)
                    if (name?.trim()) { await run(() => api(`/epics/${ep.id}`, 'PUT', { name, description: ep.description, priority: ep.priority })); refresh() }
                  }}>Rename</button>
                  <select aria-label="Epic priority" value={ep.priority} onChange={async e => {
                    await run(() => api(`/epics/${ep.id}`, 'PUT', { name: ep.name, description: ep.description, priority: e.target.value })); refresh()
                  }}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select>
                  <button className="link danger" onClick={async () => {
                    if (confirm(`Delete epic "${ep.name}" and its requirements?`)) { await run(() => api(`/epics/${ep.id}`, 'DELETE')); refresh() }
                  }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ErrorNote error={error ?? epics.error} />
      </Section>

      <Section title="New requirement">
        <form className="stack" onSubmit={async e => {
          e.preventDefault()
          const target = reqEpic || epics.data?.[0]?.id
          if (!target) return
          if (await run(() => api(`/epics/${target}/requirements`, 'POST', { title: reqTitle, acceptanceCriteria: criteria, priority: reqPriority }))) {
            setReqTitle(''); setCriteria(''); refresh()
          }
        }}>
          <div className="row">
            <input className="grow" placeholder="Requirement title" value={reqTitle} onChange={e => setReqTitle(e.target.value)} />
            <select value={reqEpic} onChange={e => setReqEpic(e.target.value)} aria-label="Epic">
              {epics.data?.map(ep => <option key={ep.id} value={ep.id}>{ep.name}</option>)}
            </select>
            <PrioritySelect value={reqPriority} onChange={setReqPriority} />
          </div>
          <textarea placeholder="Acceptance criteria" value={criteria} onChange={e => setCriteria(e.target.value)} />
          <button className="primary" disabled={!reqTitle.trim() || !epics.data?.length}>Add requirement</button>
          {!epics.data?.length && <span className="muted"> Create an epic first.</span>}
        </form>
      </Section>

      <Section title="Requirements">
        <div className="row">
          <input placeholder="Search title…" value={q} onChange={e => setQ(e.target.value)} />
          <select value={epicId} onChange={e => setEpicId(e.target.value)} aria-label="Filter epic">
            <option value="">All epics</option>{epics.data?.map(ep => <option key={ep.id} value={ep.id}>{ep.name}</option>)}
          </select>
          <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Filter status">
            <option value="">All statuses</option>
            {(['WaitingForTests', 'Verified', 'Failed'] as ReqStatus[]).map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={priority} onChange={e => setPriority(e.target.value)} aria-label="Filter priority">
            <option value="">All priorities</option>{PRIORITIES.map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
        <ErrorNote error={reqs.error} />
        {reqs.data?.length === 0 && <p className="muted">No requirements match.</p>}
        <table>
          <thead><tr><th>Requirement</th><th>Epic</th><th>Priority</th><th>Status</th><th>Tests</th></tr></thead>
          <tbody>
            {reqs.data?.map(r => (
              <tr key={r.id}>
                <td><Link to={`/projects/${projectId}/requirements/${r.id}`}>{r.title}</Link></td>
                <td>{r.epicName}</td><td><Badge value={r.priority} /></td><td><Badge value={r.status} /></td><td>{r.testCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}

function SprintsTab({ projectId }: { projectId: string }) {
  const sprints = useApi<Sprint[]>(`/projects/${projectId}/sprints`)
  const reqs = useApi<Requirement[]>(`/projects/${projectId}/requirements`)
  const { error, run } = useAction()
  const [name, setName] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const refresh = () => { sprints.reload(); reqs.reload() }

  return (
    <>
      <Section title="New sprint">
        <form className="row" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/projects/${projectId}/sprints`, 'POST', { name, startDate: start || null, endDate: end || null }))) {
            setName(''); setStart(''); setEnd(''); refresh()
          }
        }}>
          <input className="grow" placeholder="Sprint name" value={name} onChange={e => setName(e.target.value)} />
          <input type="date" value={start} onChange={e => setStart(e.target.value)} aria-label="Start" />
          <input type="date" value={end} onChange={e => setEnd(e.target.value)} aria-label="End" />
          <button className="primary" disabled={!name.trim()}>Create</button>
        </form>
        <ErrorNote error={error} />
      </Section>

      {sprints.data?.length === 0 && <p className="muted">No sprints yet.</p>}
      {sprints.data?.map(s => {
        const inSprint = reqs.data?.filter(r => r.sprintId === s.id) ?? []
        const backlog = reqs.data?.filter(r => r.sprintId !== s.id) ?? []
        return (
          <Section key={s.id} title={s.name} actions={
            <div className="row">
              <Badge value={s.state} />
              <select aria-label="Sprint state" value={s.state} onChange={async e => {
                await run(() => api(`/sprints/${s.id}`, 'PUT', { name: s.name, startDate: s.startDate, endDate: s.endDate, state: e.target.value as SprintState })); refresh()
              }}>{['Planned', 'Active', 'Completed'].map(x => <option key={x}>{x}</option>)}</select>
              <Link to={`/projects/${projectId}/sprints/${s.id}`}>Open board →</Link>
            </div>}>
            <p className="muted">{s.startDate ?? '—'} → {s.endDate ?? '—'}</p>
            <SummaryBar s={s.summary} />
            <table>
              <tbody>
                {inSprint.map(r => (
                  <tr key={r.id}>
                    <td><Link to={`/projects/${projectId}/requirements/${r.id}`}>{r.title}</Link></td>
                    <td><Badge value={r.status} /></td>
                    <td><button className="link danger" onClick={async () => { await run(() => api(`/sprints/${s.id}/requirements/${r.id}`, 'DELETE')); refresh() }}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <select aria-label="Add requirement" value="" onChange={async e => {
              if (e.target.value) { await run(() => api(`/sprints/${s.id}/requirements/${e.target.value}`, 'POST')); refresh() }
            }}>
              <option value="">+ Add requirement…</option>
              {backlog.map(r => <option key={r.id} value={r.id}>{r.title}{r.sprintId ? ' (in another sprint)' : ''}</option>)}
            </select>
          </Section>
        )
      })}
    </>
  )
}

interface HistoryRow { id: string; executedAt: string; testCaseId: string; testTitle: string; failed: number; passed: number }

function HistoryTab({ projectId }: { projectId: string }) {
  const { data, error } = useApi<HistoryRow[]>(`/projects/${projectId}/history`)
  return (
    <Section title="Recent test runs">
      <ErrorNote error={error} />
      {data?.length === 0 && <p className="muted">No runs yet.</p>}
      <table>
        <thead><tr><th>When</th><th>Test</th><th>Result</th></tr></thead>
        <tbody>
          {data?.map(r => (
            <tr key={r.id}>
              <td>{new Date(r.executedAt).toLocaleString()}</td><td>{r.testTitle}</td>
              <td><Badge value={r.failed > 0 ? 'Failed' : 'Passed'} /> <span className="muted">{r.passed} passed, {r.failed} failed</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  )
}
