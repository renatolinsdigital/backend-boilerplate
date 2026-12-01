---
description: Add an entry to CHANGELOG.md under Unreleased for the changes in $ARGUMENTS
argument-hint: '<what changed>'
---

Update `CHANGELOG.md` with an entry for the changes in $ARGUMENTS.

- Add it under `## [Unreleased]`, grouped as `Added`, `Changed`, `Fixed`, `Removed` or `Security`, in the format already in the file.
- Write it for the person who will notice the change (an API caller, the owner), not for a developer: what they see, and what they must do if anything.
- A breaking change starts with **Breaking:** and says what to do.
- Leave out refactors, docs and tooling that nobody outside the repo would notice.
- No em or en dashes.

Never move entries under a version number: that is a version bump, and it needs the user's yes (`.claude/rules/versioning.md`).
