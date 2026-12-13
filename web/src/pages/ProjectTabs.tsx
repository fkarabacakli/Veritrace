import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { api, PRIORITIES, type Summary, type Epic, type Member, type TestRow, type Priority, type Project, type Requirement, type ReqStatus, type Role, type Sprint, type SprintState } from '../api'
import { useApi } from '../hooks'
import { can, ROLE_HELP, writeRole } from '../permissions'
import { Badge, ConfirmButton, EmptyState, ErrorNote, Field, InlineEdit, PrioritySelect, Section, Skeleton, SummaryBar, plural, useAction } from '../ui'

const closed = (s: Sprint) => s.state === 'Completed'

export interface ProjectCtx { project: Project; reload: () => void; reloadSprints: () => void }
const useCtx = () => useOutletContext<ProjectCtx>()

export function OverviewPage() {
  const { project } = useCtx()
  return <><h1>Overview</h1><OverviewTab projectId={project.id} /></>
}
export function RequirementsPage() {
  const { project, reload } = useCtx()
  return <><h1>Requirements</h1><RequirementsTab projectId={project.id} role={writeRole(project)} onChange={reload} /></>
}
export function SprintsPage() {
  const { project, reloadSprints } = useCtx()
  return <><h1>Sprints</h1><SprintsTab projectId={project.id} role={writeRole(project)} onChange={reloadSprints} /></>
}
export function TestsPage() {
  const { project } = useCtx()
  return <><h1>Tests</h1><TestsTab projectId={project.id} role={writeRole(project)} /></>
}
export function HistoryPage() {
  const { project } = useCtx()
  return <><h1>History</h1><HistoryTab projectId={project.id} /></>
}
export function MembersPage() {
  const { project } = useCtx()
  return <><h1>Members</h1><MembersTab projectId={project.id} role={writeRole(project)} /></>
}

