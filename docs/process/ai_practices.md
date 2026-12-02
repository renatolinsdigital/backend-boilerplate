# AI Practices

How this repository teaches an AI assistant (and a new developer) to work in it without repeating old mistakes. The idea in one line: **knowledge lives in the repo, split by how often it is needed, and what a rule can only ask, a hook enforces.**

Works with Claude Code out of the box. Any agent that reads `AGENTS.md` gets the same map; only Claude Code runs the hooks. The decision record is [ADR 0010](../decisions/0010-ai-kit.md).

## The layers

| Layer | Where | Loads | Job |
| --- | --- | --- | --- |
| Entry point | `AGENTS.md` (`CLAUDE.md` imports it) | Every session | The map: stack, commands, non-negotiables |
| Standing rules | `.claude/rules/*.md` | Every session | What applies to every task |
| The palace | `.claude/rules/palace.md` | Every session | Which rooms exist, where a task starts |
| Rooms | `.claude/rules/room-*.md` | When a file in their area is read | Traps and invariants of one area |
| Hooks | `.claude/hooks/*.mjs` | On tool use and prompts | Enforce what rules only ask |
| Agents | `.claude/agents/*.md` | When spawned | Read-only reviewers with their own context |
| Skills | `.claude/skills/*/SKILL.md` | When invoked as `/name` | Repeatable procedures |
| Records | `docs/decisions/`, `docs/process/lessons_learned.md` | When read | Why a choice was made, what went wrong |

## The memory palace

The method of loci ties knowledge to places: you find it by going there. An assistant has the same problem in another shape: everything it must know competes for one context window, and a rule loaded "just in case" costs every session. So knowledge is split by place. What applies everywhere loads always; what applies to one area loads only when that area is opened.

```mermaid
flowchart TD
  S["Session starts"] --> R["Standing rules load<br/>(always)"]
  R --> P["palace.md<br/>(the map)"]
  P --> T["Task begins:<br/>Rooms: api, data"]
  T --> RD["Read a file with<br/>the Read tool"]
  RD --> M{"Path matches a<br/>room's paths?"}
  M -->|"yes"| L["Room loads<br/>(traps for that area)"]
  M -->|"no"| N["Nothing extra loads"]
  L --> SAY["Say Entering room: x<br/>if it was not named"]
```

Three habits make it work:

- **Say the rooms.** At the start of a task one line: `Rooms: api, data` (or `Rooms: none`). When a read opens one that was not named: `Entering room: tests`. The final reply names the rooms actually entered. It costs a line and shows when a room was skipped or opened by surprise.
- **Read with the Read tool.** A room loads on a read of a matching file. `cat` and `grep` through a shell show the file and open nothing, so the traps stay unseen.
- **Keep `paths` narrow.** A room that matches everything is a standing rule in disguise and costs every session.

### Rooms in this repository

| Room | Loads for | Holds |
| --- | --- | --- |
| `room-api` | `src/users`, `src/auth`, `src/health` | Roles, ownership, tokens, enumeration, probes |
| `room-data` | `prisma/`, `src/prisma`, `src/generated` | Omit default, migrations, config location, generated client |
| `room-platform` | `main.ts`, `app.module.ts`, `src/config`, logger | Env schema, guard order, proxy, CORS, Swagger, CommonJS and ESM |
| `room-common` | `src/common` | The error contract, global guard, pipes, rate limit |
| `room-tests` | `*.spec.ts`, `src/test`, Vitest config | Launcher, HTTP tests, integration database |
| `room-tooling` | `package.json`, tsconfig, CI, hooks, scripts | Build layout, upgrades, Windows, the kit |
| `room-docs` | `docs/`, `README.md`, rules | Claims, Mermaid labels, lessons |

### Writing a good room line

A line names the trap, why it bites, and what to do. It comes from a fix: each time one teaches something, its line lands in the same change (`/lesson`).

| Weak | Strong |
| --- | --- |
| "Use the Zod pipe." | "Unknown keys are stripped by the schema: that is the mass-assignment protection, so adding `role` to the registration schema lets anyone register as ADMIN." |
| "Tests use Vitest." | "Run tests with `npm test`: from a lowercase `d:\` shell Vitest loads twice and every spec fails with a `config` error." |
| "Be careful with refresh tokens." | "Two tabs refreshing at once look like a replay and end every session: clients refresh from one place." |

A line that turns out wrong is deleted, not left. Nothing checks rooms against the code, so renaming a file means grepping `.claude/rules` in the same change.

## What is enforced and what is only asked

Rules persuade; hooks and checks enforce. The assistant gets a safety net even when it forgets a rule.

```mermaid
flowchart TD
  W["Write code"] --> H["Claude Code hooks<br/>while you work"]
  H --> PC["Git pre-commit<br/>lint, types, tests"]
  PC --> CM["Git commit-msg<br/>Conventional Commits"]
  CM --> CI["CI on pull request<br/>with PostgreSQL tests"]
  CI --> OK["Merge"]
  H -.->|"asks or denies"| X["Install, secret read,<br/>or dash"]
  CI -.->|"fails"| Y["Fix it,<br/>never skip it"]
```

