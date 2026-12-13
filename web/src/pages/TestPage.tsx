import { useEffect, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, Check, ChevronRight, Minus, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { api, reqKey, STATUS_LABEL, testKey, type Outcome, type ReqRef, type Requirement, type Step, type TestStatus } from '../api'
import { useApi } from '../hooks'
import { can, readOnlyReason, writeRole } from '../permissions'
import { cn } from '../lib/utils'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input, Select } from '../components/ui/input'
import { Table, TBody, TD, TH, THead, TR } from '../components/ui/table'
import { Badge, ConfirmButton, EmptyState, ErrorNote, Field, Key, PageHeader, Skeleton, useAction } from '../ui'
import type { ProjectCtx } from './ProjectTabs'
import NotFound from './NotFound'

interface TestDetail { id: string; number: number; title: string; description: string; status: TestStatus; requirements: ReqRef[]; steps: (Step & { id: string })[] }
interface Run { id: string; runNumber: number; executedBy: string | null; executedAt: string; status: TestStatus; results: { testStepId: string; outcome: Outcome; note: string }[] }

function RunRow({ run, steps, isLatest }: { run: Run; steps: { id: string; action: string; expected: string }[]; isLatest: boolean }) {
  const [open, setOpen] = useState(isLatest)
  const outcomeOf = (id: string) => run.results.find(x => x.testStepId === id)
  const count = (o: Outcome) => steps.filter(st => (outcomeOf(st.id)?.outcome ?? 'NotRun') === o).length
  return (
    <li>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <ChevronRight className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
        <span className="w-14 font-mono text-xs text-muted-foreground tabular">Run #{run.runNumber}</span>
        <Badge value={run.status} />
        <span className="text-xs text-muted-foreground tabular">{count('Passed')} passed · {count('Failed')} failed · {count('NotRun')} not run</span>
        <span className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
          {run.executedBy && <span>{run.executedBy}</span>}
          <span className="tabular">{new Date(run.executedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
          {isLatest && <span className="rounded bg-brand/10 px-1.5 py-0.5 font-medium text-brand">Latest</span>}
        </span>
      </button>
      {open && (
        <ol className="border-t bg-muted/20 px-4 py-2">
          {steps.map((st, n) => {
            const res = outcomeOf(st.id)
            const outcome = res?.outcome ?? 'NotRun'
            return (
              <li key={st.id} className="flex items-start gap-3 py-2 text-sm">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-muted text-2xs font-semibold tabular">{n + 1}</span>
                <div className="min-w-0 flex-1"><div>{st.action}</div>{res?.note && <div className="mt-0.5 text-xs text-muted-foreground">Note: {res.note}</div>}</div>
                <Badge value={outcome} className="shrink-0" />
              </li>
            )
          })}
        </ol>
      )}
    </li>
  )
}

const OUTCOMES: { value: Outcome; label: string; icon: typeof Check; on: string }[] = [
  { value: 'Passed', label: 'Pass', icon: Check, on: 'bg-success text-white border-success' },
  { value: 'Failed', label: 'Fail', icon: X, on: 'bg-danger text-white border-danger' },
  { value: 'NotRun', label: 'Skip', icon: Minus, on: 'bg-muted text-foreground border-input' },
]

export default function TestPage() {
  const { testId } = useParams()
  const { project } = useOutletContext<ProjectCtx>()
  const base = `/projects/${project.id}`
  const navigate = useNavigate()
  const test = useApi<TestDetail>(`/tests/${testId}`)
  const runs = useApi<Run[]>(`/tests/${testId}/runs`)
  const projectReqs = useApi<Requirement[]>(`${base}/requirements`)
  const { error, run } = useAction()
  const [title, setTitle] = useState('')
  const [steps, setSteps] = useState<Step[]>([])
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [chosenTab, setTab] = useState<'run' | 'steps' | null>(null)

  useEffect(() => {
    if (test.data) { setTitle(test.data.title); setSteps(test.data.steps.map(s => ({ ...s }))) }
  }, [test.data])

  // The run form shows the latest recorded run, so a saved result stays visible after saving.
  const latest = runs.data?.[0]
  const [shownRun, setShownRun] = useState<string | null>(null)
  useEffect(() => {
    if (latest && latest.id !== shownRun) {
      setShownRun(latest.id)
      setOutcomes(Object.fromEntries(latest.results.map(r => [r.testStepId, r.outcome])))
      setNotes(Object.fromEntries(latest.results.map(r => [r.testStepId, r.note])))
    }
  }, [latest, shownRun])

  if (test.error) return <NotFound />
  if (!test.data) return <Skeleton rows={6} />
  const t = test.data
  const saved = t.steps
  const editable = can(writeRole(project), 'WriteTests')
  const runnable = can(writeRole(project), 'RunTests')
  const linkable = (projectReqs.data ?? []).filter(r => !t.requirements.some(x => x.id === r.id))
  // QA lands on Run; an empty test opens on Steps so it can be written first.
  const tab = chosenTab ?? (runnable && saved.length > 0 ? 'run' : 'steps')
  const stepsDirty = title !== t.title || JSON.stringify(steps.map(s => [s.id, s.action, s.expected])) !== JSON.stringify(saved.map(s => [s.id, s.action, s.expected]))

  const update = (i: number, patch: Partial<Step>) => setSteps(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= steps.length) return
    const next = [...steps]; [next[i], next[j]] = [next[j], next[i]]; setSteps(next)
  }
  const save = async () => { if (await run(() => api(`/tests/${testId}`, 'PUT', { title, description: t.description, steps }))) { test.reload(); toast.success('Steps saved') } }
  const submitRun = async () => {
    const results = saved.map(s => ({ stepId: s.id, outcome: outcomes[s.id] ?? 'NotRun', note: notes[s.id] ?? '' }))
    let status = ''
    if (await run(async () => { status = (await api<{ status: string }>(`/tests/${testId}/runs`, 'POST', { results })).status })) {
      test.reload(); runs.reload()
      const msg = `Result saved. The test is now ${(STATUS_LABEL[status] ?? status).toLowerCase()}.`
      if (status === 'Failed') toast.error(msg); else toast.success(msg)
    }
  }
  // Something to record: the form differs from the latest run (or, with no run yet, has any result).
  const baseOf = (id: string) => latest?.results.find(r => r.testStepId === id)
  const formChanged = saved.some(st => (outcomes[st.id] ?? 'NotRun') !== (baseOf(st.id)?.outcome ?? 'NotRun') || (notes[st.id] ?? '') !== (baseOf(st.id)?.note ?? ''))
  const markAll = (o: Outcome) => setOutcomes(Object.fromEntries(saved.map(s => [s.id, o])))

  return (
    <>
      <PageHeader back={{ to: `${base}/tests`, label: 'Tests' }} title={<><Key className="mr-2 text-base">{testKey(t.number)}</Key>{t.title}</>} badges={<Badge value={t.status} />}
        actions={editable && (
          <ConfirmButton label="Delete test" title="Delete this test?" description="Its steps and run history are deleted too." confirmLabel="Delete test"
            trigger={<Button variant="outline"><Trash2 />Delete</Button>}
            onConfirm={async () => { if (await run(() => api(`/tests/${testId}`, 'DELETE'))) navigate(`${base}/tests`) }} />
        )} />

      <div className="grid gap-4">
        <Card>
          <CardHeader><div><CardTitle>Covers</CardTitle><CardDescription>Its latest result counts for each of these requirements</CardDescription></div></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            {t.requirements.length === 0 && <span className="text-sm text-warning">Not linked to any requirement yet. Its result will not count anywhere until it is.</span>}
            {t.requirements.map(r => (
              <span key={r.id} className="inline-flex items-center gap-1 rounded-md border bg-muted/40 py-0.5 pl-2 pr-0.5 text-sm">
                <Link to={`${base}/requirements/${r.id}`} className="hover:underline underline-offset-4"><Key className="mr-1.5">{reqKey(r.number)}</Key>{r.title}</Link>
                {editable
                  ? <button className="grid size-5 place-items-center rounded text-muted-foreground hover:bg-danger-soft hover:text-danger" aria-label={`Unlink ${r.title}`}
                      onClick={async () => { await run(() => api(`/tests/${testId}/requirements/${r.id}`, 'DELETE')); test.reload() }}><X className="size-3.5" /></button>
                  : <span className="w-1" />}
              </span>
            ))}
            {editable && (
              <Select aria-label="Link a requirement" value="" disabled={!projectReqs.data || linkable.length === 0} onChange={async e => {
                if (e.target.value) { await run(() => api(`/tests/${testId}/requirements/${e.target.value}`, 'POST')); test.reload() }
              }}>
                <option value="">{!projectReqs.data ? 'Loading…' : linkable.length === 0 ? 'All requirements linked' : '+ Link requirement…'}</option>
                {linkable.map(r => <option key={r.id} value={r.id}>{reqKey(r.number)} {r.title}</option>)}
              </Select>
            )}
          </CardContent>
        </Card>

        <div role="tablist" aria-label="Test sections" className="flex gap-1 border-b">
          {([['run', 'Run', runs.data?.length], ['steps', 'Steps', saved.length]] as const).map(([key, label, n]) => (
            <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={cn('-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                tab === key ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              {label}{n !== undefined && <span className="rounded bg-muted px-1.5 text-2xs tabular text-muted-foreground">{n}</span>}
            </button>
          ))}
        </div>

        {tab === 'run' && <>
        <Card>
          <CardHeader>
            <div><CardTitle>Run this test</CardTitle><CardDescription>{latest ? `Showing the last run (${new Date(latest.executedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}). Change it and save to record a new run.` : 'Mark each step, then save the result'}</CardDescription></div>
            {runnable && saved.length > 0 && (
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => markAll('Passed')}>All pass</Button>
                <Button variant="ghost" size="sm" onClick={() => { setOutcomes({}); setNotes({}) }}>Clear all</Button>
              </div>
            )}
          </CardHeader>
          {saved.length === 0
            ? <CardContent><EmptyState title="Nothing to run" className="border-0 py-4">Add and save steps first.</EmptyState></CardContent>
            : (
              <ol className="divide-y">
                {saved.map((s, i) => {
                  const current = outcomes[s.id] ?? 'NotRun'
                  return (
                    <li key={s.id} className="grid gap-3 px-4 py-3 md:grid-cols-[1fr_auto_minmax(0,14rem)] md:items-center">
                      <div className="flex gap-3">
                        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-muted text-2xs font-semibold tabular">{i + 1}</span>
                        <div><div className="font-medium">{s.action}</div>{s.expected && <div className="text-xs text-muted-foreground">Expected: {s.expected}</div>}</div>
                      </div>
                      <div role="radiogroup" aria-label={`Result of step ${i + 1}`} className="inline-flex rounded-md border p-0.5">
                        {OUTCOMES.map(o => (
                          <button key={o.value} role="radio" aria-checked={current === o.value} disabled={!runnable}
                            onClick={() => setOutcomes({ ...outcomes, [s.id]: o.value })}
                            className={cn('inline-flex h-7 items-center gap-1 rounded px-2.5 text-xs font-medium transition-colors disabled:opacity-60 [&_svg]:size-3.5',
                              current === o.value ? o.on : 'text-muted-foreground hover:bg-accent')}>
                            <o.icon />{o.label}
                          </button>
                        ))}
                      </div>
                      <Input aria-label={`Note for step ${i + 1}`} readOnly={!runnable} placeholder="Note (optional)" value={notes[s.id] ?? ''} onChange={e => setNotes({ ...notes, [s.id]: e.target.value })} />
                    </li>
                  )
                })}
              </ol>
            )}
          {saved.length > 0 && (
            <div className="flex items-center justify-between gap-3 border-t bg-muted/30 px-4 py-3">
              {runnable ? <span className="text-xs text-muted-foreground">Each save records a new run; earlier runs stay in the history. Steps left as Skip count as not run.</span> : <span className="text-xs text-muted-foreground">{readOnlyReason(project)}</span>}
              {runnable && <Button onClick={submitRun} disabled={!formChanged} title={formChanged ? undefined : 'Change a result or note first'}>Record new run</Button>}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader><div><CardTitle>Run history</CardTitle><CardDescription>Open a run to see the result of every step</CardDescription></div></CardHeader>
          {runs.data?.length === 0 && <CardContent><p className="text-sm text-muted-foreground">Not run yet.</p></CardContent>}
          {runs.data && runs.data.length > 0 && (
            <ul className="divide-y">
              {runs.data.map((r, i) => <RunRow key={r.id} run={r} steps={saved} isLatest={i === 0} />)}
            </ul>
          )}
        </Card>
        </>}
        {tab === 'steps' && <>
        <Card>
          <CardHeader>
            <div><CardTitle>Steps</CardTitle><CardDescription>Ordered actions and their expected results</CardDescription></div>
            {editable && <Button onClick={save} disabled={!title.trim() || !stepsDirty}>Save steps</Button>}
          </CardHeader>
          <CardContent className="grid gap-4">
            <Field label="Test title"><Input value={title} readOnly={!editable} onChange={e => setTitle(e.target.value)} /></Field>
            {steps.length === 0 && <p className="text-sm text-muted-foreground">{editable ? 'No steps yet. Add the first one.' : 'No steps yet. QA adds them.'}</p>}
            {steps.length > 0 && (
              <div className="-mx-4">
                <Table>
                  <THead><TR className="hover:bg-transparent"><TH className="w-10">#</TH><TH>Action</TH><TH>Expected result</TH>{editable && <TH className="w-32" />}</TR></THead>
                  <TBody>
                    {steps.map((s, i) => (
                      <TR key={s.id ?? `new-${i}`}>
                        <TD className="text-muted-foreground tabular">{i + 1}</TD>
                        <TD><Input aria-label={`Action of step ${i + 1}`} readOnly={!editable} value={s.action} onChange={e => update(i, { action: e.target.value })} /></TD>
                        <TD><Input aria-label={`Expected result of step ${i + 1}`} readOnly={!editable} value={s.expected} onChange={e => update(i, { expected: e.target.value })} /></TD>
                        {editable && (
                          <TD className="text-right">
                            <div className="inline-flex">
                              <Button variant="ghost" size="icon-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move step ${i + 1} up`}><ArrowUp /></Button>
                              <Button variant="ghost" size="icon-sm" onClick={() => move(i, 1)} disabled={i === steps.length - 1} aria-label={`Move step ${i + 1} down`}><ArrowDown /></Button>
                              <Button variant="ghost-destructive" size="icon-sm" onClick={() => setSteps(steps.filter((_, j) => j !== i))} aria-label={`Remove step ${i + 1}`}><Trash2 /></Button>
                            </div>
                          </TD>
                        )}
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
            )}
            {editable && <div><Button variant="outline" size="sm" onClick={() => setSteps([...steps, { action: '', expected: '' }])}><Plus />Add step</Button></div>}
            <ErrorNote error={error} />
          </CardContent>
        </Card>
        </>}
      </div>
    </>
  )
}
