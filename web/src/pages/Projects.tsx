import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, ArchiveRestore, ArrowRight, FlaskConical, FolderKanban, ListChecks, MoreHorizontal, Plus, Timer, Users } from 'lucide-react'
import { api, type ProjectCard } from '../api'
import { useApi } from '../hooks'
import { ROLE_HELP } from '../permissions'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '../components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../components/ui/dropdown-menu'
import { Input, Textarea } from '../components/ui/input'
import { Badge, EmptyState, ErrorNote, Field, PageHeader, Skeleton, SummaryBar, useAction } from '../ui'

const FLOW = [
  { icon: FolderKanban, title: 'Epics', text: 'The manager sets up the project and its main requirements.' },
  { icon: ListChecks, title: 'Requirements', text: 'The analyst writes functional requirements with acceptance criteria.' },
  { icon: FlaskConical, title: 'Tests', text: 'QA writes tests with ordered steps and links them to requirements.' },
  { icon: Timer, title: 'Sprints and results', text: 'Requirements go into sprints. Each run updates the status everywhere.' },
]

export default function Projects() {
  const [showArchived, setShowArchived] = useState(false)
  const { data, error, reload } = useApi<ProjectCard[]>(`/projects?includeArchived=${showArchived}`)
  const { error: actionError, run } = useAction()
  const roles = new Set(data?.map(p => p.role))

  return (
    <>
      <PageHeader title="Projects" description="Projects you are a member of. You become the manager of every project you create."
        actions={<NewProjectDialog onCreated={reload} />} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-label="Your projects">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-muted-foreground">{data ? `${data.length} project${data.length === 1 ? '' : 's'}` : 'Loading…'}</h2>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" className="size-3.5 accent-foreground" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />Show archived
            </label>
          </div>
          <ErrorNote error={error ?? actionError} />
          {!data && !error && <Card className="p-5"><Skeleton rows={4} /></Card>}
          {data?.length === 0 && (
            <EmptyState icon={FolderKanban} title="No projects yet" action={<NewProjectDialog onCreated={reload} />}>
              Create your first project, or ask a manager to add you to theirs.
            </EmptyState>
          )}
          <div className="grid gap-4 2xl:grid-cols-2">
            {data?.map(p => (
              <Card key={p.id} className="group relative transition-colors hover:border-foreground/20">
                <div className="flex items-start gap-3 p-5 pb-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-muted/60 text-sm font-semibold uppercase">{p.name.slice(0, 2)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/projects/${p.id}`} className="text-base font-semibold after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">{p.name}</Link>
                      <Badge value={p.role} />{p.isArchived && <Badge value="Archived" />}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.description || 'No description.'}</p>
                  </div>
                  {p.role === 'Manager' && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" className="relative z-10" aria-label={`Actions for ${p.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem onSelect={async () => { await run(() => api(`/projects/${p.id}/${p.isArchived ? 'unarchive' : 'archive'}`, 'POST')); reload() }}>
                          {p.isArchived ? <><ArchiveRestore />Restore</> : <><Archive />Archive</>}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>

                <div className="px-5 pb-4">
                  {p.summary.total > 0
                    ? <SummaryBar s={p.summary} />
                    : <p className="text-xs text-muted-foreground">No requirements yet.</p>}
                </div>

                <div className="grid grid-cols-4 divide-x border-t text-center">
                  {[
                    { icon: ListChecks, n: p.requirementCount, label: 'Requirements' },
                    { icon: FlaskConical, n: p.testCount, label: 'Tests' },
                    { icon: FolderKanban, n: p.epicCount, label: 'Epics' },
                    { icon: Users, n: p.memberCount, label: 'Members' },
                  ].map(x => (
                    <div key={x.label} className="px-2 py-3">
                      <div className="text-base font-semibold tabular">{x.n}</div>
                      <div className="flex items-center justify-center gap-1 text-2xs text-muted-foreground"><x.icon className="size-3" />{x.label}</div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 border-t bg-muted/30 px-5 py-2.5 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5 truncate">
                    <Timer className="size-3.5 shrink-0" />
                    {p.activeSprint ? <>Active: <span className="truncate font-medium text-foreground">{p.activeSprint}</span></> : 'No active sprint'}
                  </span>
                  <span className="flex items-center gap-1 font-medium text-foreground opacity-0 transition-opacity group-hover:opacity-100">Open<ArrowRight className="size-3.5" /></span>
                </div>
              </Card>
            ))}
          </div>
        </section>

        <aside className="grid gap-4" aria-label="About Veritrace">
          <Card>
            <CardHeader><CardTitle>How it works</CardTitle></CardHeader>
            <CardContent>
              <ol className="relative space-y-4">
                {FLOW.map((f, i) => (
                  <li key={f.title} className="relative flex gap-3">
                    {i < FLOW.length - 1 && <span aria-hidden className="absolute left-[15px] top-8 h-[calc(100%-12px)] border-l" />}
                    <span className="grid size-8 shrink-0 place-items-center rounded-md border bg-background"><f.icon className="size-4 text-muted-foreground" /></span>
                    <div>
                      <div className="text-sm font-medium">{f.title}</div>
                      <p className="text-xs leading-relaxed text-muted-foreground">{f.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-5 rounded-md bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
                Status is never typed in. A failed step fails its test, the requirement and the sprint board show it right away.
              </div>
            </CardContent>
          </Card>

          {data && data.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Your roles</CardTitle></CardHeader>
              <CardContent className="grid gap-3">
                {(['Manager', 'Analyst', 'QA'] as const).filter(r => roles.has(r)).map(r => (
                  <div key={r} className="flex items-start gap-2.5"><Badge value={r} /><span className="text-xs leading-relaxed text-muted-foreground">{ROLE_HELP[r]}.</span></div>
                ))}
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </>
  )
}

function NewProjectDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const { error, run } = useAction()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus />New project</Button></DialogTrigger>
      <DialogContent title="New project" description="You will be its manager and can add members afterwards.">
        <form className="grid gap-4" onSubmit={async e => {
          e.preventDefault()
          if (await run(() => api('/projects', 'POST', { name, description }))) { setName(''); setDescription(''); setOpen(false); onCreated() }
        }}>
          <Field label="Name"><Input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Library System" /></Field>
          <Field label="Description (optional)"><Textarea value={description} onChange={e => setDescription(e.target.value)} /></Field>
          <ErrorNote error={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!name.trim()}>Create project</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
