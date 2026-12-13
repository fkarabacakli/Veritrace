import { useEffect } from 'react'
import { Outlet, useOutletContext } from 'react-router-dom'
import { Archive } from 'lucide-react'
import type { ShellCtx } from '../App'
import { rememberProject } from '../lib/time'
import { Skeleton } from '../ui'
import NotFound from './NotFound'

/** Everything inside one project. The project itself is loaded by the shell (it also feeds the sidebar). */
export default function ProjectLayout() {
  const { project, projectError, sprints, reloadProject, reloadSprints } = useOutletContext<ShellCtx>()
  useEffect(() => { if (project) rememberProject(project.id) }, [project?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (projectError) return <NotFound />
  if (!project) return <Skeleton rows={5} />
  return (
    <>
      {project.isArchived && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-2.5 text-sm text-muted-foreground">
          <Archive className="size-4" />This project is archived and read-only. A manager can restore it from the project list.
        </div>
      )}
      <Outlet context={{ project, sprints, reload: reloadProject, reloadSprints }} />
    </>
  )
}
