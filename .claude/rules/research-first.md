# Research First

Loaded every session. Training data ages and so do the docs. Before an important step, check what is current, and say so when the repo has fallen behind. This repo has already been wrong by trusting memory (see `docs/process/lessons_learned.md`: the Nest 12 and Jest claim was written before it was tested).

## Important steps

- Choosing or upgrading a framework, runtime, library, database or provider, and any major version bump.
- Adding an optional feature (`ask-first.md`).
- Anything touching authentication, passwords, tokens, personal data or deploys.

Small steps skip research: a bug fix, a test, a copy change.

## How

1. Read what the repo already says: the matching ADR in `docs/decisions/`, `docs/process/lessons_learned.md`, and the room for the area.
2. Spawn the `best-practice-researcher` agent with the step, the stack and installed versions. Independent questions go to separate researchers in parallel.
3. For a package, check the registry facts that bit us before: `"type": "module"` (ESM only?), `engines`, peer ranges, and whether `latest` is a release candidate.
4. **Test the claim you are about to write.** If the research says "X cannot work", run X once. Record what was run and the result in the ADR or lesson.
5. Build the plan on the findings and show the sources for anything that changes it. When the research contradicts an ADR, say so and ask: update the ADR (a new one that supersedes the old), or keep the decision.

Prefer primary sources: official docs and release notes, the npm registry, OWASP, NIST, the provider's own docs. For an installed package, its docs and types inside `node_modules` match the installed version.

One question is researched once per task. A report from an earlier task is stale.
