# Versioning

Loaded every session. Versions follow `MAJOR.MINOR.PATCH`. The current one lives in `package.json` (and the two root `version` fields of `package-lock.json`), and `APP_VERSION` reads it.

- **Always ask before bumping.** Never change the version on your own, even when a change clearly deserves one. Propose the bump and a one-line reason, then wait for a yes.
- **MAJOR**: breaks something a client relies on: the error shape or a code, a route, a response field, token lifetimes, a required password rule.
- **MINOR**: adds an endpoint, a setting or a feature and keeps existing behavior working.
- **PATCH**: fixes a bug or makes a small correction.
- `CHANGELOG.md` records what an API caller or the owner would notice. A change like that adds its line under `## [Unreleased]` in the same change, grouped as `Added`, `Changed`, `Fixed`, `Removed` or `Security` (the `/changelog` skill writes it). Refactors, docs and tooling with no visible effect stay out.
- A breaking change under `Unreleased` is marked **Breaking**, so the next bump is obviously a major one.
- When a bump is approved: `npm version <x.y.z> --no-git-tag-version`, then move the `Unreleased` entries under a `## [x.y.z] - YYYY-MM-DD` heading.
- Every user-facing feature also gets a line in the features list of `README.md`.
