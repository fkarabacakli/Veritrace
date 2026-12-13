import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Archive, ArchiveRestore, ArrowRight, FlaskConical, FolderKanban, Info, LayoutDashboard, ListChecks, MoreHorizontal, Plus, Timer, Users } from 'lucide-react'
import { api, type ProjectCard } from '../api'
import { useAuth } from '../auth'
import { useApi } from '../hooks'
import { lastProject, timeAgo } from '../lib/time'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '../components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../components/ui/dropdown-menu'
import { Input, Textarea } from '../components/ui/input'
import { Badge, ErrorNote, Field, Skeleton, SummaryBar, useAction } from '../ui'

const initials = (name: string) => name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()

export default function Projects() {
  const { user } = useAuth()
  const [showArchived, setShowArchived] = useState(false)
  const { data, error, reload } = useApi<ProjectCard[]>(`/projects?includeArchived=${showArchived}`)
  const { error: actionError, run } = useAction()
  const active = data?.filter(p => !p.isArchived) ?? []
  const resume = active.find(p => p.id === lastProject()) ?? active[0]
  const managed = data?.filter(p => p.role === 'Manager').length ?? 0
  const firstName = user?.name.split(/\s+/)[0]

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Welcome back{firstName ? `, ${firstName}` : ''}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Your projects</h1>
          {data && data.length > 0 && <p className="mt-1 text-sm text-muted-foreground">{data.length} project{data.length === 1 ? '' : 's'} · you manage {managed}</p>}
        </div>
        <NewProjectDialog onCreated={reload} />
      </div>

      <ErrorNote error={error ?? actionError} />
      {!data && !error && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map(i => <Card key={i} className="h-56 p-5"><Skeleton rows={4} /></Card>)}</div>}

      {data?.length === 0 && !showArchived && <Onboarding onCreated={reload} />}

      {resume && <ContinueCard p={resume} />}

      {data && (data.length > 0 || showArchived) && (
        <>
          <div className="mb-3 mt-10 flex items-center justify-between">
            <h2 className="text-sm font-medium">All projects</h2>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" className="size-3.5 accent-foreground" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />Show archived
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.map(p => <ProjectTile key={p.id} p={p} onArchive={async () => { await run(() => api(`/projects/${p.id}/${p.isArchived ? 'unarchive' : 'archive'}`, 'POST')); reload() }} />)}
            <NewProjectDialog onCreated={reload} trigger={
              <button className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                <span className="grid size-9 place-items-center rounded-md border bg-background"><Plus className="size-4" /></span>New project
              </button>
            } />
          </div>
        </>
      )}

      <p className="mt-10 flex items-start gap-2 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-px size-3.5 shrink-0" />
        Status is never typed in: a failed test step fails its test, the requirements it covers and their sprint, right away.
      </p>
    </>
  )
}

/** The project the user last opened, with one-click shortcuts. */
function ContinueCard({ p }: { p: ProjectCard }) {
  return (
    <Card className="overflow-hidden">
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center">
        <div className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-foreground text-base font-semibold text-background">{initials(p.name)}</span>
          <div className="min-w-0">
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Continue where you left off</div>
            <div className="mt-0.5 truncate text-lg font-semibold">{p.name}</div>
            <div className="text-xs text-muted-foreground">{p.lastRunAt ? <>Last test run {timeAgo(p.lastRunAt)}</> : 'No test runs yet'}</div>
          </div>
        </div>
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-sm">
            <Timer className="size-4 text-muted-foreground" />
            {p.activeSprint ? <span className="truncate">Active sprint: <span className="font-medium">{p.activeSprint.name}</span></span> : <span className="text-muted-foreground">No active sprint</span>}
          </div>
          {p.summary.total > 0 ? <SummaryBar s={p.summary} /> : <p className="text-xs text-muted-foreground">No requirements yet.</p>}
        </div>
        <div className="flex flex-wrap gap-2 md:justify-end">
          <Button asChild variant="outline"><Link to={`/projects/${p.id}/overview`}><LayoutDashboard />Overview</Link></Button>
          {p.activeSprint && <Button asChild><Link to={`/projects/${p.id}/sprints/${p.activeSprint.id}`}>Open board<ArrowRight /></Link></Button>}
        </div>
      </div>
    </Card>
  )
}

function ProjectTile({ p, onArchive }: { p: ProjectCard; onArchive: () => void }) {
  return (
    <Card className="group relative flex min-h-56 flex-col transition-colors hover:border-foreground/20">
      <div className="flex items-start gap-3 p-5 pb-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-md border bg-muted/60 text-xs font-semibold">{initials(p.name)}</span>
        <div className="min-w-0 flex-1">
          <Link to={`/projects/${p.id}`} className="block truncate font-semibold after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">{p.name}</Link>
          <div className="mt-1 flex gap-1"><Badge value={p.role} />{p.isArchived && <Badge value="Archived" />}</div>
        </div>
        {p.role === 'Manager' && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" className="relative z-10 -mr-1 -mt-1" aria-label={`Actions for ${p.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={onArchive}>{p.isArchived ? <><ArchiveRestore />Restore</> : <><Archive />Archive</>}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <p className="line-clamp-2 px-5 text-sm text-muted-foreground">{p.description || 'No description.'}</p>
      <div className="mt-auto px-5 pb-4 pt-4">{p.summary.total > 0 ? <SummaryBar s={p.summary} /> : <p className="text-xs text-muted-foreground">No requirements yet.</p>}</div>
      <div className="flex items-center gap-4 border-t px-5 py-2.5 text-xs text-muted-foreground tabular">
        <span className="flex items-center gap-1" title="Requirements"><ListChecks className="size-3.5" />{p.requirementCount}</span>
        <span className="flex items-center gap-1" title="Tests"><FlaskConical className="size-3.5" />{p.testCount}</span>
        <span className="flex items-center gap-1" title="Members"><Users className="size-3.5" />{p.memberCount}</span>
        <span className="ml-auto flex items-center gap-1 truncate"><Activity className="size-3.5" />{p.lastRunAt ? timeAgo(p.lastRunAt) : 'No runs'}</span>
      </div>
    </Card>
  )
}

function Onboarding({ onCreated }: { onCreated: () => void }) {
  const steps = [
    { icon: FolderKanban, title: 'Create a project', text: 'You become its manager.' },
    { icon: Users, title: 'Add your team', text: 'Analysts write requirements, QA writes and runs tests.' },
    { icon: ListChecks, title: 'Trace to results', text: 'Requirements turn verified or failed from test results.' },
  ]
  return (
    <Card className="p-8 text-center">
      <h2 className="text-lg font-semibold">Start your first project</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">You are not a member of any project yet. Create one, or ask a manager to add you by email.</p>
      <div className="mx-auto mt-8 grid max-w-3xl gap-4 text-left sm:grid-cols-3">
        {steps.map((s, i) => (
          <div key={s.title} className="rounded-lg border p-4">
            <div className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span><s.icon className="size-4 text-muted-foreground" /></div>
            <div className="mt-3 text-sm font-medium">{s.title}</div>
            <p className="mt-1 text-xs text-muted-foreground">{s.text}</p>
          </div>
        ))}
      </div>
      <div className="mt-8"><NewProjectDialog onCreated={onCreated} /></div>
    </Card>
  )
}

function NewProjectDialog({ onCreated, trigger }: { onCreated: () => void; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const { error, run } = useAction()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button><Plus />New project</Button>}</DialogTrigger>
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
