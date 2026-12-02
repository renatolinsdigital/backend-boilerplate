# 0002. Authentication on by default, `@Public()` to opt out

Date: 2026-12-01
Status: accepted

## Context

Routes were protected one by one with `@UseGuards(AuthGuard)`. Forgetting the decorator on a new route left it open, and nothing failed.

## Decision

`AuthGuard` is a global guard (`APP_GUARD`), registered after the rate limiter. A route that must be anonymous says `@Public()` (read from the handler, then the class). Registration, login, refresh, logout and the health probes are public.

## Consequences

- A forgotten decorator now makes a route more protected, never exposed.
- Authentication is still not authorization: a route that touches a resource checks role or ownership itself (`DELETE /users/:id` allows admins or the user themselves).
- Tests of a controller must register the same global guards as `AppModule`, or they test a route production does not have.
