---
description: Writes an Architecture Decision Record in docs/decisions/ for a decision a newcomer would question. Use after a choice of framework, library, token or security design, or a departure from a doc.
argument-hint: '<decision title>'
---

# Architecture decision record

1. Read `docs/process/decision_records.md` and the existing records. If the decision changes an accepted one, the new record **supersedes** it: write the new file, set the old one's status to `superseded by NNNN` (the only edit allowed to an accepted record), and add a line to `CHANGELOG.md` if clients notice.
2. Number it: the next free `NNNN`, file `docs/decisions/NNNN-short-title.md`.
3. Write it in the template of `docs/process/decision_records.md`, short: **Context** (what forced a choice, the constraints), **Decision** (what was chosen), **Consequences** (what gets easier, what gets harder, what to watch).
4. Evidence beats opinion. If the decision rests on a claim about a tool ("X cannot work with Y"), run it once and write what was run and the result. A claim nobody tested goes under **Not verified**.
5. Date it, set `Status: accepted` (or `proposed` when the user has not decided), and add it to the index table in `docs/process/decision_records.md`.
6. If a room or a lesson changes because of it, update them in the same change (`/lesson`).

No em or en dashes.
