# Code Quality

Standards and tooling for maintaining code quality.

## Tools

- **TypeScript 6** in `strict` mode, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` ([ADR 0012](../decisions/0012-typescript-strictness.md)). TS 6 no longer loads `@types/*` automatically, so `tsconfig.json` lists `types` explicitly
- **Nest CLI**: `npm run dev` runs `nest start --watch`, which type-checks on every change
- **ESLint** (with type-aware rules such as `no-floating-promises` and `no-unsafe-*`): linting. `any` and `!` are errors (specs may use `any`)
- **Prettier**: code formatting (LF line endings, enforced by `.gitattributes`)
- **Husky** + **lint-staged**: pre-commit checks on staged files, and a `commit-msg` hook for Conventional Commits
- **GitHub Actions**: the same checks on every push and pull request

## Commands

```bash
npm run lint          # Check for issues
npm run lint:fix      # Auto-fix issues
npm run format        # Format code
npm run format:check  # Check formatting
npm run typecheck     # Type-check without emitting files
npm run verify        # Everything: lint, format, types, tests, tool tests, docs, dashes, build
npm test              # Run tests
npm run build         # Production build
```

## Best Practices

**TypeScript:**

- Avoid `any` and `!`: use specific types, or narrow `unknown`
- Give every `as` cast a comment saying why it holds
- Use interfaces for objects
- Leverage type inference (e.g. `z.infer` for validated input)
- `catch (error)` is `unknown`: narrow it before using it

**Code Style:**

- Use `const` over `let`, never `var`
- Prefer async/await over callbacks
- Use template literals for strings
- Destructure objects and arrays
- Use optional chaining: `user?.profile?.name`
- Early returns over deep nesting

**Error Handling:**

- Don't wrap handlers in `try/catch` just to map errors: validate with `ZodValidationPipe` and let the global `AllExceptionsFilter` handle the rest
- Catch only what you can handle (e.g. Prisma `P2002` → a domain exception) and rethrow everything else
- Use appropriate HTTP exceptions
- Never silent catches: log, or comment why ignoring is safe

**Configuration:**

- Add new environment variables to `src/config/env.validation.ts` and read them with `ConfigService`, not `process.env`

**Naming:**

- camelCase: variables, functions
- PascalCase: classes, interfaces, types
- UPPER_SNAKE_CASE: constants
- Booleans: prefix with `is` or `has`
- Functions: use verbs (createUser, findByPage)

## Git Hooks

**Pre-commit** (via Husky):

- Runs ESLint and Prettier on staged files (`lint-staged`)
- Runs the type-check for the whole project
- Prevents commits with lint or type errors

## Before You Push

```bash
npm run lint && npm run format:check && npm run typecheck && npm test && npm run build
```

Changed dependencies or config? Prove it from a clean install ([the full check](../process/lessons_learned.md#the-full-check)). The pull request template has the rest of the checklist.

## CI

`.github/workflows/ci.yml` runs on every push to `master` and on pull requests: lint, format check, type-check, tests, build, and a check that `dist/main.js` exists (that is what `npm start` runs).

## Configuration

- TypeScript: `tsconfig.json` (`tsconfig.build.json` for the production build)
- Nest CLI: `nest-cli.json`
- ESLint: `eslint.config.js`
- Prettier: `.prettierrc`
- Husky: `.husky/pre-commit`
- lint-staged: `package.json`

## Resources

- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [ESLint Rules](https://eslint.org/docs/rules/)
- [Prettier Docs](https://prettier.io/docs/en/)
