---
description: Records a lesson learned from a mistake or surprise so it cannot happen again. Adds a row to docs/process/lessons_learned.md and a line to the right room. Use after fixing a bug, hitting a trap, or being corrected.
argument-hint: '<what went wrong>'
---

# Record a lesson

A lesson is a mistake turned into a rule, in the place where it will be read at the right moment.

1. **Name the mistake in one line**, factually, and the rule that prevents it. If you cannot state the rule, you have not learned the lesson yet.
2. **Find what catches it**: a test, a hook, CI, or only a person. If a test or hook can catch it, add that first (a regression test fails first, then passes: `.claude/rules/verification.md`). Be honest in the last column: write `you` when nothing automated does.
3. **Add the row** to the right table of `docs/process/lessons_learned.md` (Security, API behavior, Build and tooling, Dependencies, Testing): `| what went wrong | rule | caught by |`. Keep each cell to one short line. Check the "caught by" claim: the test named there must exist.
4. **Add one line to the room** whose `paths` cover the code involved (`.claude/rules/room-*.md`), naming the trap, why it bites, and what to do. If no room covers it, widen a room's `paths` instead of creating a new one.
5. If the lesson changes a decision, write or supersede an ADR (`/adr`).
6. Delete a room line or row that the lesson shows to be wrong. Do not leave both.

Keep it short and direct. No em or en dashes.
