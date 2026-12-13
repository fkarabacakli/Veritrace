# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Three project roles share one workspace: manager/PM (epics, sprints), business analyst (requirements, acceptance criteria), QA analyst (test cases, runs, results). Secondary audience: the course instructor who evaluates a live demo of the app.

## Product Purpose
Veritrace tracks requirements, sprints and tests and shows live status. When QA records a step result, the test, its requirement and the sprint board update right away. Success: the demo shows traceability epic → requirement → test case → step → result in a few minutes.

## Positioning
Traceability and live derived status in one small tool: status is never typed in, it is computed from test results.

## Operating Context
University term project (CENG413), presented live on a projector and published on VibeHub. Runs as one stateless container with PostgreSQL. The VibeHub platform has no SSO, so the app has its own login.

## Capabilities and Constraints
- 24 required features (FR-01..24): projects, epics, requirements, test cases and steps, sprints, test runs, derived status, sprint board, history.
- Status rules: any failed step fails the test; all steps passed passes it; all tests passed verifies the requirement; any failed test fails it; otherwise waiting for tests.
- Bonus in scope: own login and registration, per-project roles with API 403 (a QA analyst cannot delete a requirement). Evidence attachments and AI features undecided.
- UI language: English.
- Stack: React + TypeScript (Vite) served by the .NET 10 API; no external CDNs.

## Brand Commitments
Name: Veritrace. No existing logo or palette.

## Evidence on Hand
No real customer data. Demo data must be seeded locally, never invented as customer claims.

## Product Principles
- Status is derived from results, never entered by hand.
- The demo path (project → requirement → test → sprint → run → board) must be reachable in a few clicks.
- Familiar, consistent app patterns over novelty.
- Every state is designed: empty, loading, error, forbidden.

## Accessibility & Inclusion
Keyboard operable, visible focus, contrast at least 4.5:1, readable on a projector.
