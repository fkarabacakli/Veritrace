import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, PRIORITIES, type Epic, type Member, type Priority, type Requirement, type ReqStatus, type Role, type Sprint, type SprintState } from '../api'
import { useApi, useProject } from '../hooks'
import { can, ROLE_HELP } from '../permissions'
import { Badge, ConfirmButton, EmptyState, ErrorNote, Field, InlineEdit, PrioritySelect, Section, Skeleton, SummaryBar, plural, useAction } from '../ui'
import NotFound from './NotFound'

type Tab = 'requirements' | 'sprints' | 'history' | 'members'
const TABS: { key: Tab; label: string }[] = [
  { key: 'requirements', label: 'Requirements' }, { key: 'sprints', label: 'Sprints' },
  { key: 'history', label: 'History' }, { key: 'members', label: 'Members' },
]

export default function ProjectPage() {
  const { projectId } = useParams()
  const { data: project, error, reload } = useProject(projectId)
  const [tab, setTab] = useState<Tab>('requirements')
  const { error: actionError, run } = useAction()
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')
  if (error) return <NotFound />
  if (!project) return <Skeleton rows={4} />
  const role = project.role

  return (
    <>
      <div className="crumbs"><Link to="/">Projects</Link></div>
      <div className="title-row">
        {renaming ? (
          <form className="row tight" onSubmit={async e => {
            e.preventDefault()
            if (name.trim() && await run(() => api(`/projects/${project.id}`, 'PUT', { name: name.trim(), description: project.description }))) { setRenaming(false); reload() }
          }}>
            <input autoFocus aria-label="Project name" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Escape' && setRenaming(false)} />
            <button className="btn primary" disabled={!name.trim()}>Save</button>
            <button type="button" className="btn ghost" onClick={() => setRenaming(false)}>Cancel</button>
          </form>
        ) : (
          <>
            <h1>{project.name}</h1><Badge value={role} />{project.isArchived && <Badge value="Planned" />}
            {can(role, 'ManageProject') && <button className="btn ghost" onClick={() => { setName(project.name); setRenaming(true) }}>Rename</button>}
          </>
        )}
      </div>
      {project.description && <p className="muted">{project.description}</p>}
      <ErrorNote error={actionError} />
      {project.isArchived && <div className="banner">This project is archived. Restore it from the project list to keep working.</div>}

      <div className="tabs" role="tablist">
        {TABS.map(t => <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>{t.label}</button>)}
      </div>
      {tab === 'requirements' && <RequirementsTab projectId={project.id} role={role} onChange={reload} />}
      {tab === 'sprints' && <SprintsTab projectId={project.id} role={role} />}
      {tab === 'history' && <HistoryTab projectId={project.id} />}
      {tab === 'members' && <MembersTab projectId={project.id} role={role} />}
    </>
  )
}

