# Decision Records

How decisions are recorded here. The records themselves are in [`docs/decisions/`](../decisions/), a folder that holds only records; this guide and the index live here.

One file per decision that a newcomer would otherwise question: a framework, a token design, a departure from a guide. Name it `NNNN-short-title.md`, numbered in order. **Never edit an accepted record**: a later decision supersedes it and links back (only its `Status` line changes). The `/adr` skill writes one.

```markdown
# NNNN. Title

Date: YYYY-MM-DD
Status: proposed | accepted | superseded by NNNN

## Context
What forced a choice, and the constraints.

## Decision
What was chosen.

## Consequences
What gets easier, what gets harder, what to watch.
```

If a decision rests on a claim about a tool, run the claim once and write what was run and what happened. Anything untested goes under **Not verified**.

| # | Decision | Status |
| --- | --- | --- |
| [0001](../decisions/0001-refresh-tokens.md) | Opaque, rotating refresh tokens, hashed at rest | accepted |
| [0002](../decisions/0002-default-deny-auth.md) | Authentication on by default, `@Public()` to opt out | accepted |
| [0003](../decisions/0003-prisma-client-generator.md) | The `prisma-client` generator, output in `src/generated` | accepted |
| [0004](../decisions/0004-argon2id.md) | Argon2id from Node's built-in crypto | accepted |
| [0005](../decisions/0005-nest12-vitest-node24.md) | Nest 12, Vitest and Node 24, with a CommonJS app | accepted |
| [0006](../decisions/0006-password-policy.md) | NIST password policy, no breached-password lookup yet | accepted |
| [0007](../decisions/0007-error-contract.md) | One error shape with stable codes | accepted |
| [0008](../decisions/0008-health-probes.md) | Separate liveness and readiness probes | accepted |
| [0009](../decisions/0009-integration-tests-in-ci.md) | Integration tests on a real PostgreSQL in CI | accepted |
| [0010](../decisions/0010-ai-kit.md) | The AI kit: rules, rooms, hooks, agents, skills | accepted |
| [0011](../decisions/0011-integration-files-run-serially.md) | Integration test files run one at a time | accepted |
| [0012](../decisions/0012-typescript-strictness.md) | TypeScript strictness beyond `strict` | accepted |
