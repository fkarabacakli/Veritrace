import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, STATUS_LABEL, type Outcome, type Step, type TestStatus } from '../api'
import { useApi, useProject } from '../hooks'
import { can } from '../permissions'
import { Badge, EmptyState, ErrorNote, Field, Section, Skeleton, useAction } from '../ui'
import NotFound from './NotFound'

interface TestDetail { id: string; title: string; description: string; status: TestStatus; steps: (Step & { id: string })[] }
interface Run { id: string; executedAt: string; status: TestStatus; results: { testStepId: string; outcome: Outcome; note: string }[] }

export default function TestPage() {
  const { projectId, requirementId, testId } = useParams()
  const { data: project } = useProject(projectId)
  const test = useApi<TestDetail>(`/tests/${testId}`)
  const runs = useApi<Run[]>(`/tests/${testId}/runs`)
  const { error, run } = useAction()
  const [title, setTitle] = useState('')
  const [steps, setSteps] = useState<Step[]>([])
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [saved_, setSavedMsg] = useState<string | null>(null)

  useEffect(() => {
    if (test.data) { setTitle(test.data.title); setSteps(test.data.steps.map(s => ({ ...s }))) }
  }, [test.data])

  if (test.error) return <NotFound />
  if (!test.data || !project) return <Skeleton rows={4} />
  const saved = test.data.steps
  const editable = can(project.role, 'WriteTests')
  const runnable = can(project.role, 'RunTests')
  const update = (i: number, patch: Partial<Step>) => setSteps(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= steps.length) return
    const next = [...steps]; [next[i], next[j]] = [next[j], next[i]]; setSteps(next)
  }
  const save = async () => { if (await run(() => api(`/tests/${testId}`, 'PUT', { title, description: test.data!.description, steps }))) test.reload() }
  const submitRun = async () => {
    const results = saved.map(s => ({ stepId: s.id, outcome: outcomes[s.id] ?? 'NotRun', note: notes[s.id] ?? '' }))
    let status = ''
    if (await run(async () => { status = (await api<{ status: string }>(`/tests/${testId}/runs`, 'POST', { results })).status })) {
      setOutcomes({}); setNotes({}); test.reload(); runs.reload()
      setSavedMsg(`Result saved. The test is now ${STATUS_LABEL[status]?.toLowerCase() ?? status}.`)
    }
  }

  return (
    <>
      <div className="crumbs">
        <Link to="/">Projects</Link> / <Link to={`/projects/${projectId}`}>{project.name}</Link> / <Link to={`/projects/${projectId}/requirements/${requirementId}`}>Requirement</Link>
      </div>
      <div className="title-row"><h1>{test.data.title}</h1><Badge value={test.data.status} /></div>

      <Section title="Run this test">
        {saved.length === 0 && <EmptyState title="Nothing to run">Add and save steps first.</EmptyState>}
        {saved.length > 0 && (
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>Step</th><th>Result</th><th>Note</th></tr></thead>
            <tbody>
              {saved.map((s, i) => (
                <tr key={s.id}>
                  <td>{i + 1}</td>
                  <td>{s.action}{s.expected && <div className="muted">Expected: {s.expected}</div>}</td>
                  <td>
                    <select aria-label={`Result of step ${i + 1}`} disabled={!runnable} value={outcomes[s.id] ?? 'NotRun'} onChange={e => setOutcomes({ ...outcomes, [s.id]: e.target.value as Outcome })}>
                      <option value="NotRun">Not run</option><option value="Passed">Passed</option><option value="Failed">Failed</option>
                    </select>
                  </td>
                  <td><input aria-label={`Note for step ${i + 1}`} disabled={!runnable} placeholder="Optional" value={notes[s.id] ?? ''} onChange={e => setNotes({ ...notes, [s.id]: e.target.value })} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {runnable
          ? <div className="row" style={{ marginTop: 12 }}>
              <button className="btn primary" disabled={saved.length === 0} onClick={submitRun}>Save result</button>
              <span className="ok-note" role="status">{saved_}</span>
            </div>
          : <p className="muted" style={{ marginTop: 12 }}>Your role ({project.role}) can read results but not record them.</p>}
      </Section>

      <Section title="Steps" actions={editable && <button className="btn primary" onClick={save} disabled={!title.trim()}>Save steps</button>}>
        <Field label="Test title"><input value={title} disabled={!editable} onChange={e => setTitle(e.target.value)} /></Field>
        {steps.length === 0 && <EmptyState title="No steps yet">{editable ? 'Add the first step below.' : 'QA adds the steps.'}</EmptyState>}
        {steps.length > 0 && (
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>Action</th><th>Expected result</th><th /></tr></thead>
            <tbody>
              {steps.map((s, i) => (
                <tr key={s.id ?? `new-${i}`}>
                  <td>{i + 1}</td>
                  <td><input style={{ width: '100%' }} aria-label={`Action of step ${i + 1}`} readOnly={!editable} value={s.action} onChange={e => update(i, { action: e.target.value })} /></td>
                  <td><input style={{ width: '100%' }} aria-label={`Expected result of step ${i + 1}`} readOnly={!editable} value={s.expected} onChange={e => update(i, { expected: e.target.value })} /></td>
                  <td className="right">{editable && <>
                    <button className="btn ghost" onClick={() => move(i, -1)} aria-label={`Move step ${i + 1} up`}>↑</button>
                    <button className="btn ghost" onClick={() => move(i, 1)} aria-label={`Move step ${i + 1} down`}>↓</button>
                    <button className="btn ghost danger" onClick={() => setSteps(steps.filter((_, j) => j !== i))}>Remove</button>
                  </>}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {editable && <button className="btn" style={{ marginTop: 12 }} onClick={() => setSteps([...steps, { action: '', expected: '' }])}>Add step</button>}
        <ErrorNote error={error} />
      </Section>

      <Section title="Run history">
        {runs.data?.length === 0 && <EmptyState title="Not run yet">Saved results appear here.</EmptyState>}
        {runs.data && runs.data.length > 0 && (
          <div className="table-wrap"><table><tbody>
            {runs.data.map(r => (
              <tr key={r.id}>
                <td>{new Date(r.executedAt).toLocaleString()}</td><td><Badge value={r.status} /></td>
                <td className="muted">{r.results.filter(x => x.outcome === 'Failed').map(x => x.note).filter(Boolean).join(' · ')}</td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </Section>
    </>
  )
}
