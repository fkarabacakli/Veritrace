import { useEffect, useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useMatch } from 'react-router-dom'
import * as D from '@radix-ui/react-dialog'
import { Menu } from 'lucide-react'
import { Toaster } from 'sonner'
import type { Project, Sprint } from './api'
import { RequireAuth } from './auth'
import { Sidebar } from './components/Sidebar'
import { Button } from './components/ui/button'
import { useApi } from './hooks'
import { Logo } from './ui'
import Projects from './pages/Projects'
import ProjectLayout from './pages/ProjectLayout'
import { HistoryPage, MembersPage, OverviewPage, RequirementsPage, SprintsPage, TestsPage } from './pages/ProjectTabs'
import RequirementPage from './pages/RequirementPage'
import TestPage from './pages/TestPage'
import BoardPage from './pages/BoardPage'
import Login from './pages/Login'
import Register from './pages/Register'
import NotFound from './pages/NotFound'

export interface ShellCtx { project: Project | null; projectError: string | null; reloadProject: () => void; reloadSprints: () => void }

function Shell() {
  const projectId = useMatch('/projects/:projectId/*')?.params.projectId
  const project = useApi<Project>(projectId ? `/projects/${projectId}` : null)
  const sprints = useApi<Sprint[]>(projectId ? `/projects/${projectId}/sprints` : null)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  const current = projectId && project.data?.id === projectId ? project.data : null
  const ctx: ShellCtx = { project: current, projectError: projectId ? project.error : null, reloadProject: project.reload, reloadSprints: sprints.reload }

  return (
    <div className="min-h-screen lg:pl-60">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-sidebar-border bg-sidebar lg:block">
        <Sidebar project={current} sprints={current ? sprints.data : null} />
      </aside>

      <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur lg:hidden">
        <D.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <D.Trigger asChild><Button variant="ghost" size="icon" aria-label="Open menu"><Menu /></Button></D.Trigger>
          <D.Portal>
            <D.Overlay className="fixed inset-0 z-40 bg-black/40 data-[state=open]:animate-fade-in" />
            <D.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r bg-sidebar shadow-pop focus:outline-none">
              <D.Title className="sr-only">Navigation</D.Title>
              <D.Description className="sr-only">Main navigation</D.Description>
              <Sidebar project={current} sprints={current ? sprints.data : null} onNavigate={() => setMenuOpen(false)} />
            </D.Content>
          </D.Portal>
        </D.Root>
        <Logo size={20} /><span className="font-semibold">Veritrace</span>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <Outlet context={ctx} />
      </main>
      <Toaster position="bottom-right" toastOptions={{ className: 'text-sm' }} />
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<RequireAuth><Shell /></RequireAuth>}>
        <Route path="/" element={<Projects />} />
        <Route path="/projects/:projectId" element={<ProjectLayout />}>
          <Route index element={<Navigate to="overview" replace />} />
          <Route path="overview" element={<OverviewPage />} />
          <Route path="requirements" element={<RequirementsPage />} />
          <Route path="requirements/:requirementId" element={<RequirementPage />} />
          <Route path="tests" element={<TestsPage />} />
          <Route path="tests/:testId" element={<TestPage />} />
          <Route path="sprints" element={<SprintsPage />} />
          <Route path="sprints/:sprintId" element={<BoardPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="members" element={<MembersPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
