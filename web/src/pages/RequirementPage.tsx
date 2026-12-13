import { useEffect, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { Copy, FlaskConical, Link2Off, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, type Priority, type Requirement, type TestRow } from '../api'
import { useApi } from '../hooks'
import { can, readOnlyReason, writeRole } from '../permissions'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../components/ui/dropdown-menu'
import { Input, Select, Textarea } from '../components/ui/input'
import { Badge, ConfirmButton, EmptyState, ErrorNote, Field, PageHeader, PriorityLabel, PrioritySelect, Skeleton, plural, useAction } from '../ui'
import type { ProjectCtx } from './ProjectTabs'
import NotFound from './NotFound'

interface Detail { requirement: Requirement; tests: TestRow[] }

export default function RequirementPage() {
  const { requirementId } = useParams()
  const { project, reload: reloadProject } = useOutletContext<ProjectCtx>()
  const navigate = useNavigate()
  const base = `/projects/${project.id}`
  const { data, error, reload } = useApi<Detail>(`/requirements/${requirementId}`)
  const allTests = useApi<TestRow[]>(`${base}/tests`)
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
  if (!data) return <Skeleton rows={6} />
  const r = data.requirement
  const editReq = can(writeRole(project), 'WriteRequirements')
  const editTests = can(writeRole(project), 'WriteTests')
  const linkable = (allTests.data ?? []).filter(t => !data.tests.some(x => x.id === t.id))
  const n = data.tests.length
  const count = (st: string) => data.tests.filter(t => t.status === st).length
  const why = n === 0 ? 'No tests yet, so it is waiting for tests.'
    : count('Failed') > 0 ? `${count('Failed')} of ${plural(n, 'test')} failed.`
    : count('Passed') === n ? `All ${plural(n, 'test')} passed.`
    : `${count('NotRun')} of ${plural(n, 'test')} not run yet.`
  const refresh = () => { reload(); allTests.reload() }
  const dirty = title !== r.title || description !== r.description || criteria !== r.acceptanceCriteria || priority !== r.priority

  return (
    <>
      <PageHeader back={{ to: `${base}/requirements`, label: 'Requirements' }} title={r.title} badges={<Badge value={r.status} />}
        description={<><span className="text-foreground/80">{r.epicName}</span> · {why}</>} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader><div><CardTitle>Tests</CardTitle><CardDescription>The requirement is verified when all of them pass</CardDescription></div></CardHeader>
          {editTests && (
            <div className="grid gap-2 border-b px-4 py-3 sm:grid-cols-[1fr_auto]">
              <form className="flex gap-2" onSubmit={async e => {
                e.preventDefault()
                if (await run(() => api(`/requirements/${r.id}/tests`, 'POST', { title: testTitle, steps: [] }))) { setTestTitle(''); refresh(); toast.success('Test created') }
              }}>
                <Input aria-label="New test title" placeholder="New test title" value={testTitle} onChange={e => setTestTitle(e.target.value)} />
                <Button variant="outline" disabled={!testTitle.trim()}><Plus />Create</Button>
              </form>
              {linkable.length > 0 && (
                <Select aria-label="Link an existing test" value="" onChange={async e => {
                  if (e.target.value) { await run(() => api(`/tests/${e.target.value}/requirements/${r.id}`, 'POST')); refresh(); toast.success('Test linked') }
                }}>
                  <option value="">Link existing test…</option>
                  {linkable.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
                </Select>
              )}
            </div>
          )}
          {n === 0
            ? <CardContent><EmptyState icon={FlaskConical} title="No tests yet" className="border-0 py-6">{editTests ? 'Create a test or link an existing one.' : 'QA adds tests.'}</EmptyState></CardContent>
            : (
              <ul className="divide-y">
                {data.tests.map(t => (
                  <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40">
                    <FlaskConical className="size-4 shrink-0 text-muted-foreground" />
                    <Link to={`${base}/tests/${t.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline underline-offset-4">{t.title}</Link>
                    <span className="hidden text-xs text-muted-foreground sm:inline tabular">{plural(t.stepCount, 'step')}</span>
                    <Badge value={t.status} />
                    {editTests && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${t.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem onSelect={async () => { await run(() => api(`/tests/${t.id}/copy`, 'POST')); refresh(); toast.success('Test copied') }}><Copy />Copy</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem destructive onSelect={async () => { await run(() => api(`/tests/${t.id}/requirements/${r.id}`, 'DELETE')); refresh() }}><Link2Off />Unlink from requirement</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </li>
                ))}
              </ul>
            )}
        </Card>

        <Card>
          <CardHeader><CardTitle>Details</CardTitle>{editReq ? null : <PriorityLabel value={r.priority} />}</CardHeader>
          <CardContent>
            <form className="grid gap-4" onSubmit={async e => {
              e.preventDefault()
              if (await run(() => api(`/requirements/${r.id}`, 'PUT', { title, description, acceptanceCriteria: criteria, priority }))) { reload(); toast.success('Requirement saved') }
            }}>
              <Field label="Title"><Input value={title} readOnly={!editReq} onChange={e => setTitle(e.target.value)} /></Field>
              <Field label="Description"><Textarea value={description} readOnly={!editReq} onChange={e => setDescription(e.target.value)} placeholder={editReq ? 'What and why' : ''} /></Field>
              <Field label="Acceptance criteria"><Textarea value={criteria} readOnly={!editReq} onChange={e => setCriteria(e.target.value)} className="min-h-[100px]" /></Field>
              {editReq && <Field label="Priority"><PrioritySelect className="w-full" value={priority} onChange={setPriority} /></Field>}
              <ErrorNote error={actionError} />
              {editReq
                ? (
                  <div className="flex items-center justify-between gap-2 border-t pt-4">
                    <ConfirmButton label="Delete" title="Delete this requirement?" description="Its tests stay in the project but are no longer linked to it." confirmLabel="Delete requirement"
                      trigger={<Button type="button" variant="ghost-destructive" size="sm"><Trash2 />Delete</Button>}
                      onConfirm={async () => { if (await run(() => api(`/requirements/${r.id}`, 'DELETE'))) { reloadProject(); navigate(`${base}/requirements`) } }} />
                    <Button disabled={!title.trim() || !dirty}>Save changes</Button>
                  </div>
                )
                : <p className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{readOnlyReason(project)}</p>}
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