function RequirementsTab({ projectId, role, onChange }: { projectId: string; role: Role | undefined; onChange: () => void }) {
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

      <Section title="All requirements" actions={canReq && <button className="btn" aria-expanded={showNew} onClick={() => setShowNew(!showNew)}>{showNew ? 'Close form' : 'New requirement'}</button>}>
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

function SprintsTab({ projectId, role, onChange }: { projectId: string; role: Role | undefined; onChange: () => void }) {
  const sprints = useApi<Sprint[]>(`/projects/${projectId}/sprints`)
  const reqs = useApi<Requirement[]>(`/projects/${projectId}/requirements`)
  const { error, run } = useAction()
  const [name, setName] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [goal, setGoal] = useState('')
  const [showNew, setShowNew] = useState(false)
  const canSprints = can(role, 'ManageSprints')
  const refresh = () => { sprints.reload(); reqs.reload(); onChange() }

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
            if (await run(() => api(`/projects/${projectId}/sprints`, 'POST', { name, goal, startDate: start || null, endDate: end || null }))) { setName(''); setGoal(''); setStart(''); setEnd(''); setShowNew(false); refresh() }
          }}>
            <div className="grow"><Field label="Name"><input value={name} onChange={e => setName(e.target.value)} /></Field></div>
            <Field label="Start"><input type="date" value={start} onChange={e => setStart(e.target.value)} /></Field>
            <Field label="End"><input type="date" value={end} onChange={e => setEnd(e.target.value)} /></Field>
            <div className="grow"><Field label="Goal (optional)"><input value={goal} onChange={e => setGoal(e.target.value)} /></Field></div>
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
                ? <select aria-label={`State of ${s.name}`} value={s.state} onChange={async e => { await run(() => api(`/sprints/${s.id}`, 'PUT', { name: s.name, goal: s.goal, startDate: s.startDate, endDate: s.endDate, state: e.target.value as SprintState })); refresh() }}>
                    {['Planned', 'Active', 'Completed'].map(x => <option key={x}>{x}</option>)}</select>
                : <Badge value={s.state} />}
              <Link className="btn" to={`/projects/${projectId}/sprints/${s.id}`}>Open board</Link>
            </div>}>
            {s.goal && <p><strong>Goal:</strong> {s.goal}</p>}
            <p className="muted">{s.startDate ?? 'No start'} → {s.endDate ?? 'No end'}</p>
            {closed(s) && <p className="muted">This sprint is completed and read-only. Reopen it to change its requirements.</p>}
            <SummaryBar s={s.summary} />
            {inSprint.length === 0 && <p className="muted" style={{ marginTop: 12 }}>No requirements in this sprint.</p>}
            {inSprint.length > 0 && (
              <div className="table-wrap"><table><tbody>
                {inSprint.map(r => (
                  <tr key={r.id}>
                    <td><Link to={`/projects/${projectId}/requirements/${r.id}`}>{r.title}</Link></td>
                    <td><Badge value={r.status} /></td>
                    <td className="right">{canSprints && !closed(s) && <button className="btn ghost danger" onClick={async () => { await run(() => api(`/sprints/${s.id}/requirements/${r.id}`, 'DELETE')); refresh() }}>Remove</button>}</td>
                  </tr>
                ))}
              </tbody></table></div>
            )}
            {canSprints && !closed(s) && (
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

function TestsTab({ projectId, role }: { projectId: string; role: Role | undefined }) {
  const tests = useApi<TestRow[]>(`/projects/${projectId}/tests`)
  const reqs = useApi<Requirement[]>(`/projects/${projectId}/requirements`)
  const { error, run } = useAction()
  const [showNew, setShowNew] = useState(false)
  const [title, setTitle] = useState('')
  const [covers, setCovers] = useState('')
  const canTests = can(role, 'WriteTests')

  return (
    <>
      {canTests && (
        <div className="row between" style={{ marginTop: 16 }}>
          <span className="muted">A test can cover several requirements. Its result counts for each of them.</span>
          <button className="btn" aria-expanded={showNew} onClick={() => setShowNew(!showNew)}>{showNew ? 'Close form' : 'New test'}</button>
        </div>
      )}
      {canTests && showNew && (
        <Section title="New test">
          <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={async e => {
            e.preventDefault()
            if (await run(() => api(`/projects/${projectId}/tests`, 'POST', { title, requirementIds: covers ? [covers] : [] }))) { setTitle(''); setCovers(''); setShowNew(false); tests.reload() }
          }}>
            <div className="grow"><Field label="Title"><input value={title} onChange={e => setTitle(e.target.value)} /></Field></div>
            <Field label="Covers requirement (optional)">
              <select value={covers} onChange={e => setCovers(e.target.value)}>
                <option value="">None yet</option>{reqs.data?.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
              </select>
            </Field>
            <button className="btn primary" disabled={!title.trim()}>Create test</button>
          </form>
        </Section>
      )}
      <Section title="All tests">
        <ErrorNote error={error ?? tests.error} />
        {!tests.data && !tests.error && <Skeleton />}
        {tests.data?.length === 0 && <EmptyState title="No tests yet">{canTests ? 'Create a test, then link it to the requirements it covers.' : 'QA writes the tests.'}</EmptyState>}
        {tests.data && tests.data.length > 0 && (
          <div className="table-wrap"><table>
            <thead><tr><th>Test</th><th>Covers</th><th>Steps</th><th>Status</th></tr></thead>
            <tbody>
              {tests.data.map(t => (
                <tr key={t.id}>
                  <td><Link to={`/projects/${projectId}/tests/${t.id}`}>{t.title}</Link></td>
                  <td>{t.requirements?.length
                    ? t.requirements.map((r, i) => <span key={r.id}>{i > 0 && ', '}<Link to={`/projects/${projectId}/requirements/${r.id}`}>{r.title}</Link></span>)
                    : <span className="muted">No requirement yet</span>}</td>
                  <td>{t.stepCount}</td><td><Badge value={t.status} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Section>
    </>
  )
}

interface Dashboard {
  counts: { epics: number; requirements: number; tests: number; sprints: number }
  requirements: Summary
  tests: { total: number; passed: number; failed: number; notRun: number }
  gaps: { requirementsWithoutTests: number; testsWithoutRequirements: number }
  activeSprints: { id: string; name: string; state: string; goal: string; endDate: string | null; summary: Summary }[]
  recent: { id: string; executedAt: string; testCaseId: string; testTitle: string; executedBy: string | null; failed: number; passed: number }[]
}

function OverviewTab({ projectId }: { projectId: string }) {
  // Polls so a result recorded by QA shows up here without a reload.
  const { data: d, error } = useApi<Dashboard>(`/projects/${projectId}/dashboard`, 5000)
  const base = `/projects/${projectId}`
  if (error) return <ErrorNote error={error} />
  if (!d) return <Skeleton rows={4} />
  const empty = d.counts.requirements === 0

  return (
    <>
      {empty && <EmptyState title="Nothing to show yet">Add epics and requirements first. The overview fills in as tests are written and run.</EmptyState>}
      {!empty && (
        <Section title="Requirement status" actions={<Link to={`${base}/requirements`}>All requirements</Link>}>
          <SummaryBar s={d.requirements} />
          <div className="row" style={{ marginTop: 10 }}>
            <Badge value="Verified" /> <span>{d.requirements.verified}</span>
            <Badge value="Failed" /> <span>{d.requirements.failed}</span>
            <Badge value="WaitingForTests" /> <span>{d.requirements.waiting}</span>
          </div>
        </Section>
      )}

      <div className="split even">
        <Section title="Test coverage" actions={<Link to={`${base}/tests`}>All tests</Link>}>
          <dl className="facts">
            <dt>Tests</dt><dd>{d.tests.total}</dd>
            <dt>Passed</dt><dd>{d.tests.passed}</dd>
            <dt>Failed</dt><dd>{d.tests.failed}</dd>
            <dt>Not run</dt><dd>{d.tests.notRun}</dd>
          </dl>
          {d.gaps.requirementsWithoutTests > 0 && <p className="gap">{plural(d.gaps.requirementsWithoutTests, 'requirement')} without any test.</p>}
          {d.gaps.testsWithoutRequirements > 0 && <p className="gap">{plural(d.gaps.testsWithoutRequirements, 'test')} not linked to a requirement.</p>}
          {d.gaps.requirementsWithoutTests === 0 && d.gaps.testsWithoutRequirements === 0 && d.counts.requirements > 0 && <p className="muted">Every requirement has a test.</p>}
        </Section>

        <Section title="Open sprints" actions={<Link to={`${base}/sprints`}>All sprints</Link>}>
          {d.activeSprints.length === 0 && <p className="muted">No planned or active sprint.</p>}
          {d.activeSprints.map(s => (
            <div key={s.id} className="sprint-line">
              <div className="row between"><Link to={`${base}/sprints/${s.id}`}>{s.name}</Link><Badge value={s.state} /></div>
              {s.goal && <small className="muted">{s.goal}</small>}
              <SummaryBar s={s.summary} />
            </div>
          ))}
        </Section>
      </div>

      <Section title="Recent test runs" actions={<Link to={`${base}/history`}>Full history</Link>}>
        {d.recent.length === 0 && <EmptyState title="No runs yet">Results appear here after QA runs a test.</EmptyState>}
        {d.recent.length > 0 && (
          <div className="table-wrap"><table>
            <thead><tr><th>When</th><th>Test</th><th>By</th><th>Result</th></tr></thead>
            <tbody>
              {d.recent.map(r => (
                <tr key={r.id}>
                  <td>{new Date(r.executedAt).toLocaleString()}</td>
                  <td><Link to={`${base}/tests/${r.testCaseId}`}>{r.testTitle}</Link></td><td>{r.executedBy ?? '—'}</td>
                  <td><Badge value={r.failed > 0 ? 'Failed' : 'Passed'} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Section>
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

function MembersTab({ projectId, role }: { projectId: string; role: Role | undefined }) {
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
      <Section title="People with access">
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