function RequirementsTab({ projectId, role, onChange }: { projectId: string; role: Role; onChange: () => void }) {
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
  const [showNew, setShowNew] = useState(false)
  const canEpics = can(role, 'ManageEpics')
  const canReq = can(role, 'WriteRequirements')
  const refresh = () => { epics.reload(); reqs.reload(); onChange() }

  return (
    <>
      {canReq && showNew && (
        <Section title="New requirement">
          <form onSubmit={async e => {
            e.preventDefault()
            const target = reqEpic || epics.data?.[0]?.id
            if (!target) return
            if (await run(() => api(`/epics/${target}/requirements`, 'POST', { title: reqTitle, acceptanceCriteria: criteria, priority: reqPriority }))) {
              setReqTitle(''); setCriteria(''); setShowNew(false); refresh()
            }
          }}>
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div className="grow"><Field label="Title"><input value={reqTitle} onChange={e => setReqTitle(e.target.value)} /></Field></div>
              <Field label="Epic"><select value={reqEpic} onChange={e => setReqEpic(e.target.value)}>{epics.data?.map(ep => <option key={ep.id} value={ep.id}>{ep.name}</option>)}</select></Field>
              <Field label="Priority"><PrioritySelect value={reqPriority} onChange={setReqPriority} /></Field>
            </div>
            <Field label="Acceptance criteria"><textarea value={criteria} onChange={e => setCriteria(e.target.value)} /></Field>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn primary" disabled={!reqTitle.trim() || !epics.data?.length}>Add requirement</button>
              {!epics.data?.length && <span className="muted">Create an epic first.</span>}
            </div>
          </form>
        </Section>
      )}

      <Section title="Requirements" actions={canReq && <button className="btn" aria-expanded={showNew} onClick={() => setShowNew(!showNew)}>{showNew ? 'Close form' : 'New requirement'}</button>}>
        <div className="row">
          <input aria-label="Search title" placeholder="Search title…" value={q} onChange={e => setQ(e.target.value)} />
          <select aria-label="Filter by epic" value={epicId} onChange={e => setEpicId(e.target.value)}>
            <option value="">All epics</option>{epics.data?.map(ep => <option key={ep.id} value={ep.id}>{ep.name}</option>)}
          </select>
          <select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {(['WaitingForTests', 'Verified', 'Failed'] as ReqStatus[]).map(s => <option key={s} value={s}>{s === 'WaitingForTests' ? 'Waiting for tests' : s}</option>)}
          </select>
          <select aria-label="Filter by priority" value={priority} onChange={e => setPriority(e.target.value)}>
            <option value="">All priorities</option>{PRIORITIES.map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
        <ErrorNote error={reqs.error} />
        {!reqs.data && <Skeleton />}
        {reqs.data?.length === 0 && <EmptyState title="No requirements match">{canReq ? 'Add one above, or clear the filters.' : 'Clear the filters, or ask an analyst to add requirements.'}</EmptyState>}
        {reqs.data && reqs.data.length > 0 && (
          <div className="table-wrap"><table>
            <thead><tr><th>Requirement</th><th>Epic</th><th>Priority</th><th>Status</th><th>Tests</th></tr></thead>
            <tbody>
              {reqs.data.map(r => (
                <tr key={r.id}>
                  <td><Link to={`/projects/${projectId}/requirements/${r.id}`}>{r.title}</Link></td>
                  <td>{r.epicName}</td><td><Badge value={r.priority} /></td><td><Badge value={r.status} /></td><td>{r.testCount}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Section>

      <Section title="Epics">
        {canEpics && (
          <form className="row" onSubmit={async e => {
            e.preventDefault()
            if (await run(() => api(`/projects/${projectId}/epics`, 'POST', { name: epicName, priority: epicPriority }))) { setEpicName(''); refresh() }
          }}>
            <input className="grow" aria-label="New epic name" placeholder="New epic" value={epicName} onChange={e => setEpicName(e.target.value)} />
            <PrioritySelect label="Epic priority" value={epicPriority} onChange={setEpicPriority} />
            <button className="btn primary" disabled={!epicName.trim()}>Add epic</button>
          </form>
        )}
        {!epics.data && <Skeleton rows={2} />}
        {epics.data?.length === 0 && <EmptyState title="No epics yet">{canEpics ? 'Epics group requirements. Add the first one above.' : 'A manager creates epics.'}</EmptyState>}
        {epics.data && epics.data.length > 0 && (
          <div className="table-wrap"><table><tbody>
            {epics.data.map(ep => (
              <tr key={ep.id}>
                <td><InlineEdit value={ep.name} disabled={!canEpics} onSave={async v => { await run(() => api(`/epics/${ep.id}`, 'PUT', { name: v, description: ep.description, priority: ep.priority })); refresh() }} /></td>
                <td>{canEpics
                  ? <PrioritySelect label={`Priority of ${ep.name}`} value={ep.priority} onChange={async p => { await run(() => api(`/epics/${ep.id}`, 'PUT', { name: ep.name, description: ep.description, priority: p })); refresh() }} />
                  : <Badge value={ep.priority} />}</td>
                <td className="muted">{plural(ep.requirementCount, 'requirement')}</td>
                <td className="right">{canEpics && <ConfirmButton label="Delete" confirmLabel="Delete epic and requirements" onConfirm={async () => { await run(() => api(`/epics/${ep.id}`, 'DELETE')); refresh() }} />}</td>
              </tr>
            ))}
          </tbody></table></div>
        )}
        <ErrorNote error={error ?? epics.error} />
      </Section>
    </>
  )
}

function SprintsTab({ projectId, role }: { projectId: string; role: Role }) {
  const sprints = useApi<Sprint[]>(`/projects/${projectId}/sprints`)
  const reqs = useApi<Requirement[]>(`/projects/${projectId}/requirements`)
  const { error, run } = useAction()
  const [name, setName] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [showNew, setShowNew] = useState(false)
  const canSprints = can(role, 'ManageSprints')
  const refresh = () => { sprints.reload(); reqs.reload() }

  return (
    <>
      {canSprints && (
        <div className="row between" style={{ marginTop: 16 }}>
          <span className="muted">Group requirements into sprints and follow their live status.</span>
          <button className="btn" aria-expanded={showNew} onClick={() => setShowNew(!showNew)}>{showNew ? 'Close form' : 'New sprint'}</button>
        </div>
      )}
      {canSprints && showNew && (
        <Section title="New sprint">
          <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={async e => {
            e.preventDefault()
            if (await run(() => api(`/projects/${projectId}/sprints`, 'POST', { name, startDate: start || null, endDate: end || null }))) { setName(''); setStart(''); setEnd(''); setShowNew(false); refresh() }
          }}>
            <div className="grow"><Field label="Name"><input value={name} onChange={e => setName(e.target.value)} /></Field></div>
            <Field label="Start"><input type="date" value={start} onChange={e => setStart(e.target.value)} /></Field>
            <Field label="End"><input type="date" value={end} onChange={e => setEnd(e.target.value)} /></Field>
            <button className="btn primary" disabled={!name.trim()}>Create sprint</button>
          </form>
          <ErrorNote error={error} />
        </Section>
      )}
      {!sprints.data && <Skeleton />}
      {sprints.data?.length === 0 && <EmptyState title="No sprints yet">{canSprints ? 'Create a sprint, then add requirements to it.' : 'A manager creates sprints.'}</EmptyState>}
      {sprints.data?.map(s => {
        const inSprint = reqs.data?.filter(r => r.sprintId === s.id) ?? []
        const backlog = reqs.data?.filter(r => r.sprintId !== s.id) ?? []
        return (
          <Section key={s.id} title={s.name} actions={
            <div className="row">
              {canSprints
                ? <select aria-label={`State of ${s.name}`} value={s.state} onChange={async e => { await run(() => api(`/sprints/${s.id}`, 'PUT', { name: s.name, startDate: s.startDate, endDate: s.endDate, state: e.target.value as SprintState })); refresh() }}>
                    {['Planned', 'Active', 'Completed'].map(x => <option key={x}>{x}</option>)}</select>
                : <Badge value={s.state} />}
              <Link className="btn" to={`/projects/${projectId}/sprints/${s.id}`}>Open board</Link>
            </div>}>
            <p className="muted">{s.startDate ?? 'No start'} → {s.endDate ?? 'No end'}</p>
            <SummaryBar s={s.summary} />
            {inSprint.length === 0 && <p className="muted" style={{ marginTop: 12 }}>No requirements in this sprint.</p>}
            {inSprint.length > 0 && (
              <div className="table-wrap"><table><tbody>
                {inSprint.map(r => (
                  <tr key={r.id}>
                    <td><Link to={`/projects/${projectId}/requirements/${r.id}`}>{r.title}</Link></td>
                    <td><Badge value={r.status} /></td>
                    <td className="right">{canSprints && <button className="btn ghost danger" onClick={async () => { await run(() => api(`/sprints/${s.id}/requirements/${r.id}`, 'DELETE')); refresh() }}>Remove</button>}</td>
                  </tr>
                ))}
              </tbody></table></div>
            )}
            {canSprints && (
              <select style={{ marginTop: 12 }} aria-label={`Add requirement to ${s.name}`} value="" onChange={async e => {
                if (e.target.value) { await run(() => api(`/sprints/${s.id}/requirements/${e.target.value}`, 'POST')); refresh() }
              }}>
                <option value="">Add a requirement…</option>
                {backlog.map(r => <option key={r.id} value={r.id}>{r.title}{r.sprintId ? ' (in another sprint)' : ''}</option>)}
              </select>
            )}
          </Section>
        )
      })}
    </>
  )
}

interface HistoryRow { id: string; executedAt: string; testTitle: string; executedBy: string | null; failed: number; passed: number }

function HistoryTab({ projectId }: { projectId: string }) {
  const { data, error } = useApi<HistoryRow[]>(`/projects/${projectId}/history`)
  return (
    <Section title="Recent test runs">
      <ErrorNote error={error} />
      {!data && !error && <Skeleton />}
      {data?.length === 0 && <EmptyState title="No runs yet">Results appear here after QA runs a test.</EmptyState>}
      {data && data.length > 0 && (
        <div className="table-wrap"><table>
          <thead><tr><th>When</th><th>Test</th><th>By</th><th>Result</th></tr></thead>
          <tbody>
            {data.map(r => (
              <tr key={r.id}>
                <td>{new Date(r.executedAt).toLocaleString()}</td><td>{r.testTitle}</td><td>{r.executedBy ?? '—'}</td>
                <td><Badge value={r.failed > 0 ? 'Failed' : 'Passed'} /> <span className="muted">{r.passed} passed, {r.failed} failed</span></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Section>
  )
}

function MembersTab({ projectId, role }: { projectId: string; role: Role }) {
  const members = useApi<Member[]>(`/projects/${projectId}/members`)
  const { error, run } = useAction()
  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState<Role>('QA')
  const manage = can(role, 'ManageMembers')

  return (
    <>
      {manage && (
        <Section title="Add a member">
          <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={async e => {
            e.preventDefault()
            if (await run(() => api(`/projects/${projectId}/members`, 'POST', { email, role: newRole }))) { setEmail(''); members.reload() }
          }}>
            <div className="grow"><Field label="Email" hint="The person must have registered first."><input type="email" value={email} onChange={e => setEmail(e.target.value)} /></Field></div>
            <Field label="Role">
              <select value={newRole} onChange={e => setNewRole(e.target.value as Role)}>
                {(['Manager', 'Analyst', 'QA'] as Role[]).map(r => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <button className="btn primary" disabled={!email.trim()}>Add</button>
          </form>
          <p className="muted" style={{ marginTop: 8 }}>{ROLE_HELP[newRole]}.</p>
        </Section>
      )}
      <Section title="Members">
        <ErrorNote error={error ?? members.error} />
        {!members.data && <Skeleton rows={2} />}
        {members.data && (
          <div className="table-wrap"><table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th /></tr></thead>
            <tbody>
              {members.data.map(m => (
                <tr key={m.userId}>
                  <td>{m.name}</td><td className="muted">{m.email}</td>
                  <td>{manage
                    ? <select aria-label={`Role of ${m.name}`} value={m.role} onChange={async e => { await run(() => api(`/projects/${projectId}/members/${m.userId}`, 'PUT', { role: e.target.value })); members.reload() }}>
                        {(['Manager', 'Analyst', 'QA'] as Role[]).map(r => <option key={r}>{r}</option>)}</select>
                    : <Badge value={m.role} />}</td>
                  <td className="right">{manage && <ConfirmButton label="Remove" confirmLabel="Remove member" onConfirm={async () => { await run(() => api(`/projects/${projectId}/members/${m.userId}`, 'DELETE')); members.reload() }} />}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Section>
    </>
  )
}
