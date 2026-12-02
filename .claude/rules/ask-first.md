# Ask First

Loaded every session. The user decides what enters the project and what leaves the machine. The assistant proposes, the user says yes, and only then does it happen.

## Always ask before

- **Installing or downloading anything**: an npm package (runtime or dev), a CLI, a generator that installs packages (`npm create`, `nest new`), a Docker image, a binary, a git clone, a script from the web. Say what it is, why the task needs it, what it costs to keep, and the lighter option (the standard library, code already in the project).
- **Adding an optional feature** (see the table). Never add one because it seems useful.
- **Storing personal data** beyond what the `User` model holds (`id`, `email`, `name`, `password`, `role`). A new field needs a purpose and a legal basis.
- **Changing a public contract**: the error shape or codes, a route, a response field, token lifetimes. These are breaking changes for clients (`versioning.md`).
- **Acting outside this machine**: pushing, opening or merging a pull request, deploying, sending email, calling a paid API. A yes covers the action it was given for, not the next one.
- **Bumping the version** (`versioning.md`).

Restoring what a committed manifest declares needs no new yes: `npm ci`, `npm install` with no package name, `docker compose up`, `docker build`.

## Optional features

| Feature | Where | State |
| --- | --- | --- |
| Docker Compose for local PostgreSQL | `compose.yaml`, `docs/development/testing.md` | added |
| Dependabot and CODEOWNERS | `.github/` | added |
| Prompt history | `.claude/rules/prompt-history.md` | added |
| ai-memory (machine-wide, by Fabio Akita) | `docs/process/ai_practices.md` | documented, not installed |
| Dockerfile for the API, deploy pipeline | none yet | offer before the first deploy |
| Email (verification, password reset) | none yet | offer when a flow sends mail |
| Breached-password check (an outside call) | `docs/decisions/0006` | offer when hardening sign-up |
| A database beyond PostgreSQL, a cache | none yet | offer when a need appears |

A declined feature is offered again only when a task makes it relevant, and then once.

## How to ask

- Group related questions in one `AskUserQuestion` call (up to four), the recommended option first, each option saying what it adds and what it costs.
- Give the facts the answer needs: the package and its version, who maintains it, what it replaces.

## The backstop

`.claude/hooks/guard-installs.mjs` turns install and download commands into a permission prompt, even when the assistant forgot to ask. It is a safety net, not the question: ask in chat first, so the prompt only confirms what was agreed.
