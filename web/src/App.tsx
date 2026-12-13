import { Link, Route, Routes } from 'react-router-dom'
import Projects from './pages/Projects'
import ProjectPage from './pages/ProjectPage'
import RequirementPage from './pages/RequirementPage'
import TestPage from './pages/TestPage'
import BoardPage from './pages/BoardPage'

export default function App() {
  return (
    <>
      <header className="top">
        <Link to="/" className="brand">Veritrace</Link>
        <span className="muted">requirements · sprints · tests</span>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Projects />} />
          <Route path="/projects/:projectId" element={<ProjectPage />} />
          <Route path="/projects/:projectId/requirements/:requirementId" element={<RequirementPage />} />
          <Route path="/projects/:projectId/requirements/:requirementId/tests/:testId" element={<TestPage />} />
          <Route path="/projects/:projectId/sprints/:sprintId" element={<BoardPage />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  )
}
