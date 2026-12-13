import { useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { Copy, FlaskConical, Link2Off, MoreHorizontal, Pencil, Plus, Timer, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, reqKey, testKey, type Priority, type Requirement, type TestRow } from '../api'
import { useApi } from '../hooks'
import { can, readOnlyReason, writeRole } from '../permissions'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '../components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../components/ui/dropdown-menu'
import { Input, Select, Textarea } from '../components/ui/input'
import { Table, TBody, TD, TH, THead, TR } from '../components/ui/table'
import { Badge, EmptyState, ErrorNote, Field, Key, PageHeader, PriorityLabel, PrioritySelect, Skeleton, plural, useAction } from '../ui'
import type { ProjectCtx } from './ProjectTabs'
import NotFound from './NotFound'

interface Detail { requirement: Requirement; tests: TestRow[] }

export default function RequirementPage() {
  const { requirementId } = useParams()
  const { project, sprints, reload: reloadProject } = useOutletContext<ProjectCtx>()
  const navigate = useNavigate()
  const base = `/projects/${project.id}`
  const { data, error, reload } = useApi<Detail>(`/requirements/${requirementId}`)
  const allTests = useApi<TestRow[]>(`${base}/tests`)
  const { error: actionError, run } = useAction()
  const [deleting, setDeleting] = useState(false)

  if (error) return <NotFound />
  if (!data) return <Skeleton rows={6} />
  const r = data.requirement
  const editReq = can(writeRole(project), 'WriteRequirements')
  const editTests = can(writeRole(project), 'WriteTests')
  const linkable = (allTests.data ?? []).filter(t => !data.tests.some(x => x.id === t.id))
  const sprint = sprints?.find(s => s.id === r.sprintId)
  const n = data.tests.length
  const count = (st: string) => data.tests.filter(t => t.status === st).length
  const why = n === 0 ? 'No tests yet, so it is waiting for tests.'
    : count('Failed') > 0 ? `${count('Failed')} of ${plural(n, 'test')} failed.`
    : count('Passed') === n ? `All ${plural(n, 'test')} passed.`
    : `${count('NotRun')} of ${plural(n, 'test')} not run yet.`
  const refresh = () => { reload(); allTests.reload() }

  return (
    <>
      <PageHeader back={{ to: `${base}/requirements`, label: 'Requirements' }} title={<><Key className="mr-2 text-base">{reqKey(r.number)}</Key>{r.title}</>} badges={<Badge value={r.status} />}
        description={why}
        actions={editReq && (
          <>
            <EditRequirement r={r} onSaved={() => { reload(); toast.success('Requirement saved') }} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent><DropdownMenuItem destructive onSelect={() => setDeleting(true)}><Trash2 />Delete requirement</DropdownMenuItem></DropdownMenuContent>
            </DropdownMenu>
          </>
        )} />

      <dl className="mb-6 flex flex-wrap gap-x-8 gap-y-3 rounded-lg border bg-muted/30 px-4 py-3 text-sm">
        <div><dt className="text-xs text-muted-foreground">Epic</dt><dd className="mt-0.5 font-medium">{r.epicName}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Priority</dt><dd className="mt-0.5"><PriorityLabel value={r.priority} /></dd></div>
        <div><dt className="text-xs text-muted-foreground">Sprint</dt><dd className="mt-0.5">
          {sprint ? <Link to={`${base}/sprints/${sprint.id}`} className="inline-flex items-center gap-1 font-medium hover:underline underline-offset-4"><Timer className="size-3.5" />{sprint.name}</Link> : <span className="text-muted-foreground">Not in a sprint</span>}
        </dd></div>
        <div><dt className="text-xs text-muted-foreground">Tests</dt><dd className="mt-0.5 font-medium tabular">{count('Passed')}/{n} passed</dd></div>
      </dl>

      <div className="grid gap-4">
        <Card>
          <CardHeader><CardTitle>Acceptance criteria</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            {r.acceptanceCriteria
              ? <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{r.acceptanceCriteria}</p>
              : <p className="text-sm text-muted-foreground">No acceptance criteria yet.{editReq ? ' Use Edit to add them.' : ''}</p>}
            {r.description && (
              <div className="border-t pt-4">
                <div className="mb-1 text-xs font-medium text-muted-foreground">Description</div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{r.description}</p>
              </div>
            )}
            {!editReq && <p className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{readOnlyReason(project)}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div><CardTitle>Tests ({n})</CardTitle><CardDescription>The requirement is verified when all of them pass</CardDescription></div>
            {editTests && (
              <div className="flex flex-wrap items-center gap-2">
                <Select aria-label="Link an existing test" value="" disabled={linkable.length === 0} onChange={async e => {
                  if (e.target.value) { await run(() => api(`/tests/${e.target.value}/requirements/${r.id}`, 'POST')); refresh(); toast.success('Test linked') }
                }}>
                  <option value="">{allTests.data && linkable.length === 0 ? 'All tests linked' : 'Link existing test…'}</option>
                  {linkable.map(t => <option key={t.id} value={t.id}>{testKey(t.number)} {t.title}</option>)}
                </Select>
                <NewTest requirementId={r.id} onCreated={id => { refresh(); navigate(`${base}/tests/${id}`) }} />
              </div>
            )}
          </CardHeader>
          <ErrorNote error={actionError} className="px-4" />
          {n === 0
            ? <CardContent><EmptyState icon={FlaskConical} title="No tests yet" className="border-0 py-6">{editTests ? 'Create a test or link an existing one.' : 'QA adds tests.'}</EmptyState></CardContent>
            : (
              <Table>
                <THead><TR className="hover:bg-transparent"><TH className="w-24">Key</TH><TH>Test</TH><TH className="hidden text-right sm:table-cell">Steps</TH><TH>Status</TH>{editTests && <TH className="w-10" />}</TR></THead>
                <TBody>
                  {data.tests.map(t => (
                    <TR key={t.id}>
                      <TD><Key>{testKey(t.number)}</Key></TD>
                      <TD><Link to={`${base}/tests/${t.id}`} className="font-medium hover:underline underline-offset-4">{t.title}</Link></TD>
                      <TD className="hidden text-right text-muted-foreground sm:table-cell tabular">{t.stepCount}</TD>
                      <TD><Badge value={t.status} /></TD>
                      {editTests && (
                        <TD className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${t.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent>
                              <DropdownMenuItem onSelect={async () => { await run(() => api(`/tests/${t.id}/copy`, 'POST')); refresh(); toast.success('Test copied') }}><Copy />Copy test</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem destructive onSelect={async () => { await run(() => api(`/tests/${t.id}/requirements/${r.id}`, 'DELETE')); refresh() }}><Link2Off />Unlink from requirement</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TD>
                      )}
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
        </Card>
      </div>

      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent title="Delete this requirement?" description="Its tests stay in the project but are no longer linked to it. This cannot be undone.">
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(false)}>Cancel</Button>
            <Button variant="destructive" onClick={async () => { if (await run(() => api(`/requirements/${r.id}`, 'DELETE'))) { reloadProject(); navigate(`${base}/requirements`) } setDeleting(false) }}>Delete requirement</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function EditRequirement({ r, onSaved }: { r: Requirement; onSaved: () => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState(r.title)
  const [description, setDescription] = useState(r.description)
  const [criteria, setCriteria] = useState(r.acceptanceCriteria)
  const [priority, setPriority] = useState<Priority>(r.priority)
  const { error, run } = useAction()
  const reset = () => { setTitle(r.title); setDescription(r.description); setCriteria(r.acceptanceCriteria); setPriority(r.priority) }
  return (
    <Dialog open={open} onOpenChange={o => { setOpen(o); if (o) reset() }}>
      <DialogTrigger asChild><Button variant="outline"><Pencil />Edit</Button></DialogTrigger>
      <DialogContent title="Edit requirement" className="max-w-xl">
        <form className="grid gap-4" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api(`/requirements/${r.id}`, 'PUT', { title, description, acceptanceCriteria: criteria, priority }))) { setOpen(false); onSaved() }
        }}>
          <Field label="Title"><Input autoFocus value={title} onChange={e => setTitle(e.target.value)} /></Field>
          <Field label="Acceptance criteria"><Textarea value={criteria} onChange={e => setCriteria(e.target.value)} className="min-h-[110px]" placeholder="Given … when … then …" /></Field>
          <Field label="Description (optional)"><Textarea value={description} onChange={e => setDescription(e.target.value)} /></Field>
          <Field label="Priority"><PrioritySelect className="w-full" value={priority} onChange={setPriority} /></Field>
          <ErrorNote error={error} />
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!title.trim()}>Save changes</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NewTest({ requirementId, onCreated }: { requirementId: string; onCreated: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const { error, run } = useAction()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus />New test</Button></DialogTrigger>
      <DialogContent title="New test" description="It will cover this requirement. Add its steps on the next page.">
        <form className="grid gap-4" onSubmit={async e => {
          e.preventDefault()
          let id = ''
          if (await run(async () => { id = (await api<{ id: string }>(`/requirements/${requirementId}/tests`, 'POST', { title, steps: [] })).id })) { setOpen(false); setTitle(''); onCreated(id) }
        }}>
          <Field label="Title"><Input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="Borrow an available book" /></Field>
          <ErrorNote error={error} />
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!title.trim()}>Create and add steps</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
