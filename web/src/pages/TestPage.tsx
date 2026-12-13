import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, type Outcome, type Step, type TestStatus } from '../api'
import { useApi } from '../hooks'
import { Badge, ErrorNote, Section, useAction } from '../ui'

interface TestDetail { id: string; title: string; description: string; status: TestStatus; steps: (Step & { id: string })[] }
interface Run { id: string; executedAt: string; status: TestStatus; results: { testStepId: string; outcome: Outcome; note: string }[] }

export default function TestPage() {
  const { projectId, requirementId, testId } = useParams()
  const test = useApi<TestDetail>(`/tests/${testId}`)
  const runs = useApi<Run[]>(`/tests/${testId}/runs`)
  const { error, run } = useAction()
  const [title, setTitle] = useState('')
  const [steps, setSteps] = useState<Step[]>([])
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})

  useEffect(() => {
    if (test.data) { setTitle(test.data.title); setSteps(test.data.steps.map(s => ({ ...s }))) }
  }, [test.data])

  if (test.error) return <p className="error">{test.error}</p>
  if (!test.data) return <p className="muted">Loading…</p>
  const saved = test.data.steps
  const update = (i: number, patch: Partial<Step>) => setSteps(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= steps.length) return
    const next = [...steps]; [next[i], next[j]] = [next[j], next[i]]; setSteps(next)
  }

  const save = async () => { if (await run(() => api(`/tests/${testId}`, 'PUT', { title, description: test.data!.description, steps }))) test.reload() }
  const submitRun = async () => {
    const results = saved.map(s => ({ stepId: s.id, outcome: outcomes[s.id] ?? 'NotRun', note: notes[s.id] ?? '' }))
    if (await run(() => api(`/tests/${testId}/runs`, 'POST', { results }))) {
      setOutcomes({}); setNotes({}); test.reload(); runs.reload()
    }
  }

  return (
    <>
      <Link to={`/projects/${projectId}/requirements/${requirementId}`}>← Back to requirement</Link>
      <h1>{test.data.title} <Badge value={test.data.status} /></h1>

      <Section title="Steps" actions={<button className="primary" onClick={save} disabled={!title.trim()}>Save</button>}>
        <label className="f">Title<input style={{ width: '100%' }} value={title} onChange={e => setTitle(e.target.value)} /></label>
        <table>
          <thead><tr><th>#</th><th>Action</th><th>Expected result</th><th /></tr></thead>
          <tbody>
            {steps.map((s, i) => (
              <tr key={s.id ?? `new-${i}`}>
                <td>{i + 1}</td>
                <td><input style={{ width: '100%' }} value={s.action} onChange={e => update(i, { action: e.target.value })} /></td>
                <td><input style={{ width: '100%' }} value={s.expected} onChange={e => update(i, { expected: e.target.value })} /></td>
                <td>
                  <button className="link" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                  <button className="link" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                  <button className="link danger" onClick={() => setSteps(steps.filter((_, j) => j !== i))}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => setSteps([...steps, { action: '', expected: '' }])}>+ Add step</button>
        <ErrorNote error={error} />
      </Section>

      <Section title="Run this test">
        {saved.length === 0 && <p className="muted">Add and save steps first.</p>}
        <table>
          <tbody>
            {saved.map((s, i) => (
              <tr key={s.id}>
                <td>{i + 1}</td>
                <td>{s.action}<div className="muted">{s.expected && `Expected: ${s.expected}`}</div></td>
                <td>
                  <select aria-label={`Result of step ${i + 1}`} value={outcomes[s.id] ?? 'NotRun'} onChange={e => setOutcomes({ ...outcomes, [s.id]: e.target.value as Outcome })}>
                    <option value="NotRun">Not run</option><option value="Passed">Passed</option><option value="Failed">Failed</option>
                  </select>
                </td>
                <td><input placeholder="Note" value={notes[s.id] ?? ''} onChange={e => setNotes({ ...notes, [s.id]: e.target.value })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="primary" disabled={saved.length === 0} onClick={submitRun}>Save result</button>
      </Section>

      <Section title="Run history">
        {runs.data?.length === 0 && <p className="muted">Not run yet.</p>}
        <table>
          <tbody>
            {runs.data?.map(r => (
              <tr key={r.id}>
                <td>{new Date(r.executedAt).toLocaleString()}</td><td><Badge value={r.status} /></td>
                <td className="muted">{r.results.filter(x => x.outcome === 'Failed').map(x => x.note).filter(Boolean).join(' · ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}
