import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, type Priority, type Requirement, type TestRow } from '../api'
import { useApi, useProject } from '../hooks'
import { can, readOnlyReason, writeRole } from '../permissions'
import { Badge, ConfirmButton, EmptyState, ErrorNote, Field, PrioritySelect, Section, Skeleton, plural, useAction } from '../ui'
import NotFound from './NotFound'

interface Detail { requirement: Requirement; tests: TestRow[] }

export default function RequirementPage() {
  const { projectId, requirementId } = useParams()
  const navigate = useNavigate()
  const { data: project } = useProject(projectId)
  const { data, error, reload } = useApi<Detail>(`/requirements/${requirementId}`)
  const allTests = useApi<TestRow[]>(`/projects/${projectId}/tests`)
  const { error: actionError, run } = useAction()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [criteria, setCriteria] = useState('')
  const [priority, setPriority] = useState<Priority>('Medium')
  const [testTitle, setTestTitle] = useState('')

  useEffect(() => {
    if (data) {
      setTitle(data.requirement.title); setDescription(data.requirement.description)
      setCriteria(data.requirement.acceptanceCriteria); setPriority(data.requirement.priority)
    }
  }, [data?.requirement.id, data?.requirement.title]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <NotFound />
  if (!data || !project) return <Skeleton rows={4} />
  const r = data.requirement
  const n = data.tests.length
  const count = (st: string) => data.tests.filter(t => t.status === st).length
  const why = n === 0 ? 'No tests yet, so it waits for tests.'
    : count('Failed') > 0 ? `${count('Failed')} of ${n} tests failed.`
    : count('Passed') === n ? `All ${n} tests passed.`
    : `${count('NotRun')} of ${n} tests not run yet.`
  const linkable = (allTests.data ?? []).filter(t => !data.tests.some(x => x.id === t.id))
  const editReq = can(writeRole(project), 'WriteRequirements')
  const editTests = can(writeRole(project), 'WriteTests')

  return (
    <>
      <div className="crumbs"><Link to={`/projects/${projectId}/requirements`}>← Requirements</Link></div>
      <div className="title-row"><h1>{r.title}</h1><Badge value={r.status} /></div>
      <p className="muted">Epic: {r.epicName}. {why}</p>

      <div className="split">
        <div>
      <Section title={`Tests covering this requirement (${data.tests.length})`}>
        {editTests && (
          <form className="row" onSubmit={async e => {
            e.preventDefault()
            if (await run(() => api(`/requirements/${r.id}/tests`, 'POST', { title: testTitle, steps: [] }))) { setTestTitle(''); reload(); allTests.reload() }
          }}>
            <input className="grow" aria-label="New test title" placeholder="New test title" value={testTitle} onChange={e => setTestTitle(e.target.value)} />
            <button className="btn primary" disabled={!testTitle.trim()}>Create test</button>
          </form>
        )}
        {editTests && linkable.length > 0 && (
          <select style={{ marginTop: 12 }} aria-label="Link an existing test" value="" onChange={async e => {
            if (e.target.value) { await run(() => api(`/tests/${e.target.value}/requirements/${r.id}`, 'POST')); reload(); allTests.reload() }
          }}>
            <option value="">Link an existing test…</option>
            {linkable.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        )}
        {data.tests.length === 0 && <EmptyState title="No tests yet">The requirement stays “waiting for tests” until tests exist and pass.{editTests ? '' : ' QA adds them.'}</EmptyState>}
        {data.tests.length > 0 && (
          <div className="table-wrap"><table><tbody>
            {data.tests.map(t => (
              <tr key={t.id}>
                <td><Link to={`/projects/${projectId}/tests/${t.id}`}>{t.title}</Link></td>
                <td className="muted">{plural(t.stepCount, 'step')}</td><td><Badge value={t.status} /></td>
                <td className="right">{editTests && <>
                  <button className="btn ghost" onClick={async () => { await run(() => api(`/tests/${t.id}/copy`, 'POST')); reload(); allTests.reload() }}>Copy</button>
                  <ConfirmButton label="Unlink" confirmLabel="Unlink test" onConfirm={async () => { await run(() => api(`/tests/${t.id}/requirements/${r.id}`, 'DELETE')); reload(); allTests.reload() }} />
                </>}</td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </Section>
        </div>
        <div>
      <Section title="Details">
        <form onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/requirements/${r.id}`, 'PUT', { title, description, acceptanceCriteria: criteria, priority }))) reload()
        }}>
          <Field label="Title"><input value={title} readOnly={!editReq} onChange={e => setTitle(e.target.value)} /></Field>
          <Field label="Description"><textarea value={description} readOnly={!editReq} onChange={e => setDescription(e.target.value)} /></Field>
          <Field label="Acceptance criteria"><textarea value={criteria} readOnly={!editReq} onChange={e => setCriteria(e.target.value)} /></Field>
          <div className="row" style={{ marginTop: 14 }}>
            {editReq ? <PrioritySelect value={priority} onChange={setPriority} /> : <Badge value={priority} />}
            {editReq
              ? <button className="btn primary" disabled={!title.trim()}>Save changes</button>
              : <span className="muted">{readOnlyReason(project)}</span>}
            {editReq && <ConfirmButton label="Delete requirement" confirmLabel="Delete" onConfirm={async () => {
              if (await run(() => api(`/requirements/${r.id}`, 'DELETE'))) navigate(`/projects/${projectId}/requirements`)
            }} />}
          </div>
        </form>
        <ErrorNote error={actionError} />
      </Section>

        </div>
      </div>
    </>
  )
}
