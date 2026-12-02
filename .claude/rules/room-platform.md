---
paths:
  - 'src/main.ts'
  - 'src/app.module.ts'
  - 'src/config/**'
  - 'src/common/logger/**'
  - 'src/common/cors.ts'
  - 'src/common/security.ts'
  - 'src/common/app-info.ts'
---

# Room: platform

Depth: `docs/getting-started/setup.md` (environment table), `docs/security/`, ADR 0005.

- Every environment variable goes through `src/config/env.validation.ts` and is read with `ConfigService`. A `process.env.X` anywhere else is unvalidated and invisible to `.env.example`.
- A placeholder in `.env.example` must fail validation. `JWT_SECRET="change-me"` is shorter than 32 on purpose; the old placeholder was long enough to pass, and so was a publicly known secret.
- Guards run in the order of `APP_GUARD` providers in `AppModule`: rate limiting first, authentication second. Swapping them stops counting unauthenticated floods.
- `TRUST_PROXY` is the real number of reverse proxies, never more. Too low and every client shares the proxy's IP (and one rate limit); too high and clients can spoof their IP.
- CORS `*` turns credentials off. Reflecting any origin together with credentials would let any website make authenticated requests.
- Swagger is on outside production and off in production unless `SWAGGER_ENABLED=true`. Helmet skips only the CSP for `/swagger`.
- The logger is built from validated config inside a factory. Importing its file must not open log files or read `process.env`.
- The app is CommonJS (`tsc`, `module: commonjs`) and loads the ESM-only Nest 12 packages through `require(esm)`, which needs Node 24. Adding `"type": "module"` changes how every file is emitted and needs `.js` import extensions: do it as a migration, not as a fix.
- `app.enableShutdownHooks()` is what makes `onModuleDestroy` (Prisma disconnect) run on SIGTERM.
