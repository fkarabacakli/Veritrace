import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Check, ChevronsUpDown, Search, FlaskConical, FolderKanban, History, LayoutDashboard, ListChecks, LogOut, Monitor, Moon, Sun, Timer, Users } from 'lucide-react'
import type { Project, ProjectCard, Sprint } from '../api'
import { useAuth } from '../auth'
import { useApi } from '../hooks'
import { cn } from '../lib/utils'
import { applyTheme, getTheme, type Theme } from '../theme'
import { Badge } from '../ui'
import { openCommandPalette, shortcutLabel } from './CommandPalette'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu'

const item = ({ isActive }: { isActive: boolean }) =>
  cn('flex h-8 items-center gap-2.5 rounded-md px-2 text-sm font-medium transition-colors [&_svg]:size-4 [&_svg]:shrink-0',
    isActive ? 'bg-sidebar-accent text-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground')

const initials = (name: string) => name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'

/** Navigation inside one project. Outside projects the app uses the top bar instead. */
export function Sidebar({ project, sprints, onNavigate }: { project: Project; sprints?: Sprint[] | null; onNavigate?: () => void }) {
  const base = `/projects/${project.id}`
  return (
    <div className="flex h-full flex-col">
      <div className="p-2"><ProjectSwitcher current={project} /></div>
      <div className="px-3">
        <button onClick={openCommandPalette} className="flex h-8 w-full items-center gap-2 rounded-md border bg-background px-2.5 text-sm text-muted-foreground shadow-xs hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          <Search className="size-4" /><span className="flex-1 text-left">Search…</span><kbd className="rounded border bg-muted px-1 text-2xs">{shortcutLabel}</kbd>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4 pt-2" aria-label="Project" onClick={e => { if ((e.target as HTMLElement).closest('a')) onNavigate?.() }}>
        <div className="space-y-0.5">
          <NavLink to={`${base}/overview`} className={item}><LayoutDashboard />Overview</NavLink>
          <NavLink to={`${base}/requirements`} className={item}><ListChecks /><span className="flex-1">Requirements</span><span className="text-xs text-muted-foreground tabular">{project.requirementCount}</span></NavLink>
          <NavLink to={`${base}/tests`} className={item}><FlaskConical />Tests</NavLink>
          <NavLink to={`${base}/sprints`} end className={item}><Timer /><span className="flex-1">Sprints</span><span className="text-xs text-muted-foreground tabular">{sprints?.length ?? ''}</span></NavLink>
          {sprints && sprints.length > 0 && (
            <div className="ml-[17px] space-y-0.5 border-l pl-2.5">
              {sprints.map(s => (
                <NavLink key={s.id} to={`${base}/sprints/${s.id}`} className={({ isActive }) => cn(item({ isActive }), 'h-7 text-[13px] font-normal')}>
                  <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', s.state === 'Active' ? 'bg-brand' : s.state === 'Completed' ? 'bg-success' : 'bg-muted-foreground/50')} />
                  <span className="truncate">{s.name}</span>
                </NavLink>
              ))}
            </div>
          )}
          <NavLink to={`${base}/history`} className={item}><History />History</NavLink>
          <NavLink to={`${base}/members`} className={item}><Users />Members</NavLink>
        </div>
      </nav>

      <div className="border-t border-sidebar-border p-2"><UserMenu /></div>
    </div>
  )
}

/** Shows the current project; opens a list of the others. */
function ProjectSwitcher({ current }: { current: Project }) {
  const [open, setOpen] = useState(false)
  const projects = useApi<ProjectCard[]>(open ? '/projects' : null)
  const navigate = useNavigate()
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-md p-2 text-left hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-ring" aria-label="Switch project">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-foreground text-xs font-semibold text-background">{initials(current.name)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{current.name}</span>
          <span className="mt-0.5 flex items-center gap-1"><Badge value={current.role} className="px-1 py-0 text-2xs" />{current.isArchived && <Badge value="Archived" className="px-1 py-0 text-2xs" />}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Your projects</DropdownMenuLabel>
        {!projects.data && <div className="px-2 py-1.5 text-xs text-muted-foreground">Loading…</div>}
        {projects.data?.map(p => (
          <DropdownMenuItem key={p.id} onSelect={() => navigate(`/projects/${p.id}`)}>
            <span className="grid size-5 place-items-center rounded bg-muted text-2xs font-semibold">{initials(p.name)}</span>
            <span className="flex-1 truncate">{p.name}</span>
            {p.id === current.id && <Check className="!text-foreground" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link to="/"><FolderKanban />All projects</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Account menu: theme and sign out. "full" fits the sidebar footer, "compact" the top bar. */
export function UserMenu({ variant = 'full' }: { variant?: 'full' | 'compact' }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [theme, setTheme] = useState<Theme>(getTheme())
  const pick = (t: Theme) => { applyTheme(t); setTheme(t) }
  const avatar = <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background">{initials(user?.name ?? '')}</span>
  return (
    <DropdownMenu>
      {variant === 'full'
        ? (
          <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-md p-2 text-left hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-ring">
            {avatar}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{user?.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
            </span>
            <ChevronsUpDown className="size-4 text-muted-foreground" />
          </DropdownMenuTrigger>
        )
        : <DropdownMenuTrigger className="rounded-full focus-visible:ring-2 focus-visible:ring-ring" aria-label="Account menu">{avatar}</DropdownMenuTrigger>}
      <DropdownMenuContent align={variant === 'full' ? 'start' : 'end'} side={variant === 'full' ? 'top' : 'bottom'} className="w-56">
        {variant === 'compact' && <><DropdownMenuLabel className="text-foreground"><div className="font-medium">{user?.name}</div><div className="font-normal text-muted-foreground">{user?.email}</div></DropdownMenuLabel><DropdownMenuSeparator /></>}
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        {([['system', 'System', Monitor], ['light', 'Light', Sun], ['dark', 'Dark', Moon]] as const).map(([v, label, Icon]) => (
          <DropdownMenuItem key={v} onSelect={() => pick(v)}><Icon />{label}{theme === v && <Check className="ml-auto !text-foreground" />}</DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={async () => { await logout(); navigate('/login') }}><LogOut />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
