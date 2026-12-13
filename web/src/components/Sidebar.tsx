import { NavLink, useNavigate } from 'react-router-dom'
import { Check, ChevronsUpDown, FlaskConical, FolderKanban, History, LayoutDashboard, ListChecks, LogOut, Monitor, Moon, Sun, Timer, Users } from 'lucide-react'
import type { Project, Sprint } from '../api'
import { useAuth } from '../auth'
import { cn } from '../lib/utils'
import { applyTheme, getTheme, type Theme } from '../theme'
import { Badge, Logo } from '../ui'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu'
import { useState } from 'react'

const item = ({ isActive }: { isActive: boolean }) =>
  cn('flex h-8 items-center gap-2.5 rounded-md px-2 text-sm font-medium transition-colors [&_svg]:size-4 [&_svg]:shrink-0',
    isActive ? 'bg-sidebar-accent text-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground')

export function Sidebar({ project, sprints, onNavigate }: { project?: Project | null; sprints?: Sprint[] | null; onNavigate?: () => void }) {
  const base = project ? `/projects/${project.id}` : ''
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 px-4">
        <Logo size={22} />
        <span className="text-[15px] font-semibold tracking-tight">Veritrace</span>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4" aria-label="Main" onClick={e => { if ((e.target as HTMLElement).closest('a')) onNavigate?.() }}>
        <div className="space-y-0.5">
          <NavLink to="/" end className={item}><FolderKanban />All projects</NavLink>
        </div>

        {project && (
          <div>
            <div className="mb-2 px-2">
              <div className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground" title={project.name}>{project.name}</div>
              <div className="mt-1.5 flex gap-1"><Badge value={project.role} />{project.isArchived && <Badge value="Archived" />}</div>
            </div>
            <div className="space-y-0.5">
              <NavLink to={`${base}/overview`} className={item}><LayoutDashboard />Overview</NavLink>
              <NavLink to={`${base}/requirements`} className={item}><ListChecks /><span className="flex-1">Requirements</span><span className="text-xs text-muted-foreground tabular">{project.requirementCount}</span></NavLink>
              <NavLink to={`${base}/tests`} className={item}><FlaskConical />Tests</NavLink>
              <NavLink to={`${base}/sprints`} end className={item}><Timer /><span className="flex-1">Sprints</span><span className="text-xs text-muted-foreground tabular">{sprints?.length ?? ''}</span></NavLink>
              {sprints && sprints.length > 0 && (
                <div className="ml-[17px] space-y-0.5 border-l pl-2.5">
                  {sprints.map(s => (
                    <NavLink key={s.id} to={`${base}/sprints/${s.id}`} className={({ isActive }) => cn(item({ isActive }), 'h-7 text-[13px] font-normal')}>
                      <span aria-hidden className={cn('size-1.5 rounded-full', s.state === 'Active' ? 'bg-brand' : s.state === 'Completed' ? 'bg-success' : 'bg-muted-foreground/50')} />
                      <span className="truncate">{s.name}</span>
                    </NavLink>
                  ))}
                </div>
              )}
              <NavLink to={`${base}/history`} className={item}><History />History</NavLink>
              <NavLink to={`${base}/members`} className={item}><Users />Members</NavLink>
            </div>
          </div>
        )}
      </nav>

      <UserMenu />
    </div>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [theme, setTheme] = useState<Theme>(getTheme())
  const pick = (t: Theme) => { applyTheme(t); setTheme(t) }
  const initials = (user?.name ?? '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div className="border-t border-sidebar-border p-2">
      <DropdownMenu>
        <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-md p-2 text-left hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-ring">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background">{initials}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user?.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top" className="w-56">
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          {([['system', 'System', Monitor], ['light', 'Light', Sun], ['dark', 'Dark', Moon]] as const).map(([v, label, Icon]) => (
            <DropdownMenuItem key={v} onSelect={() => pick(v)}><Icon />{label}{theme === v && <Check className="ml-auto !text-foreground" />}</DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={async () => { await logout(); navigate('/login') }}><LogOut />Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
