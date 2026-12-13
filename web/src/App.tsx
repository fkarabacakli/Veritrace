import { Link, Outlet, Route, Routes } from 'react-router-dom'
import { RequireAuth, useAuth } from './auth'
import Projects from './pages/Projects'
import ProjectPage from './pages/ProjectPage'
import RequirementPage from './pages/RequirementPage'
import TestPage from './pages/TestPage'
import BoardPage from './pages/BoardPage'
import Login from './pages/Login'
import Register from './pages/Register'
import NotFound from './pages/NotFound'
import { Logo } from './ui'

function Shell() {
  const { user, logout } = useAuth()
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
      <main><Outlet /></main>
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
        <Route path="/projects/:projectId" element={<ProjectPage />} />
        <Route path="/projects/:projectId/requirements/:requirementId" element={<RequirementPage />} />
        <Route path="/projects/:projectId/requirements/:requirementId/tests/:testId" element={<TestPage />} />
        <Route path="/projects/:projectId/sprints/:sprintId" element={<BoardPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
