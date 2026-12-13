# Veritrace

Tracks requirements, sprints and tests, and shows live status.
Epic → requirement → test case → step → result. When QA records a result, the requirement and the sprint board update.

## Roles in the workflow
- **Manager / PM:** creates the project and epics, opens sprints, adds requirements to sprints.
- **Business analyst:** writes requirements and acceptance criteria.
- **QA analyst:** writes test cases and steps, runs them, records results.

## Status rules
| If | Then |
|---|---|
| any step of a test failed | test failed |
| all steps passed | test passed |
| all tests of a requirement passed | requirement verified |
| any test of a requirement failed | requirement failed |
| some tests not run | requirement waiting for tests |

Requirements and tests get short keys per project (`REQ-12`, `TEST-3`); searching for a key finds it. The test status comes from the **latest run**. A test case can cover several requirements; its result counts for each of them.
Archived projects and completed sprints are read-only (the API answers 409). The rules live in `src/Veritrace.Api/Domain/StatusRules.cs` and are covered by `tests/Veritrace.Tests`.

## Login and roles
Own email + password login (the platform has no SSO). Passwords: PBKDF2-SHA256, 210k iterations, random salt.
The session is a JWT (HS256, 7 days, no refresh token) in an HttpOnly, SameSite=Lax cookie; `Secure` is set behind HTTPS.
Roles are per project: **Manager** (everything), **Analyst** (requirements), **QA** (test cases and runs).
A user who is not a member gets 404, a member with too weak a role gets 403. Rules: `Common/Auth/Permissions.cs`.

## Demo data (optional)
If `DEMO_PASSWORD` is set, the first start creates three demo users that share that password, plus a sample project with
epics, requirements, tests, two sprints and results:

| Email | Role |
|---|---|
| `pm@veritrace.demo` | Manager |
| `analyst@veritrace.demo` | Analyst |
| `qa@veritrace.demo` | QA |

With demo data enabled, the sign-in page also shows one-click buttons for these three accounts (the server signs the session itself, no password is sent to the browser). Nothing is created, and no buttons appear, when the variable is not set. The seed runs once; it does nothing if `pm@veritrace.demo` already exists.
Demo accounts are for course evaluation only: do not reuse this pattern for real users.

## Stack
- .NET 10, ASP.NET Core Minimal API, vertical slices (`Features/<Area>/`), EF Core + PostgreSQL
- React + TypeScript (Vite) in `web/`, served by the API as static files (one service)
- UI: Tailwind CSS, components written after the [shadcn/ui](https://ui.shadcn.com) patterns (MIT) on [Radix UI](https://www.radix-ui.com) primitives (MIT), [Lucide](https://lucide.dev) icons (ISC), [Sonner](https://sonner.emilkowal.ski) toasts (MIT), Inter font (OFL, self-hosted, no CDN). Light and dark theme.

## Run locally
```bash
docker run -d --name pg -p 5432:5432 -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=veritrace postgres:17-alpine
export DATABASE_URL=postgres://postgres:dev@localhost:5432/veritrace
dotnet run --project src/Veritrace.Api        # API on :8080
cd web && npm ci && npm run dev               # UI on :5173, proxies /api
```
The app applies pending EF Core migrations at start, so an empty database gets the full schema.

## Configuration (environment variables only)
| Variable | Meaning |
|---|---|
| `PORT` | listen port, default 8080 |
| `DATABASE_URL` | `postgres://user:pass@host:port/db` or an Npgsql connection string |
| `DEMO_PASSWORD` | optional; creates the demo users and sample project (see Demo data) |
| `AUTH_RATE_LIMIT` | optional; sign-in and register attempts per minute per IP, default 20 |
| `JWT_SECRET` | signing key for session tokens (32+ random characters). If unset, a random key is used and everyone is signed out on restart |

No secrets are stored in the repo.

## Database changes
Schema changes go through migrations (`src/Veritrace.Api/Migrations`). After changing the model:
```bash
dotnet tool restore
dotnet tool run dotnet-ef migrations add <Name> --project src/Veritrace.Api --output-dir Migrations
```
`MigrationTests` fails when the model has changes that no migration covers.

## Tests
```bash
dotnet test
```
Unit tests (status rules, permissions, passwords, tokens, migrations) always run.
The API tests run the real app against PostgreSQL and are skipped unless `TEST_DATABASE_URL` is set to a server you may create databases on (each run creates and drops its own):
```bash
TEST_DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres dotnet test
```
They cover every required feature end to end (projects, epics, requirements, tests, sprints, runs, derived status, board, history), login, roles and the read-only rules. CI runs them against a Postgres service.

## Docker
```bash
docker build -t veritrace .
docker run -p 8080:8080 -e DATABASE_URL=... veritrace
```
Multi-stage build, pinned base images, non-root user (65532), `HEALTHCHECK` on `/healthz`. `/readyz` also checks the database.

## CI
`.github/workflows/ci.yml`: build, tests, vulnerable-package check, frontend build and `npm audit`, secret scan (gitleaks).

## AI use
See [AI-LOG.md](AI-LOG.md).
