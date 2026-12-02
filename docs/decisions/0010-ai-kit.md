# 0010. The AI kit: rules, rooms, hooks, agents, skills

Date: 2026-12-01
Status: accepted

## Context

Mistakes kept repeating across sessions because what was learned lived in chat history. An assistant has one context window: knowledge loaded "just in case" costs every session, and knowledge that is not loaded is not used.

## Decision

Keep project knowledge in the repository, in layers by how often it is needed (`docs/process/ai_practices.md`):

- **Standing rules** (always loaded): ask first, research first, verification, writing style, security, code style, commits, versioning.
- **A palace of rooms**: a map page plus path-scoped rooms that load only when a file in their area is read, so a session pays only for what the task touches. Each room holds traps learned from real mistakes.
- **Hooks** enforce what a rule can only ask: installs ask, secrets stay unread, no em or en dashes, prompts are saved locally. Each hook has a test. Git hooks check commit messages for people and agents alike.
- **Agents** review (code, security, research) and **skills** run repeatable work (`/add-endpoint`, `/commit`, `/changelog`, `/adr`, `/lesson`).
- **Records**: ADRs for decisions, `docs/process/lessons_learned.md` for mistakes.

## Consequences

- Hooks run only in Claude Code. Other agents read `AGENTS.md` and the rules as plain Markdown, and meet the git hooks and CI.
- Nothing checks a room against the code: renaming a file means grepping `.claude/rules` in the same change.
- Optional pieces were each asked for: Docker Compose, Dependabot with CODEOWNERS, prompt history, ai-memory notes.
