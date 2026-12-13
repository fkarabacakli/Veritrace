import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, CheckCircle2, FlaskConical, FolderKanban, History as HistoryIcon, ListChecks, MoreHorizontal, Pencil, Play, Plus, RotateCcw, Search, Timer, Trash2, Undo2, UserPlus, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { api, PRIORITIES, reqKey, testKey, type Epic, type Member, type Priority, type Project, type Requirement, type ReqStatus, type Role, type Sprint, type SprintState, type Summary, type TestRow } from '../api'
import { useApi } from '../hooks'
import { cn } from '../lib/utils'
import { useAuth } from '../auth'
import { can, ROLE_HELP, writeRole } from '../permissions'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '../components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../components/ui/dropdown-menu'
import { Input, Select, Textarea } from '../components/ui/input'
import { Table, TBody, TD, TH, THead, TR } from '../components/ui/table'
import { Badge, ConfirmButton, EmptyState, ErrorNote, Field, Key, PageHeader, PriorityLabel, PrioritySelect, Skeleton, Stat, SummaryBar, plural, useAction } from '../ui'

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
  recent: { id: string; executedAt: string; testCaseId: string; testNumber: number; testTitle: string; executedBy: string | null; failed: number; passed: number }[]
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
                  {d.gaps.requirementsWithoutTests > 0 && <Link to={`${base}/requirements?status=WaitingForTests&sort=status`} className="flex items-center gap-2 text-warning hover:underline underline-offset-4"><span className="size-1.5 rounded-full bg-current" />{plural(d.gaps.requirementsWithoutTests, 'requirement')} without any test<ArrowUpRight className="size-3.5" /></Link>}
                  {d.gaps.testsWithoutRequirements > 0 && <Link to={`${base}/tests?status=Unlinked`} className="flex items-center gap-2 text-warning hover:underline underline-offset-4"><span className="size-1.5 rounded-full bg-current" />{plural(d.gaps.testsWithoutRequirements, 'test')} not linked to a requirement<ArrowUpRight className="size-3.5" /></Link>}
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
                      <TD><Link to={`${base}/tests/${r.testCaseId}`} className="font-medium hover:underline underline-offset-4"><Key className="mr-2">{testKey(r.testNumber)}</Key>{r.testTitle}</Link></TD>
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

type SortKey = 'key' | 'title' | 'priority' | 'status'
const STATUS_ORDER: Record<string, number> = { Failed: 0, WaitingForTests: 1, Verified: 2 }

