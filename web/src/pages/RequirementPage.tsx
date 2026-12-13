import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, type Priority, type Requirement, type TestRow } from '../api'
import { useApi, useProject } from '../hooks'
import { can } from '../permissions'
import { Badge, ConfirmButton, EmptyState, ErrorNote, Field, PrioritySelect, Section, Skeleton, useAction } from '../ui'
import NotFound from './NotFound'

interface Detail { requirement: Requirement; tests: TestRow[] }

export default function RequirementPage() {
  const { projectId, requirementId } = useParams()
  const navigate = useNavigate()
  const { data: project } = useProject(projectId)
  const { data, error, reload } = useApi<Detail>(`/requirements/${requirementId}`)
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
  const editReq = can(project.role, 'WriteRequirements')
  const editTests = can(project.role, 'WriteTests')

  return (
    <>
      <div className="crumbs"><Link to="/">Projects</Link> / <Link to={`/projects/${projectId}`}>{project.name}</Link></div>
      <div className="title-row"><h1>{r.title}</h1><Badge value={r.status} /></div>
      <p className="muted">Epic: {r.epicName}. {why}</p>

      <div className="split">
        <div>
      <Section title={`Test cases (${data.tests.length})`}>
        {editTests && (
          <form className="row" onSubmit={async e => {
            e.preventDefault()
            if (await run(() => api(`/requirements/${r.id}/tests`, 'POST', { title: testTitle, steps: [] }))) { setTestTitle(''); reload() }
          }}>
            <input className="grow" aria-label="New test case title" placeholder="New test case title" value={testTitle} onChange={e => setTestTitle(e.target.value)} />
            <button className="btn primary" disabled={!testTitle.trim()}>Add test</button>
          </form>
        )}
        {data.tests.length === 0 && <EmptyState title="No tests yet">The requirement stays “waiting for tests” until tests exist and pass.{editTests ? '' : ' QA adds them.'}</EmptyState>}
        {data.tests.length > 0 && (
          <div className="table-wrap"><table><tbody>
            {data.tests.map(t => (
              <tr key={t.id}>
                <td><Link to={`/projects/${projectId}/requirements/${r.id}/tests/${t.id}`}>{t.title}</Link></td>
                <td className="muted">{t.stepCount} steps</td><td><Badge value={t.status} /></td>
                <td className="right">{editTests && <>
                  <button className="btn ghost" onClick={async () => { await run(() => api(`/tests/${t.id}/copy`, 'POST')); reload() }}>Copy</button>
                  <ConfirmButton label="Delete" onConfirm={async () => { await run(() => api(`/tests/${t.id}`, 'DELETE')); reload() }} />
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
              : <span className="muted">Your role ({project.role}) can read this requirement but not edit it.</span>}
            {editReq && <ConfirmButton label="Delete requirement" confirmLabel="Delete" onConfirm={async () => {
              if (await run(() => api(`/requirements/${r.id}`, 'DELETE'))) navigate(`/projects/${projectId}`)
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
