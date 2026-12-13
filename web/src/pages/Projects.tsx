import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, ArchiveRestore, FolderKanban, MoreHorizontal, Plus } from 'lucide-react'
import { api, type Project } from '../api'
import { useApi } from '../hooks'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '../components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../components/ui/dropdown-menu'
import { Input, Textarea } from '../components/ui/input'
import { Table, TBody, TD, TH, THead, TR } from '../components/ui/table'
import { Badge, EmptyState, ErrorNote, Field, PageHeader, Skeleton, plural, useAction } from '../ui'

export default function Projects() {
  const [showArchived, setShowArchived] = useState(false)
  const { data, error, reload } = useApi<Project[]>(`/projects?includeArchived=${showArchived}`)
  const { error: actionError, run } = useAction()

  return (
    <>
      <PageHeader title="Projects" description="Projects you are a member of. You become the manager of every project you create."
        actions={<NewProjectDialog onCreated={reload} />} />

      <div className="mb-3 flex items-center justify-end">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" className="size-3.5 accent-foreground" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />Show archived
        </label>
      </div>
      <ErrorNote error={error ?? actionError} />

      {!data && !error && <Card className="p-4"><Skeleton /></Card>}
      {data?.length === 0 && (
        <EmptyState icon={FolderKanban} title="No projects yet" action={<NewProjectDialog onCreated={reload} />}>
          Create your first project, or ask a manager to add you to theirs.
        </EmptyState>
      )}
      {data && data.length > 0 && (
        <Card>
          <Table>
            <THead><TR className="hover:bg-transparent"><TH>Project</TH><TH>Your role</TH><TH className="hidden sm:table-cell">Content</TH><TH className="w-10" /></TR></THead>
            <TBody>
              {data.map(p => (
                <TR key={p.id}>
                  <TD>
                    <div className="flex items-center gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-md border bg-muted/60 text-xs font-semibold uppercase">{p.name.slice(0, 2)}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link to={`/projects/${p.id}`} className="font-medium hover:underline underline-offset-4">{p.name}</Link>
                          {p.isArchived && <Badge value="Archived" />}
                        </div>
                        {p.description && <div className="truncate text-xs text-muted-foreground">{p.description}</div>}
                      </div>
                    </div>
                  </TD>
                  <TD><Badge value={p.role} /></TD>
                  <TD className="hidden text-muted-foreground sm:table-cell tabular">{plural(p.epicCount, 'epic')} · {plural(p.requirementCount, 'requirement')}</TD>
                  <TD className="text-right">
                    {p.role === 'Manager' && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem onSelect={async () => { await run(() => api(`/projects/${p.id}/${p.isArchived ? 'unarchive' : 'archive'}`, 'POST')); reload() }}>
                            {p.isArchived ? <><ArchiveRestore />Restore</> : <><Archive />Archive</>}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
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
