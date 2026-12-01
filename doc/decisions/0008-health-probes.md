# 0008. Separate liveness and readiness probes

Date: 2026-12-01
Status: accepted

## Context

One health route checked the database. An orchestrator that restarts an instance when it fails would restart a healthy API during a database outage.

## Decision

- `GET /health` is liveness: the process is up. It checks no dependency.
- `GET /ready` is readiness: the database answers, otherwise 503, so traffic is routed elsewhere without killing the instance.
- `GET /` stays as a human-friendly status page (uptime, version, environment, database).
- All three are `@Public()` and `@SkipThrottle()`: an orchestrator probes from one IP all day.

## Consequences

- Point the platform's liveness check at `/health` and its readiness check at `/ready`.
