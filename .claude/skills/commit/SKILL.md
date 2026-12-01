---
description: Stage and commit the current changes in well-scoped commits with Conventional Commits messages
disable-model-invocation: true
allowed-tools: Bash(git add *) Bash(git commit *) Bash(git status *) Bash(git diff *) Bash(git log *)
---

# Commit

1. Run `git status` and `git diff` to see what changed.
2. Group related changes into one or more commits. Do not bundle unrelated work.
3. Write each message as `.claude/rules/commits.md` says: `type(scope): description`, imperative and lowercase, no full stop, 72 characters or fewer. A body only for a reason the diff does not show. A breaking change takes `!` and a `BREAKING CHANGE:` footer. No em or en dashes. For a long message write it to a file and use `git commit -F <file>`.
4. Stage only the files that belong to this commit, then commit.

The pre-commit hook runs lint-staged, the type check, the tests and the dash check, and the commit-msg hook checks the message. When either fails, fix the cause and commit again. Never pass `--no-verify`.

Before committing, say so if:

- the commit fixes a bug and adds no test that reproduces it (`.claude/rules/verification.md`);
- a change an API caller would notice has no line under `Unreleased` in `CHANGELOG.md`;
- a doc claims something the change made untrue.

Never commit files that look like secrets (`.env`, `*.pem`, `*.key`, `*credentials*.json`): warn instead of staging them. Committing is local. Pushing is a separate yes (`.claude/rules/ask-first.md`).
