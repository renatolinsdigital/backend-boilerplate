---
paths:
  - 'prisma/**'
  - 'prisma.config.ts'
  - 'src/prisma/**'
  - 'src/generated/**'
---

# Room: data

Depth: `docs/architecture/overview.md` (data model), ADR 0003.

- `prisma.config.ts` must live in the project root. Prisma does not look for it inside `prisma/`, and without it `migrate` has no database URL.
- `src/generated/` is generated code: never edit it, never commit it. `npm install` regenerates it (`postinstall`), and `npm run prisma:generate` does it by hand. Import the client only through `src/prisma/client.ts`.
- `PrismaService` omits `User.password` from every query. The only query that asks for it is `validateUser`, with `omit: { password: false }`. The omit is a runtime default, so do not rely on the static types to say whether `password` is present: check the query.
- A schema change is a new migration (`npm run prisma:migrate -- --name what_changed`). Never edit an applied migration. Check the change against a real PostgreSQL (`*.integration.spec.ts`); mocks say nothing about SQL.
- `skip` and `take` always come with `orderBy`, or rows repeat and vanish between pages.
- `User.id` is an Int4. A schema that lets a larger number through turns a client mistake into a 500: bound ids to 2147483647 in Zod.
- Prisma errors are translated in the service, never in a controller: `P2002` (unique) becomes `REGISTRATION_FAILED`, `P2025` (missing) becomes `NOT_FOUND`.
- The driver adapter owns the connection pool. Do not create a separate `pg` Pool, and keep `app.enableShutdownHooks()` so `onModuleDestroy` can disconnect.
- `RefreshToken` rows are kept after revocation on purpose: they are how a replayed token is recognised. They disappear with their user (`ON DELETE CASCADE`) or when the same user's next login prunes expired ones.