export function RequirementsPage() {
  const { project, sprints, reload } = useCtx()
  const role = writeRole(project)
  // Filters live in the URL: shareable, and Back restores them.
  const [params, setParams] = useSearchParams()
  const epicId = params.get('epic') ?? ''
  const status = params.get('status') ?? ''
  const priority = params.get('priority') ?? ''
  const q = params.get('q') ?? ''
  const sort = (params.get('sort') as SortKey) ?? 'key'
  const desc = params.get('dir') === 'desc'
  const grouped = params.get('group') !== 'none'
  const set = (patch: Record<string, string>) => setParams(prev => {
    const next = new URLSearchParams(prev)
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k) }
    return next
  }, { replace: true })

  const api_ = new URLSearchParams()
  if (epicId) api_.set('epicId', epicId)
  if (status) api_.set('status', status)
  if (priority) api_.set('priority', priority)
  if (q.trim()) api_.set('q', q.trim())
  const epics = useApi<Epic[]>(`/projects/${project.id}/epics`)
  const reqs = useApi<Requirement[]>(`/projects/${project.id}/requirements?${api_}`)
  const refresh = () => { epics.reload(); reqs.reload(); reload() }
  const filtered = !!(epicId || status || priority || q.trim())
  const sprintName = (id: string | null) => sprints?.find(s => s.id === id)?.name

  const sorted = [...(reqs.data ?? [])].sort((a, b) => {
    const d = sort === 'title' ? a.title.localeCompare(b.title)
      : sort === 'priority' ? PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority)
      : sort === 'status' ? STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
      : a.number - b.number
    return desc ? -d : d
  })
  const groups = grouped
    ? (epics.data ?? []).map(ep => ({ epic: ep, items: sorted.filter(r => r.epicId === ep.id) })).filter(g => g.items.length > 0)
    : [{ epic: null as Epic | null, items: sorted }]

  const SortHead = ({ k, children, className }: { k: SortKey; children: React.ReactNode; className?: string }) => (
    <TH className={className} aria-sort={sort === k ? (desc ? 'descending' : 'ascending') : 'none'}>
      <button className="-mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => set({ sort: k === 'key' ? '' : k, dir: sort === k && !desc ? 'desc' : '' })}>
        {children}{sort === k ? (desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />) : <ArrowUpDown className="size-3 opacity-40" />}
      </button>
    </TH>
  )

  return (
    <>
      <PageHeader title="Requirements" description="Functional requirements grouped by epic. Status comes from their tests."
        actions={<>
          {can(role, 'ManageEpics') && <ManageEpicsDialog projectId={project.id} epics={epics.data} onChange={refresh} />}
          {can(role, 'WriteRequirements') && <NewRequirementDialog projectId={project.id} epics={epics.data ?? []} onCreated={refresh} />}
        </>} />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search by title or key" placeholder="Search or REQ-12…" value={q} onChange={e => set({ q: e.target.value })} className="pl-8" />
        </div>
        <Select aria-label="Filter by epic" value={epicId} onChange={e => set({ epic: e.target.value })}>
          <option value="">All epics</option>{epics.data?.map(ep => <option key={ep.id} value={ep.id}>{ep.name}</option>)}
        </Select>
        <Select aria-label="Filter by status" value={status} onChange={e => set({ status: e.target.value })}>
          <option value="">All statuses</option>
          {(['WaitingForTests', 'Verified', 'Failed'] as ReqStatus[]).map(s => <option key={s} value={s}>{s === 'WaitingForTests' ? 'Waiting for tests' : s}</option>)}
        </Select>
        <Select aria-label="Filter by priority" value={priority} onChange={e => set({ priority: e.target.value })}>
          <option value="">All priorities</option>{PRIORITIES.map(p => <option key={p}>{p}</option>)}
        </Select>
        {filtered && <Button variant="ghost" size="sm" onClick={() => set({ epic: '', status: '', priority: '', q: '' })}><X />Clear</Button>}
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" className="size-3.5 accent-foreground" checked={grouped} onChange={e => set({ group: e.target.checked ? '' : 'none' })} />Group by epic
        </label>
      </div>

      <ErrorNote error={reqs.error} />
      {!reqs.data && !reqs.error && <Card className="p-4"><Skeleton /></Card>}
      {reqs.data?.length === 0 && (
        <EmptyState icon={ListChecks} title={filtered ? 'No requirements match' : 'No requirements yet'}
          action={filtered ? <Button variant="outline" onClick={() => set({ epic: '', status: '', priority: '', q: '' })}>Clear filters</Button> : undefined}>
          {filtered ? 'Try other filters.' : can(role, 'ManageEpics') ? 'Create an epic with "Manage epics", then add the first requirement.' : 'An analyst adds requirements.'}
        </EmptyState>
      )}
      {reqs.data && reqs.data.length > 0 && (
        <Card>
          <Table>
            <THead>
              <TR className="hover:bg-transparent">
                <SortHead k="key" className="w-20">Key</SortHead>
                <SortHead k="title">Requirement</SortHead>
                <SortHead k="priority" className="hidden md:table-cell">Priority</SortHead>
                <TH className="hidden lg:table-cell">Sprint</TH>
                <SortHead k="status">Status</SortHead>
                <TH className="hidden text-right sm:table-cell">Tests</TH>
              </TR>
            </THead>
            {groups.map(g => (
              <TBody key={g.epic?.id ?? 'all'}>
                {g.epic && (
                  <TR className="bg-muted/40 hover:bg-muted/40">
                    <TD colSpan={6} className="py-2">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold">{g.epic.name}</span>
                        <PriorityLabel value={g.epic.priority} />
                        <span className="ml-auto text-xs text-muted-foreground tabular">{plural(g.items.length, 'requirement')}</span>
                      </div>
                    </TD>
                  </TR>
                )}
                {g.items.map(r => (
                  <TR key={r.id}>
                    <TD><Key>{reqKey(r.number)}</Key></TD>
                    <TD>
                      <Link to={`/projects/${project.id}/requirements/${r.id}`} className="font-medium hover:underline underline-offset-4">{r.title}</Link>
                      {!grouped && <div className="text-xs text-muted-foreground">{r.epicName}</div>}
                    </TD>
                    <TD className="hidden md:table-cell"><PriorityLabel value={r.priority} /></TD>
                    <TD className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{sprintName(r.sprintId) ?? '—'}</TD>
                    <TD><Badge value={r.status} /></TD>
                    <TD className="hidden text-right text-muted-foreground sm:table-cell tabular">{r.testCount}</TD>
                  </TR>
                ))}
              </TBody>
            ))}
          </Table>
        </Card>
      )}
    </>
  )
}

