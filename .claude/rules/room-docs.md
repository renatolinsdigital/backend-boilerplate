---
paths:
  - 'docs/**'
  - 'README.md'
  - 'CHANGELOG.md'
  - 'AGENTS.md'
  - '.claude/rules/**'
---

# Room: docs

Depth: `docs/process/ai_practices.md`, `.claude/rules/writing-style.md`.

- Docs claim only what the code does. A security rule links to the test that breaks when it is violated, or says "you" when only a person catches it. A wrong claim ("non-guessable IDs", "Jest cannot load Nest 12" before anyone ran it) is a bug.
- Update the docs in the same change as the code, and add a row to `docs/process/lessons_learned.md` for every new pitfall (`/lesson`).
- No em or en dashes anywhere (`npm run check:dashes`).
- **Mermaid labels must not be cut off.** `npm run check:docs` enforces these rules:
  - Quote every label: `A["text"]`, and every edge label: `-->|"text"|`.
  - At most 24 characters per line and 4 lines per label; break lines with `<br/>`.
  - In sequence diagrams, at most 44 characters per message and 36 per note line.
  - No backticks, no markdown strings, no `<b>` or other HTML except `<br/>`.
  - A diagram has at most 14 nodes. Split it before it needs scrolling.
- **Not checked by the script:** Mermaid wraps a line longer than about 16 characters by itself (nothing is cut, but a short line keeps the shape you drew), and layout cannot be seen. Render the diagram once (mermaid-cli from a temp folder) and read the image.
- A renamed or deleted file or identifier is grepped for in `.claude/rules` and `docs/` in the same change.
- A decision that a newcomer would question gets an ADR in `docs/decisions/` (`/adr`). Never edit an accepted ADR: write a new one that supersedes it.
