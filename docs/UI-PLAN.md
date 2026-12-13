# Veritrace UI plan

Mode: **Operate** (impeccable). Restrained color, one sans family, fixed rem scale, 150-250 ms transitions, no decorative motion, density medium for projector use. Accent colour only for primary actions, selection and status.

## Roles and permissions
| Action | Manager/PM | Analyst | QA |
|---|---|---|---|
| Create/archive project, manage members | yes | no | no |
| Epics, sprints, sprint membership | yes | no | no |
| Requirements create/edit/delete | yes | yes | no (delete: 403) |
| Test cases and steps | yes | no | yes |
| Run tests, record results | yes | no | yes |
| Read everything | yes | yes | yes |

## Pages and requirements
1. **Sign in** `/login` - email, password, inline error, link to register, no stack traces. Redirects to the page asked for.
2. **Register** `/register` - name, email, password with rules shown, duplicate-email error.
3. **Projects** `/` - list with epic/requirement counts and a status bar, create form, archive/restore, empty state that explains the first step.
4. **Project** `/projects/:id` - header with role badge; tabs Requirements | Sprints | History | Members.
   - Requirements: epic list with priority; requirement table with filters (epic, status, priority, text); inline create; inline rename/delete with confirmation row (no `prompt()`).
   - Sprints: create, state, add/remove requirements, summary bar, link to board.
   - History: recent runs, who ran them.
   - Members: invite by email, set role, remove (manager only).
5. **Requirement** `/projects/:id/requirements/:rid` - description, acceptance criteria, priority, status, linked tests with status, add/copy/delete test.
6. **Test** `/.../tests/:tid` - ordered step editor (add, reorder, remove), run panel (pass/fail/not run per step, note), run history with who and when.
7. **Sprint board** `/projects/:id/sprints/:sid` - three columns (waiting, failed, verified), summary bar, live refresh, card shows epic and test count.
8. **Forbidden / not found** - clear message, way back.
9. **App shell** - top bar: brand, project switcher, user menu (name, sign out).

## Shared states
Skeleton loading, designed empty states, inline errors with recovery, 403 message ("Your role cannot do this"), disabled controls for actions the role cannot take, mobile layout at 375 px, keyboard focus on every control.

## Backend needed for login and roles
Users table, password hashing, cookie session, ProjectMember(project, user, role), authorization checks on every write endpoint returning 403, `/api/auth/*` (register, login, logout, me), members endpoints, tests for permissions.

## Build order
1. Auth backend + permission tests.
2. App shell, sign in, register.
3. Design tokens and shared components (buttons, inputs, badges, table, empty, skeleton, inline confirm).
4. Projects, Project (all tabs incl. Members), Requirement, Test, Board.
5. Critique, audit, polish pass; mobile and keyboard check.
