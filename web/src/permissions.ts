import type { Project, Role } from './api'

export type Perm = 'ManageProject' | 'ManageMembers' | 'ManageEpics' | 'ManageSprints' | 'WriteRequirements' | 'WriteTests' | 'RunTests'

/** Mirrors Common/Auth/Permissions.cs. The API still enforces it; this only hides controls. */
export function can(role: Role | undefined, perm: Perm): boolean {
  if (!role) return false
  if (perm === 'WriteRequirements') return role === 'Manager' || role === 'Analyst'
  if (perm === 'WriteTests' || perm === 'RunTests') return role === 'Manager' || role === 'QA'
  return role === 'Manager'
}

export const ROLE_HELP: Record<Role, string> = {
  Manager: 'Manages the project, epics, sprints and members',
  Analyst: 'Writes requirements and acceptance criteria',
  QA: 'Writes and runs test cases',
}

/** Role to use for write checks: an archived project is read-only for everyone. */
export const writeRole = (p: Pick<Project, 'role' | 'isArchived'>): Role | undefined => (p.isArchived ? undefined : p.role)

export const readOnlyReason = (p: Pick<Project, 'role' | 'isArchived'>) =>
  p.isArchived ? 'This project is archived, so it is read-only.' : `Your role (${p.role}) can read this but not change it.`
