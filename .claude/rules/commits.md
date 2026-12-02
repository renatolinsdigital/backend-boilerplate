# Commits

Loaded every session. Every commit message, the assistant's and every person's, follows Conventional Commits 1.0.0. The `commit-msg` git hook (`.claude/hooks/commit-message.mjs`) rejects a malformed header. Never pass `--no-verify`.

## The header

`type(scope)!: description`, 72 characters or fewer, aiming for 50.

- **type**: `feat` (something new a caller can use), `fix`, `perf`, `refactor`, `test`, `docs`, `style` (formatting only), `build` (dependencies, build and compiler config), `ci`, `chore`, `revert`.
- **scope**, optional, one word for the area: `auth`, `users`, `prisma`, `deps`, `hooks`, `rules`.
- **`!`** before the colon marks a breaking change; the body or a `BREAKING CHANGE:` footer says what breaks and what to do.
- **description**: imperative, lowercase start, no full stop. It completes "this commit will ...": `add password reset`, not `Added password reset.`

## Body and footers

- A blank line after the header. The body says why, when the diff does not show it, wrapped at 72.
- Footers last, as git trailers: `Refs: ENG-123`, `BREAKING CHANGE: <what to do>`.
- From the command line each paragraph is its own `-m`, or use `git commit -F <file>` for a long message.

## Choosing

- One logical change per commit. A change that needs two types is two commits.
- The type names what the change does for the people who use the code: a test or a doc line written with a fix rides in the `fix:` commit.
- The type hints at the next version (`feat` minor, `fix` patch, `!` major) but a bump still needs a yes (`versioning.md`).
- A squash merge makes the pull request title the commit on `master`, so the title takes the same form.

Committing is local. Pushing is a separate yes (`ask-first.md`).
