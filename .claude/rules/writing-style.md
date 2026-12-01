# Writing Style

Loaded every session. Covers everything a person reads: docs, README, code comments, commit messages, pull request text, error messages the API sends, and replies in chat.

## Direct and didactic

- Give the overall idea, not every detail. A reader should leave knowing what to do.
- Prefer a table, a checklist or a one-line rule over a paragraph.
- Teach from mistakes: what went wrong, the rule, what catches it. Do not claim a rule is enforced unless a test, a hook or CI enforces it; say "you" when only a person does.
- Do not over-explain. If a sentence repeats the heading or the code, delete it.

## No em or en dashes

Never write an em dash (U+2014) or an en dash (U+2013), and never a spaced hyphen standing in for one. Write the punctuation the sentence wants: a colon before an explanation or a list, a comma for a short aside, brackets for a true parenthesis, a full stop and a second sentence for a thought of its own. Ranges take a word: `1 to 16`, not `1-16`.

Hyphens inside words stay (`in-memory`, `server-rendered`).

| Instead of | Write |
| --- | --- |
| `Fast, but unsafe, mostly` with a dash aside | `Fast, but unsafe (mostly)` |
| `It refuses` then a dash and a reason | `It refuses. The reason is X.` |

## The hook

`.claude/hooks/no-dashes.mjs` checks every file written or edited and blocks the turn when one gets through, listing the lines. `npm run check:dashes` checks every tracked file, and the pre-commit hook checks staged files. Fix it in the same turn.

## Diagrams

Mermaid diagrams follow the label rules in `room-docs.md` and are checked by `npm run check:docs`.
