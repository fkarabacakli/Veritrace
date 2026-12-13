import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { ArrowUpRight, FlaskConical, History as HistoryIcon, ListChecks, MoreHorizontal, Pencil, Plus, Search, Timer, Trash2, UserPlus, Users, X } from 'lucide-react'
import { api, PRIORITIES, type Epic, type Member, type Priority, type Project, type Requirement, type ReqStatus, type Role, type Sprint, type SprintState, type Summary, type TestRow } from '../api'
import { useApi } from '../hooks'
import { useAuth } from '../auth'
import { can, ROLE_HELP, writeRole } from '../permissions'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '../components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../components/ui/dropdown-menu'
import { Input, Select, Textarea } from '../components/ui/input'
import { Table, TBody, TD, TH, THead, TR } from '../components/ui/table'
import { Badge, ConfirmButton, EmptyState, ErrorNote, Field, PageHeader, PriorityLabel, PrioritySelect, Skeleton, Stat, SummaryBar, plural, useAction } from '../ui'

export interface ProjectCtx { project: Project; sprints: Sprint[] | null; reload: () => void; reloadSprints: () => void }
const useCtx = () => useOutletContext<ProjectCtx>()
const closed = (s: Sprint) => s.state === 'Completed'
const fmtDate = (d: string) => new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/* ------------------------------------------------------------------ Overview */

interface Dashboard {
  counts: { epics: number; requirements: number; tests: number; sprints: number }
  requirements: Summary
  tests: { total: number; passed: number; failed: number; notRun: number }
  gaps: { requirementsWithoutTests: number; testsWithoutRequirements: number }
  activeSprints: { id: string; name: string; state: string; goal: string; endDate: string | null; summary: Summary }[]
  recent: { id: string; executedAt: string; testCaseId: string; testTitle: string; executedBy: string | null; failed: number; passed: number }[]
}

