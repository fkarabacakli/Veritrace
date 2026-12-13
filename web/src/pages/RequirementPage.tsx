import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, type Priority, type Requirement, type TestRow } from '../api'
import { useApi } from '../hooks'
import { Badge, ErrorNote, PrioritySelect, Section, useAction } from '../ui'

interface Detail { requirement: Requirement; tests: TestRow[] }

export default function RequirementPage() {
  const { projectId, requirementId } = useParams()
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

  if (error) return <p className="error">{error}</p>
  if (!data) return <p className="muted">Loading…</p>
  const r = data.requirement

  return (
    <>
      <Link to={`/projects/${projectId}`}>← Back to project</Link>
      <h1>{r.title} <Badge value={r.status} /></h1>
      <p className="muted">Epic: {r.epicName}</p>

      <Section title="Details">
        <form className="stack" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/requirements/${r.id}`, 'PUT', { title, description, acceptanceCriteria: criteria, priority }))) reload()
        }}>
          <label className="f">Title<input style={{ width: '100%' }} value={title} onChange={e => setTitle(e.target.value)} /></label>
          <label className="f">Description<textarea value={description} onChange={e => setDescription(e.target.value)} /></label>
          <label className="f">Acceptance criteria<textarea value={criteria} onChange={e => setCriteria(e.target.value)} /></label>
          <div className="row"><PrioritySelect value={priority} onChange={setPriority} /><button className="primary" disabled={!title.trim()}>Save</button></div>
        </form>
        <ErrorNote error={actionError} />
      </Section>

      <Section title={`Test cases (${data.tests.length})`}>
        <form className="row" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/requirements/${r.id}/tests`, 'POST', { title: testTitle, steps: [] }))) { setTestTitle(''); reload() }
        }}>
          <input className="grow" placeholder="New test case title" value={testTitle} onChange={e => setTestTitle(e.target.value)} />
          <button className="primary" disabled={!testTitle.trim()}>Add test</button>
        </form>
        {data.tests.length === 0 && <p className="muted">No tests yet. A requirement stays “waiting for tests” until it has passing tests.</p>}
        <table>
          <tbody>
            {data.tests.map(t => (
              <tr key={t.id}>
                <td><Link to={`/projects/${projectId}/requirements/${r.id}/tests/${t.id}`}>{t.title}</Link></td>
                <td className="muted">{t.stepCount} steps</td><td><Badge value={t.status} /></td>
                <td>
                  <button className="link" onClick={async () => { await run(() => api(`/tests/${t.id}/copy`, 'POST')); reload() }}>Copy</button>
                  <button className="link danger" onClick={async () => { if (confirm('Delete this test?')) { await run(() => api(`/tests/${t.id}`, 'DELETE')); reload() } }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}
