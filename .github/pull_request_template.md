## What and why

<!-- One or two sentences. -->

## Checklist

- [ ] `npm run lint && npm run format:check && npm run typecheck && npm test && npm run build` passes
- [ ] New or changed endpoint: input validated with `ZodValidationPipe`, protected by default (`@Public()` only if it must be anonymous), no privileged fields (role, ids) accepted from the client, no secrets returned
- [ ] Security-relevant behavior has a test that fails if it breaks (401, 403, 400, 429 as applicable)
- [ ] Schema or query change: tried against a real PostgreSQL (`npm run prisma:migrate`), not only mocks
- [ ] Dependency or config change: ran the "from scratch" check in [Lessons Learned](../docs/process/lessons_learned.md#the-full-check)
- [ ] Docs updated in this PR, and they only claim what the code does
- [ ] No leftover dead code, commented-out code or `any`

<!-- Hit a new pitfall while working on this? Add a row to docs/process/lessons_learned.md. -->