function ManageEpicsDialog({ projectId, epics, onChange }: { projectId: string; epics: Epic[] | null; onChange: () => void }) {
  const { error, run } = useAction()
  const [name, setName] = useState('')
  const [priority, setPriority] = useState<Priority>('Medium')
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline"><FolderKanban />Manage epics</Button></DialogTrigger>
      <DialogContent title="Epics" description="Main requirements that group the functional ones." className="max-w-xl">
        <form className="flex flex-wrap gap-2" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/projects/${projectId}/epics`, 'POST', { name, priority }))) { setName(''); onChange() }
        }}>
          <Input aria-label="New epic name" placeholder="New epic name" value={name} onChange={e => setName(e.target.value)} className="min-w-40 flex-1" />
          <PrioritySelect label="New epic priority" value={priority} onChange={setPriority} />
          <Button disabled={!name.trim()}><Plus />Add</Button>
        </form>
        <ErrorNote error={error} />
        <div className="-mx-5 mt-4 max-h-80 overflow-y-auto border-t">
          {!epics && <div className="p-5"><Skeleton rows={2} /></div>}
          {epics?.length === 0 && <p className="px-5 py-6 text-center text-sm text-muted-foreground">No epics yet.</p>}
          {epics && epics.length > 0 && (
            <Table>
              <TBody>
                {epics.map(ep => (
                  <TR key={ep.id}>
                    <TD className="pl-5 font-medium">{ep.name}</TD>
                    <TD><PrioritySelect label={`Priority of ${ep.name}`} value={ep.priority} onChange={async p => { await run(() => api(`/epics/${ep.id}`, 'PUT', { name: ep.name, description: ep.description, priority: p })); onChange() }} /></TD>
                    <TD className="hidden text-muted-foreground sm:table-cell tabular">{plural(ep.requirementCount, 'requirement')}</TD>
                    <TD className="w-10 pr-5 text-right"><EpicMenu epic={ep} onChange={onChange} run={run} /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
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
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const tests = useApi<TestRow[]>(`/projects/${project.id}/tests`)
  const reqs = useApi<Requirement[]>(`/projects/${project.id}/requirements`)
  const base = `/projects/${project.id}`
  const shown = (tests.data ?? []).filter(t => !status || (status === 'Unlinked' ? !t.requirements?.length : t.status === status))

  return (
    <>
      <PageHeader title="Tests" description="A test can cover several requirements. Its latest result counts for each of them."
        actions={can(role, 'WriteTests') && <NewTestDialog projectId={project.id} requirements={reqs.data ?? []} onCreated={tests.reload} />} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Select aria-label="Filter tests" value={status} onChange={e => setParams(e.target.value ? { status: e.target.value } : {}, { replace: true })}>
          <option value="">All tests</option>
          <option value="Passed">Passed</option><option value="Failed">Failed</option><option value="NotRun">Not run</option>
          <option value="Unlinked">Not linked to a requirement</option>
        </Select>
        {tests.data && <span className="text-sm text-muted-foreground">{shown.length} of {plural(tests.data.length, 'test')}</span>}
      </div>
      <ErrorNote error={tests.error} />
      {!tests.data && !tests.error && <Card className="p-4"><Skeleton /></Card>}
      {tests.data && shown.length === 0 && (
        <EmptyState icon={FlaskConical} title={status ? 'No tests match' : 'No tests yet'}>
          {status ? 'Try another filter.' : can(role, 'WriteTests') ? 'Create a test, then link it to the requirements it covers.' : 'QA writes the tests.'}
        </EmptyState>
      )}
      {shown.length > 0 && (
        <Card>
          <Table>
            <THead><TR className="hover:bg-transparent"><TH className="w-24">Key</TH><TH>Test</TH><TH className="hidden md:table-cell">Covers</TH><TH className="hidden text-right sm:table-cell">Steps</TH><TH>Status</TH></TR></THead>
            <TBody>
              {shown.map(t => (
                <TR key={t.id}>
                  <TD><Key>{testKey(t.number)}</Key></TD>
                  <TD><Link to={`${base}/tests/${t.id}`} className="font-medium hover:underline underline-offset-4">{t.title}</Link></TD>
                  <TD className="hidden md:table-cell">
                    {t.requirements?.length
                      ? <div className="flex flex-wrap gap-1">{t.requirements.map(r => (
                          <Link key={r.id} to={`${base}/requirements/${r.id}`} title={r.title}
                            className="rounded border bg-muted/40 px-1.5 py-0.5 font-mono text-xs hover:bg-muted hover:text-foreground">{reqKey(r.number)}</Link>
                        ))}</div>
                      : <span className="text-xs text-warning">Not linked</span>}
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

/** State changes as named actions instead of a raw select. */
const SPRINT_ACTIONS: Record<SprintState, { to: SprintState; label: string; icon: typeof Play }[]> = {
  Planned: [{ to: 'Active', label: 'Start sprint', icon: Play }],
  Active: [{ to: 'Completed', label: 'Complete sprint', icon: CheckCircle2 }, { to: 'Planned', label: 'Move back to planned', icon: Undo2 }],
  Completed: [{ to: 'Active', label: 'Reopen sprint', icon: RotateCcw }],
}

export function SprintsPage() {
  const { project, reloadSprints } = useCtx()
  const role = writeRole(project)
  const sprints = useApi<Sprint[]>(`/projects/${project.id}/sprints`)
  const reqs = useApi<Requirement[]>(`/projects/${project.id}/requirements`)
  const { error, run } = useAction()
  const manage = can(role, 'ManageSprints')
  const refresh = () => { sprints.reload(); reqs.reload(); reloadSprints() }
  const base = `/projects/${project.id}`
  const setState = async (s: Sprint, state: SprintState) => {
    if (await run(() => api(`/sprints/${s.id}`, 'PUT', { name: s.name, goal: s.goal, startDate: s.startDate, endDate: s.endDate, state }))) {
      refresh(); toast.success(`${s.name}: ${state.toLowerCase()}`)
    }
  }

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
                  <Button asChild variant="outline"><Link to={`${base}/sprints/${s.id}`}>Open board<ArrowUpRight /></Link></Button>
                  {manage && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${s.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent>
                        {SPRINT_ACTIONS[s.state].map(a => <DropdownMenuItem key={a.to} onSelect={() => setState(s, a.to)}><a.icon />{a.label}</DropdownMenuItem>)}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </CardHeader>
              <CardContent className="grid gap-4">
                <SummaryBar s={s.summary} />
                {closed(s) && <p className="text-xs text-muted-foreground">Completed sprints are read-only. Reopen it to change its requirements.</p>}
                {inSprint.length === 0
                  ? <p className="text-sm text-muted-foreground">No requirements in this sprint yet.</p>
                  : (
                    <div className="-mx-4 border-t">
                      <Table>
                        <TBody>
                          {inSprint.map(r => (
                            <TR key={r.id} className="group">
                              <TD className="w-24"><Key>{reqKey(r.number)}</Key></TD>
                              <TD><Link to={`${base}/requirements/${r.id}`} className="hover:underline underline-offset-4">{r.title}</Link></TD>
                              <TD className="w-40"><Badge value={r.status} /></TD>
                              <TD className="w-24 text-right">
                                {editable && <Button variant="ghost" size="sm" className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
                                  aria-label={`Remove ${reqKey(r.number)} from ${s.name}`}
                                  onClick={async () => { await run(() => api(`/sprints/${s.id}/requirements/${r.id}`, 'DELETE')); refresh() }}>Remove</Button>}
                              </TD>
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
                    {backlog.map(r => <option key={r.id} value={r.id}>{reqKey(r.number)} {r.title}{r.sprintId ? ' (in another sprint)' : ''}</option>)}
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

interface HistoryRow { id: string; executedAt: string; testCaseId: string; testNumber: number; testTitle: string; executedBy: string | null; failed: number; passed: number }

export function HistoryPage() {
  const { project } = useCtx()
  const { data, error } = useApi<HistoryRow[]>(`/projects/${project.id}/history`)
  const [params, setParams] = useSearchParams()
  const result = params.get('result') ?? ''
  const rows = (data ?? []).filter(r => !result || (result === 'Failed' ? r.failed > 0 : r.failed === 0))
  // Group by day: Today, Yesterday, then dates.
  const dayLabel = (iso: string) => {
    const d = new Date(iso); const today = new Date(); const y = new Date(); y.setDate(today.getDate() - 1)
    const same = (a: Date, b: Date) => a.toDateString() === b.toDateString()
    return same(d, today) ? 'Today' : same(d, y) ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
  }
  const groups: { day: string; items: HistoryRow[] }[] = []
  for (const r of rows) {
    const day = dayLabel(r.executedAt)
    const last = groups[groups.length - 1]
    if (last?.day === day) last.items.push(r); else groups.push({ day, items: [r] })
  }
  return (
    <>
      <PageHeader title="History" description="Every recorded test run in this project, newest first." />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Filter by result" className="inline-flex rounded-md border p-0.5">
          {[['', 'All'], ['Failed', 'Failed'], ['Passed', 'Passed']].map(([v, label]) => (
            <button key={v} role="radio" aria-checked={result === v} onClick={() => setParams(v ? { result: v } : {}, { replace: true })}
              className={cn('h-7 rounded px-3 text-xs font-medium', result === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-accent')}>{label}</button>
          ))}
        </div>
        {data && <span className="text-sm text-muted-foreground">{plural(rows.length, 'run')}</span>}
      </div>
      <ErrorNote error={error} />
      {!data && !error && <Card className="p-4"><Skeleton /></Card>}
      {data && rows.length === 0 && <EmptyState icon={HistoryIcon} title={result ? 'No runs match' : 'No runs yet'}>{result ? 'Try another filter.' : 'Results appear here after QA runs a test.'}</EmptyState>}
      <div className="grid gap-6">
        {groups.map(g => (
          <section key={g.day} aria-label={g.day}>
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g.day}</h2>
            <Card>
              <Table>
                <TBody>
                  {g.items.map(r => (
                    <TR key={r.id}>
                      <TD className="w-20 text-muted-foreground tabular">{new Date(r.executedAt).toLocaleTimeString(undefined, { timeStyle: 'short' })}</TD>
                      <TD><Link to={`/projects/${project.id}/tests/${r.testCaseId}`} className="font-medium hover:underline underline-offset-4"><Key className="mr-2">{testKey(r.testNumber)}</Key>{r.testTitle}</Link></TD>
                      <TD className="w-28"><Badge value={r.failed > 0 ? 'Failed' : 'Passed'} /></TD>
                      <TD className="hidden text-muted-foreground md:table-cell tabular">{r.passed} passed · {r.failed} failed</TD>
                      <TD className="hidden text-right text-muted-foreground sm:table-cell">{r.executedBy ?? '—'}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </Card>
          </section>
        ))}
      </div>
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
      <PageHeader title="Members" description={<>Roles are per project and checked by the server. <span className="text-foreground/80">Manager</span>: project, epics, sprints, members · <span className="text-foreground/80">Analyst</span>: requirements · <span className="text-foreground/80">QA</span>: tests and runs.</>}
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
                    ? <Select aria-label={`Role of ${m.name}`} title={ROLE_HELP[m.role]} value={m.role} onChange={async e => { await run(() => api(`/projects/${project.id}/members/${m.userId}`, 'PUT', { role: e.target.value })); members.reload() }}>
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
