# AI use log

Rules: I can explain every line, I keep this log, no secrets in chat or repo, AI code passes the same pipeline checks.

| Date | Tool | Task | What I changed | A mistake it made |
|---|---|---|---|---|
| 2026-12-13 | Claude Code | .NET scaffold, health endpoints, Dockerfile | Chose project name and stack (.NET, Minimal API, vertical slices) | Dockerfile copied a solution file that did not exist (`.slnx` vs `.sln`); caught when reviewing the file |
| 2026-12-13 | Claude Code | Domain model, status rules, API slices, React UI | Reviewed status rules against the course slide | Latest Npgsql package targeted net11; pinned the 10.x line |