export function OverviewPage() {
  const { project, reload } = useCtx()
  const base = `/projects/${project.id}`
  // Polls so a result recorded by QA shows up here without a reload.
  const { data: d, error } = useApi<Dashboard>(`/projects/${project.id}/dashboard`, 5000)

  return (
    <>
      <PageHeader title={project.name} description={project.description || 'Project overview'}
        actions={can(writeRole(project), 'ManageProject') && <RenameProject project={project} onDone={reload} />} />
      <ErrorNote error={error} />
      {!d && !error && <Card className="p-5"><Skeleton rows={4} /></Card>}
      {d && d.counts.requirements === 0 && (
        <EmptyState icon={ListChecks} title="Nothing to show yet" action={<Button asChild variant="outline"><Link to={`${base}/requirements`}>Go to requirements</Link></Button>}>
          Add epics and requirements first. The overview fills in as tests are written and run.
        </EmptyState>
      )}
      {d && d.counts.requirements > 0 && (
        <div className="grid gap-4">
          <Card>
            <CardHeader><div><CardTitle>Requirement status</CardTitle><CardDescription>Derived from the latest test results</CardDescription></div>
              <Button asChild variant="ghost" size="sm"><Link to={`${base}/requirements`}>All requirements<ArrowUpRight /></Link></Button></CardHeader>
            <CardContent className="grid gap-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat label="Requirements" value={d.counts.requirements} />
                <Stat label="Verified" value={d.requirements.verified} tone="success" />
                <Stat label="Failed" value={d.requirements.failed} tone="danger" />
                <Stat label="Waiting for tests" value={d.requirements.waiting} tone="warning" />
              </div>
              <SummaryBar s={d.requirements} compact />
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Test coverage</CardTitle><Button asChild variant="ghost" size="sm"><Link to={`${base}/tests`}>All tests<ArrowUpRight /></Link></Button></CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid grid-cols-4 gap-3">
                  <Stat label="Tests" value={d.tests.total} />
                  <Stat label="Passed" value={d.tests.passed} tone="success" />
                  <Stat label="Failed" value={d.tests.failed} tone="danger" />
                  <Stat label="Not run" value={d.tests.notRun} tone="warning" />
                </div>
                <div className="space-y-1.5 border-t pt-3 text-sm">
                  {d.gaps.requirementsWithoutTests > 0 && <p className="flex items-center gap-2 text-warning"><span className="size-1.5 rounded-full bg-current" />{plural(d.gaps.requirementsWithoutTests, 'requirement')} without any test</p>}
                  {d.gaps.testsWithoutRequirements > 0 && <p className="flex items-center gap-2 text-warning"><span className="size-1.5 rounded-full bg-current" />{plural(d.gaps.testsWithoutRequirements, 'test')} not linked to a requirement</p>}
                  {d.gaps.requirementsWithoutTests === 0 && d.gaps.testsWithoutRequirements === 0 && <p className="text-muted-foreground">Every requirement has at least one test.</p>}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Open sprints</CardTitle><Button asChild variant="ghost" size="sm"><Link to={`${base}/sprints`}>All sprints<ArrowUpRight /></Link></Button></CardHeader>
              <CardContent className="grid gap-4">
                {d.activeSprints.length === 0 && <p className="text-sm text-muted-foreground">No planned or active sprint.</p>}
                {d.activeSprints.map(s => (
                  <Link key={s.id} to={`${base}/sprints/${s.id}`} className="-mx-2 grid gap-2 rounded-md px-2 py-1.5 hover:bg-muted/50">
                    <div className="flex items-center justify-between gap-2"><span className="font-medium">{s.name}</span><Badge value={s.state} /></div>
                    {s.goal && <span className="text-xs text-muted-foreground">{s.goal}</span>}
                    <SummaryBar s={s.summary} />
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Recent test runs</CardTitle><Button asChild variant="ghost" size="sm"><Link to={`${base}/history`}>Full history<ArrowUpRight /></Link></Button></CardHeader>
            {d.recent.length === 0 ? <CardContent><p className="text-sm text-muted-foreground">Results appear here after QA runs a test.</p></CardContent> : (
              <Table>
                <THead><TR className="hover:bg-transparent"><TH>Test</TH><TH>Result</TH><TH className="hidden sm:table-cell">By</TH><TH className="text-right">When</TH></TR></THead>
                <TBody>
                  {d.recent.map(r => (
                    <TR key={r.id}>
                      <TD><Link to={`${base}/tests/${r.testCaseId}`} className="font-medium hover:underline underline-offset-4">{r.testTitle}</Link></TD>
                      <TD><Badge value={r.failed > 0 ? 'Failed' : 'Passed'} /></TD>
                      <TD className="hidden text-muted-foreground sm:table-cell">{r.executedBy ?? '—'}</TD>
                      <TD className="text-right text-muted-foreground tabular">{fmtDate(r.executedAt)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </div>
      )}
    </>
  )
}

function RenameProject({ project, onDone }: { project: Project; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description)
  const { error, run } = useAction()
  return (
    <Dialog open={open} onOpenChange={o => { setOpen(o); if (o) { setName(project.name); setDescription(project.description) } }}>
      <DialogTrigger asChild><Button variant="outline"><Pencil />Edit project</Button></DialogTrigger>
      <DialogContent title="Edit project">
        <form className="grid gap-4" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/projects/${project.id}`, 'PUT', { name, description }))) { setOpen(false); onDone() }
        }}>
          <Field label="Name"><Input autoFocus value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="Description"><Textarea value={description} onChange={e => setDescription(e.target.value)} /></Field>
          <ErrorNote error={error} />
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!name.trim()}>Save</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* -------------------------------------------------------------- Requirements */

export function RequirementsPage() {
  const { project, reload } = useCtx()
  const role = writeRole(project)
  const [epicId, setEpicId] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [q, setQ] = useState('')
  const params = new URLSearchParams()
  if (epicId) params.set('epicId', epicId)
  if (status) params.set('status', status)
  if (priority) params.set('priority', priority)
  if (q.trim()) params.set('q', q.trim())

  const epics = useApi<Epic[]>(`/projects/${project.id}/epics`)
  const reqs = useApi<Requirement[]>(`/projects/${project.id}/requirements?${params}`)
  const refresh = () => { epics.reload(); reqs.reload(); reload() }
  const filtered = !!(epicId || status || priority || q.trim())

  return (
    <>
      <PageHeader title="Requirements" description="Functional requirements grouped by epic. Status comes from their tests."
        actions={can(role, 'WriteRequirements') && <NewRequirementDialog projectId={project.id} epics={epics.data ?? []} onCreated={refresh} />} />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search title" placeholder="Search requirements…" value={q} onChange={e => setQ(e.target.value)} className="pl-8" />
        </div>
        <Select aria-label="Filter by epic" value={epicId} onChange={e => setEpicId(e.target.value)}>
          <option value="">All epics</option>{epics.data?.map(ep => <option key={ep.id} value={ep.id}>{ep.name}</option>)}
        </Select>
        <Select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {(['WaitingForTests', 'Verified', 'Failed'] as ReqStatus[]).map(s => <option key={s} value={s}>{s === 'WaitingForTests' ? 'Waiting for tests' : s}</option>)}
        </Select>
        <Select aria-label="Filter by priority" value={priority} onChange={e => setPriority(e.target.value)}>
          <option value="">All priorities</option>{PRIORITIES.map(p => <option key={p}>{p}</option>)}
        </Select>
        {filtered && <Button variant="ghost" size="sm" onClick={() => { setEpicId(''); setStatus(''); setPriority(''); setQ('') }}><X />Clear</Button>}
      </div>

      <ErrorNote error={reqs.error} />
      {!reqs.data && !reqs.error && <Card className="p-4"><Skeleton /></Card>}
      {reqs.data?.length === 0 && (
        <EmptyState icon={ListChecks} title={filtered ? 'No requirements match' : 'No requirements yet'}>
          {filtered ? 'Try clearing the filters.' : can(role, 'WriteRequirements') ? 'Create an epic below, then add the first requirement.' : 'An analyst adds requirements.'}
        </EmptyState>
      )}
      {reqs.data && reqs.data.length > 0 && (
        <Card>
          <Table>
            <THead><TR className="hover:bg-transparent"><TH>Requirement</TH><TH className="hidden md:table-cell">Priority</TH><TH>Status</TH><TH className="hidden text-right sm:table-cell">Tests</TH></TR></THead>
            <TBody>
              {reqs.data.map(r => (
                <TR key={r.id}>
                  <TD>
                    <Link to={`/projects/${project.id}/requirements/${r.id}`} className="font-medium hover:underline underline-offset-4">{r.title}</Link>
                    <div className="text-xs text-muted-foreground">{r.epicName}</div>
                  </TD>
                  <TD className="hidden md:table-cell"><PriorityLabel value={r.priority} /></TD>
                  <TD><Badge value={r.status} /></TD>
                  <TD className="hidden text-right text-muted-foreground sm:table-cell tabular">{r.testCount}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}

      <EpicsCard projectId={project.id} role={role} epics={epics.data} error={epics.error} onChange={refresh} />
    </>
  )
}

function NewRequirementDialog({ projectId, epics, onCreated }: { projectId: string; epics: Epic[]; onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [epic, setEpic] = useState('')
  const [priority, setPriority] = useState<Priority>('Medium')
  const [criteria, setCriteria] = useState('')
  const [description, setDescription] = useState('')
  const { error, run } = useAction()
  const target = epic || epics[0]?.id
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus />New requirement</Button></DialogTrigger>
      <DialogContent title="New requirement" description={epics.length ? undefined : 'Create an epic first (below the list).'}>
        <form className="grid gap-4" onSubmit={async e => {
          e.preventDefault()
          if (!target) return
          if (await run(() => api(`/epics/${target}/requirements`, 'POST', { title, description, acceptanceCriteria: criteria, priority }))) {
            setTitle(''); setCriteria(''); setDescription(''); setOpen(false); onCreated()
          }
        }}>
          <Field label="Title"><Input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="A member can borrow a book" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Epic"><Select className="w-full" value={target ?? ''} onChange={e => setEpic(e.target.value)}>{epics.map(ep => <option key={ep.id} value={ep.id}>{ep.name}</option>)}</Select></Field>
            <Field label="Priority"><PrioritySelect className="w-full" value={priority} onChange={setPriority} /></Field>
          </div>
          <Field label="Description (optional)"><Textarea value={description} onChange={e => setDescription(e.target.value)} /></Field>
          <Field label="Acceptance criteria"><Textarea value={criteria} onChange={e => setCriteria(e.target.value)} placeholder="Given … when … then …" /></Field>
          <ErrorNote error={error} />
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!title.trim() || !target}>Create requirement</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EpicsCard({ projectId, role, epics, error, onChange }: { projectId: string; role: Role | undefined; epics: Epic[] | null; error: string | null; onChange: () => void }) {
  const manage = can(role, 'ManageEpics')
  const { error: actionError, run } = useAction()
  const [name, setName] = useState('')
  const [priority, setPriority] = useState<Priority>('Medium')
  return (
    <Card className="mt-6">
      <CardHeader><div><CardTitle>Epics</CardTitle><CardDescription>Main requirements that group the functional ones</CardDescription></div></CardHeader>
      {manage && (
        <form className="flex flex-wrap gap-2 border-b px-4 py-3" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/projects/${projectId}/epics`, 'POST', { name, priority }))) { setName(''); onChange() }
        }}>
          <Input aria-label="New epic name" placeholder="New epic name" value={name} onChange={e => setName(e.target.value)} className="min-w-48 flex-1" />
          <PrioritySelect label="New epic priority" value={priority} onChange={setPriority} />
          <Button variant="outline" disabled={!name.trim()}><Plus />Add epic</Button>
        </form>
      )}
      <ErrorNote error={error ?? actionError} className="px-4" />
      {!epics && <div className="p-4"><Skeleton rows={2} /></div>}
      {epics?.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted-foreground">{manage ? 'No epics yet. Add the first one above.' : 'No epics yet. A manager creates them.'}</p>}
      {epics && epics.length > 0 && (
        <Table>
          <TBody>
            {epics.map(ep => (
              <TR key={ep.id}>
                <TD className="font-medium">{ep.name}</TD>
                <TD>{manage
                  ? <PrioritySelect label={`Priority of ${ep.name}`} value={ep.priority} onChange={async p => { await run(() => api(`/epics/${ep.id}`, 'PUT', { name: ep.name, description: ep.description, priority: p })); onChange() }} />
                  : <PriorityLabel value={ep.priority} />}</TD>
                <TD className="hidden text-muted-foreground sm:table-cell tabular">{plural(ep.requirementCount, 'requirement')}</TD>
                <TD className="w-10 text-right">{manage && <EpicMenu epic={ep} onChange={onChange} run={run} />}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  )
}

function EpicMenu({ epic, onChange, run }: { epic: Epic; onChange: () => void; run: (fn: () => Promise<unknown>) => Promise<boolean> }) {
  const [renaming, setRenaming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [name, setName] = useState(epic.name)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${epic.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => { setName(epic.name); setRenaming(true) }}><Pencil />Rename</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem destructive onSelect={() => setDeleting(true)}><Trash2 />Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent title="Rename epic">
          <form className="grid gap-4" onSubmit={async e => {
            e.preventDefault()
            if (await run(() => api(`/epics/${epic.id}`, 'PUT', { name, description: epic.description, priority: epic.priority }))) { setRenaming(false); onChange() }
          }}>
            <Field label="Name"><Input autoFocus value={name} onChange={e => setName(e.target.value)} /></Field>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setRenaming(false)}>Cancel</Button><Button disabled={!name.trim()}>Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent title={`Delete “${epic.name}”?`} description={`Its ${plural(epic.requirementCount, 'requirement')} will be deleted too. This cannot be undone.`}>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(false)}>Cancel</Button>
            <Button variant="destructive" onClick={async () => { await run(() => api(`/epics/${epic.id}`, 'DELETE')); setDeleting(false); onChange() }}>Delete epic</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/* --------------------------------------------------------------------- Tests */

export function TestsPage() {
  const { project } = useCtx()
  const role = writeRole(project)
  const tests = useApi<TestRow[]>(`/projects/${project.id}/tests`)
  const reqs = useApi<Requirement[]>(`/projects/${project.id}/requirements`)
  const base = `/projects/${project.id}`

  return (
    <>
      <PageHeader title="Tests" description="A test can cover several requirements. Its latest result counts for each of them."
        actions={can(role, 'WriteTests') && <NewTestDialog projectId={project.id} requirements={reqs.data ?? []} onCreated={tests.reload} />} />
      <ErrorNote error={tests.error} />
      {!tests.data && !tests.error && <Card className="p-4"><Skeleton /></Card>}
      {tests.data?.length === 0 && (
        <EmptyState icon={FlaskConical} title="No tests yet">{can(role, 'WriteTests') ? 'Create a test, then link it to the requirements it covers.' : 'QA writes the tests.'}</EmptyState>
      )}
      {tests.data && tests.data.length > 0 && (
        <Card>
          <Table>
            <THead><TR className="hover:bg-transparent"><TH>Test</TH><TH className="hidden md:table-cell">Covers</TH><TH className="hidden text-right sm:table-cell">Steps</TH><TH>Status</TH></TR></THead>
            <TBody>
              {tests.data.map(t => (
                <TR key={t.id}>
                  <TD><Link to={`${base}/tests/${t.id}`} className="font-medium hover:underline underline-offset-4">{t.title}</Link></TD>
                  <TD className="hidden md:table-cell">
                    {t.requirements?.length
                      ? <div className="flex flex-wrap gap-1">{t.requirements.map(r => (
                          <Link key={r.id} to={`${base}/requirements/${r.id}`} className="max-w-56 truncate rounded-md border bg-muted/40 px-1.5 py-0.5 text-xs hover:bg-muted">{r.title}</Link>
                        ))}</div>
                      : <span className="text-xs text-warning">No requirement yet</span>}
                  </TD>
                  <TD className="hidden text-right text-muted-foreground sm:table-cell tabular">{t.stepCount}</TD>
                  <TD><Badge value={t.status} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  )
}

function NewTestDialog({ projectId, requirements, onCreated }: { projectId: string; requirements: Requirement[]; onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [covers, setCovers] = useState('')
  const { error, run } = useAction()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus />New test</Button></DialogTrigger>
      <DialogContent title="New test" description="Add steps on the next page.">
        <form className="grid gap-4" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/projects/${projectId}/tests`, 'POST', { title, requirementIds: covers ? [covers] : [] }))) { setTitle(''); setCovers(''); setOpen(false); onCreated() }
        }}>
          <Field label="Title"><Input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="Borrow an available book" /></Field>
          <Field label="Covers requirement (optional)" hint="You can link more requirements on the test page.">
            <Select className="w-full" value={covers} onChange={e => setCovers(e.target.value)}>
              <option value="">None yet</option>{requirements.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
            </Select>
          </Field>
          <ErrorNote error={error} />
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!title.trim()}>Create test</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------- Sprints */

export function SprintsPage() {
  const { project, reloadSprints } = useCtx()
  const role = writeRole(project)
  const sprints = useApi<Sprint[]>(`/projects/${project.id}/sprints`)
  const reqs = useApi<Requirement[]>(`/projects/${project.id}/requirements`)
  const { error, run } = useAction()
  const manage = can(role, 'ManageSprints')
  const refresh = () => { sprints.reload(); reqs.reload(); reloadSprints() }
  const base = `/projects/${project.id}`

  return (
    <>
      <PageHeader title="Sprints" description="Group requirements into sprints and follow their live status."
        actions={manage && <NewSprintDialog projectId={project.id} onCreated={refresh} />} />
      <ErrorNote error={error ?? sprints.error} />
      {!sprints.data && !sprints.error && <Card className="p-4"><Skeleton /></Card>}
      {sprints.data?.length === 0 && <EmptyState icon={Timer} title="No sprints yet">{manage ? 'Create a sprint, then add requirements to it.' : 'A manager creates sprints.'}</EmptyState>}
      <div className="grid gap-4">
        {sprints.data?.map(s => {
          const inSprint = reqs.data?.filter(r => r.sprintId === s.id) ?? []
          const backlog = reqs.data?.filter(r => r.sprintId !== s.id) ?? []
          const editable = manage && !closed(s)
          return (
            <Card key={s.id}>
              <CardHeader>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><CardTitle className="text-base">{s.name}</CardTitle><Badge value={s.state} /></div>
                  <CardDescription className="mt-0.5">{s.startDate ?? 'No start'} → {s.endDate ?? 'No end'}{s.goal && <> · {s.goal}</>}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {manage && (
                    <Select aria-label={`State of ${s.name}`} value={s.state} onChange={async e => { await run(() => api(`/sprints/${s.id}`, 'PUT', { name: s.name, goal: s.goal, startDate: s.startDate, endDate: s.endDate, state: e.target.value as SprintState })); refresh() }}>
                      {['Planned', 'Active', 'Completed'].map(x => <option key={x}>{x}</option>)}
                    </Select>
                  )}
                  <Button asChild variant="outline"><Link to={`${base}/sprints/${s.id}`}>Open board<ArrowUpRight /></Link></Button>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4">
                <SummaryBar s={s.summary} />
                {closed(s) && <p className="text-xs text-muted-foreground">Completed sprints are read-only. Set it back to Active to change its requirements.</p>}
                {inSprint.length === 0
                  ? <p className="text-sm text-muted-foreground">No requirements in this sprint yet.</p>
                  : (
                    <div className="-mx-4 border-t">
                      <Table>
                        <TBody>
                          {inSprint.map(r => (
                            <TR key={r.id}>
                              <TD><Link to={`${base}/requirements/${r.id}`} className="hover:underline underline-offset-4">{r.title}</Link></TD>
                              <TD className="w-40"><Badge value={r.status} /></TD>
                              <TD className="w-24 text-right">{editable && <Button variant="ghost" size="sm" onClick={async () => { await run(() => api(`/sprints/${s.id}/requirements/${r.id}`, 'DELETE')); refresh() }}>Remove</Button>}</TD>
                            </TR>
                          ))}
                        </TBody>
                      </Table>
                    </div>
                  )}
                {editable && backlog.length > 0 && (
                  <Select aria-label={`Add requirement to ${s.name}`} value="" onChange={async e => {
                    if (e.target.value) { await run(() => api(`/sprints/${s.id}/requirements/${e.target.value}`, 'POST')); refresh() }
                  }}>
                    <option value="">+ Add a requirement…</option>
                    {backlog.map(r => <option key={r.id} value={r.id}>{r.title}{r.sprintId ? ' (in another sprint)' : ''}</option>)}
                  </Select>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </>
  )
}

function NewSprintDialog({ projectId, onCreated }: { projectId: string; onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const { error, run } = useAction()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus />New sprint</Button></DialogTrigger>
      <DialogContent title="New sprint">
        <form className="grid gap-4" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/projects/${projectId}/sprints`, 'POST', { name, goal, startDate: start || null, endDate: end || null }))) {
            setName(''); setGoal(''); setStart(''); setEnd(''); setOpen(false); onCreated()
          }
        }}>
          <Field label="Name"><Input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Sprint 1" /></Field>
          <Field label="Goal (optional)"><Input value={goal} onChange={e => setGoal(e.target.value)} placeholder="Members can borrow and return books" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start"><Input type="date" value={start} onChange={e => setStart(e.target.value)} /></Field>
            <Field label="End"><Input type="date" value={end} onChange={e => setEnd(e.target.value)} /></Field>
          </div>
          <ErrorNote error={error} />
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!name.trim()}>Create sprint</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------- History */

interface HistoryRow { id: string; executedAt: string; testCaseId: string; testTitle: string; executedBy: string | null; failed: number; passed: number }

export function HistoryPage() {
  const { project } = useCtx()
  const { data, error } = useApi<HistoryRow[]>(`/projects/${project.id}/history`)
  return (
    <>
      <PageHeader title="History" description="Every recorded test run in this project, newest first." />
      <ErrorNote error={error} />
      {!data && !error && <Card className="p-4"><Skeleton /></Card>}
      {data?.length === 0 && <EmptyState icon={HistoryIcon} title="No runs yet">Results appear here after QA runs a test.</EmptyState>}
      {data && data.length > 0 && (
        <Card>
          <Table>
            <THead><TR className="hover:bg-transparent"><TH>Test</TH><TH>Result</TH><TH className="hidden md:table-cell">Steps</TH><TH className="hidden sm:table-cell">By</TH><TH className="text-right">When</TH></TR></THead>
            <TBody>
              {data.map(r => (
                <TR key={r.id}>
                  <TD><Link to={`/projects/${project.id}/tests/${r.testCaseId}`} className="font-medium hover:underline underline-offset-4">{r.testTitle}</Link></TD>
                  <TD><Badge value={r.failed > 0 ? 'Failed' : 'Passed'} /></TD>
                  <TD className="hidden text-muted-foreground md:table-cell tabular">{r.passed} passed · {r.failed} failed</TD>
                  <TD className="hidden text-muted-foreground sm:table-cell">{r.executedBy ?? '—'}</TD>
                  <TD className="text-right text-muted-foreground tabular">{fmtDate(r.executedAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  )
}

/* ------------------------------------------------------------------- Members */

export function MembersPage() {
  const { project } = useCtx()
  const manage = can(writeRole(project), 'ManageMembers')
  const members = useApi<Member[]>(`/projects/${project.id}/members`)
  const { error, run } = useAction()
  const { user } = useAuth()
  const managers = members.data?.filter(m => m.role === 'Manager').length ?? 0
  // The server keeps at least one manager; the UI does not offer what it would refuse.
  const soleManager = (m: Member) => m.role === 'Manager' && managers <= 1
  return (
    <>
      <PageHeader title="Members" description="Roles are per project. The server checks every change against them."
        actions={manage && <AddMemberDialog projectId={project.id} onAdded={members.reload} />} />
      <ErrorNote error={error ?? members.error} />
      {!members.data && <Card className="p-4"><Skeleton rows={2} /></Card>}
      {members.data && (
        <Card>
          <Table>
            <THead><TR className="hover:bg-transparent"><TH>Member</TH><TH>Role</TH><TH className="w-24" /></TR></THead>
            <TBody>
              {members.data.map(m => (
                <TR key={m.userId}>
                  <TD>
                    <div className="flex items-center gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">{m.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()}</span>
                      <div className="min-w-0"><div className="font-medium">{m.name}{m.userId === user?.id && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>}</div><div className="truncate text-xs text-muted-foreground">{m.email}</div></div>
                    </div>
                  </TD>
                  <TD>{manage && !soleManager(m)
                    ? <Select aria-label={`Role of ${m.name}`} value={m.role} onChange={async e => { await run(() => api(`/projects/${project.id}/members/${m.userId}`, 'PUT', { role: e.target.value })); members.reload() }}>
                        {(['Manager', 'Analyst', 'QA'] as Role[]).map(r => <option key={r}>{r}</option>)}</Select>
                    : <Badge value={m.role} />}</TD>
                  <TD className="text-right">{manage && !soleManager(m) && m.userId !== user?.id && <ConfirmButton label="Remove" title={`Remove ${m.name}?`} description="They lose access to this project." confirmLabel="Remove member"
                    onConfirm={async () => { await run(() => api(`/projects/${project.id}/members/${m.userId}`, 'DELETE')); members.reload() }} />}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {(['Manager', 'Analyst', 'QA'] as Role[]).map(r => (
          <div key={r} className="rounded-lg border p-3"><Badge value={r} /><p className="mt-2 text-xs text-muted-foreground">{ROLE_HELP[r]}.</p></div>
        ))}
      </div>
    </>
  )
}

function AddMemberDialog({ projectId, onAdded }: { projectId: string; onAdded: () => void }) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('QA')
  const { error, run } = useAction()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><UserPlus />Add member</Button></DialogTrigger>
      <DialogContent title="Add member" description="The person must have registered first.">
        <form className="grid gap-4" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/projects/${projectId}/members`, 'POST', { email, role }))) { setEmail(''); setOpen(false); onAdded() }
        }}>
          <Field label="Email"><Input type="email" autoFocus value={email} onChange={e => setEmail(e.target.value)} placeholder="teammate@example.com" /></Field>
          <Field label="Role" hint={ROLE_HELP[role] + '.'}>
            <Select className="w-full" value={role} onChange={e => setRole(e.target.value as Role)}>{(['Manager', 'Analyst', 'QA'] as Role[]).map(r => <option key={r}>{r}</option>)}</Select>
          </Field>
          <ErrorNote error={error} />
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!email.trim()}><Users />Add</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