| Check | When | Catches |
| --- | --- | --- |
| `guard-installs` hook | Before a shell command | An install or download nobody agreed to (asks) |
| `protect-secrets` hook | Before a read, edit or command | Reading `.env` or a private key (denies) |
| `no-dashes` hook | After a file is written | Em and en dashes in text people read |
| `prompt-history` hook | When you send a prompt | Nothing: it records prompts locally (see below) |
| Git `pre-commit` | `git commit` | Lint, types, tests, dashes on what is staged |
| Git `commit-msg` | `git commit` | A message that is not Conventional Commits |
| `npm run verify` | Before you push | Everything above, plus the tool tests, docs check and build |
| CI | Every pull request | The same, plus integration tests on PostgreSQL |

**Asked in chat, never enforced by a tool:** which packages and features to add, personal data beyond the `User` model, pushes, pull requests, deploys, version bumps, public contract changes. [`ask-first`](../../.claude/rules/ask-first.md) lists them.

## Where knowledge belongs

```mermaid
flowchart TD
  Q["Something worth<br/>remembering"] --> A{"Applies to<br/>every task?"}
  A -->|"yes"| R["Standing rule<br/>.claude/rules"]
  A -->|"no, one area"| RM["A room line<br/>room-*.md"]
  Q --> W{"Why a choice<br/>was made?"}
  W -->|"yes"| ADR["An ADR<br/>docs/decisions"]
  Q --> L{"A mistake to<br/>never repeat?"}
  L -->|"yes"| LL["A lessons row<br/>plus a test or hook"]
  Q --> H{"Past sessions?"}
  H -->|"yes"| MEM["Prompt history or<br/>ai-memory (local)"]
```

The first three are **curated and reviewed like code**: they live in the repo and change in commits. The last is a **record**: it lives on one machine and changes automatically. When a record surfaces something that should bind the project, promote it into a room line or an ADR.

## A task, step by step

```mermaid
flowchart TD
  T["Task arrives"] --> RS["Say the rooms<br/>Rooms: ..."]
  RS --> RC{"Important step?"}
  RC -->|"yes"| RES["Researcher agent,<br/>and test the claim"]
  RC -->|"no"| IM["Implement,<br/>test first"]
  RES --> ASK{"Adds something<br/>new?"}
  ASK -->|"yes"| Y["Ask the user<br/>first"]
  ASK -->|"no"| IM
  Y --> IM
  IM --> V["npm run verify"]
  V --> REV["Reviewer agents<br/>when risky"]
  REV --> L["Lesson, ADR,<br/>CHANGELOG"]
  L --> C["Commit<br/>(Conventional)"]
```

## Agents and skills

| Agent | Use it | Looks for |
| --- | --- | --- |
| `best-practice-researcher` | Before an important step | What is current, and where the repo is out of date |
| `code-reviewer` | After writing code | Layers, boundaries, access control, errors, data, tests, docs |
| `security-reviewer` | Before a release, after auth or token changes | OWASP 2025 and every row of the Security lessons |

| Skill | Does |
| --- | --- |
| `/add-endpoint` | Adds a route the repository's way: validate, default-deny, generic errors, HTTP tests, docs |
| `/commit` | Commits in Conventional Commits form after the checks |
| `/changelog` | Writes the `CHANGELOG.md` line for what a caller would notice |
| `/adr` | Writes a decision record |
| `/lesson` | Turns a mistake into a lessons row and a room line |

Agents are read-only and run on a smaller model to keep the cost down. They report; the main assistant acts.

## Prompt history (optional, chosen)

A hook saves every prompt, with its date, to `.claude/prompt-history.jsonl` and rebuilds `prompt_history.docx` from it. Both files are git-ignored and never leave the machine, and they can hold personal data or a pasted secret. Read it with `node .claude/hooks/prompt-history.mjs --dump --last 10`. Turn it off by removing the `UserPromptSubmit` entry from `.claude/settings.json`. The `.docx` is written by a small dependency-free ZIP writer: its structure and checksums were verified with Python's ZIP reader, but not opened in Word.

## ai-memory (optional, not installed)

[ai-memory](https://github.com/akitaonrails/ai-memory) by Fabio Akita is an open source (MIT) long-term memory for coding agents, written in Rust ([the author's announcement](https://akitaonrails.com/en/2026/05/23/i-built-memory-system-for-coding-agents-ai-memory/)). It captures session activity through agent hooks, turns it into a git-versioned markdown wiki, and briefs the next session; it also exposes the wiki over MCP and can hand a session from one agent to another.

It is a different layer from the palace:

| | The palace (`.claude/rules`) | ai-memory |
| --- | --- | --- |
| Holds | Curated, reviewed rules and traps | What happened in sessions |
| Lives | In this repository, shared with every clone | On one machine |
| Changes | In commits | Automatically |

Not installed here: it is machine-wide, beta by the author's account, and captures what is typed in sessions. If you adopt it, ask before installing (`guard-installs` will), read the install script before running it, keep the server on loopback, and check that the snippet it writes into `CLAUDE.md` does not contradict `AGENTS.md`. A project with a similar name (`alphaonedev/ai-memory-mcp`) is unrelated: check the owner before installing. We did not install or test it.

## Changing the kit

- **A new rule or room line:** write the trap, not the topic. A rule that can be a hook should be one.
- **A new room:** add the file with narrow `paths`, then a row in `palace.md` and in the table above.
- **A new hook:** the script and a `*.test.mjs` beside it, the wiring in `.claude/settings.json`, a row in the table above, and a line in `CHANGELOG.md`. Hooks are dependency-free Node so they run on Windows, macOS and Linux.
- **After editing `settings.json`:** hooks apply from the next session.
- **Never** bypass a hook or a git hook (`--no-verify`): fix the cause.
