import { Link, Navigate, Outlet, Route, Routes, useMatch } from 'react-router-dom'
import { RequireAuth, useAuth } from './auth'
import Projects from './pages/Projects'
import ProjectLayout from './pages/ProjectLayout'
import { HistoryPage, MembersPage, OverviewPage, RequirementsPage, SprintsPage, TestsPage } from './pages/ProjectTabs'
import RequirementPage from './pages/RequirementPage'
import TestPage from './pages/TestPage'
import BoardPage from './pages/BoardPage'
import Login from './pages/Login'
import Register from './pages/Register'
import NotFound from './pages/NotFound'
import { Logo } from './ui'

function Shell() {
  const { user, logout } = useAuth()
  const inProject = useMatch('/projects/:projectId/*') !== null
  return (
    <>
      <header className="top">
        <Link to="/" className="brand"><Logo /> Veritrace</Link>
        <span className="spacer" />
        <div className="me">
          <span title={user?.email}>{user?.name}</span>
          <button className="btn" onClick={logout}>Sign out</button>
        </div>
      </header>
      <main className={inProject ? 'wide' : undefined}><Outlet /></main>
    </>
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
