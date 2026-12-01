# Setup & Getting Started

## Prerequisites

- Node.js `^20.19`, `^22.12` or `>=24` (the range Prisma 7 supports; enforced by `engines` in `package.json`)
- npm ≥ 10
- PostgreSQL

## Installation

```bash
# 1. Install dependencies
npm install

# 2. Create database
psql -U postgres
CREATE DATABASE boilerplate_db;
\q

# 3. Configure environment
cp .env.example .env
# Edit .env: set your database credentials and a JWT_SECRET (32+ characters, see below)

# 4. Generate the Prisma client and apply migrations
npm run prisma:generate
npm run prisma:migrate

# 5. Start server
npm run dev
```

## Environment Variables

Create a `.env` file (start from `.env.example`). Values are validated on startup; the app refuses to start if one is invalid.

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/boilerplate_db?schema=public"
JWT_SECRET="min-32-chars-strong-random-string"
JWT_EXPIRES_IN="7d"
NODE_ENV="development"
PORT=3000
LOG_LEVEL="debug"
CORS_ORIGINS="http://localhost:3000,http://localhost:3001"
```

| Variable         | Required | Default                | Notes                                                  |
| ---------------- | -------- | ---------------------- | ------------------------------------------------------ |
| `DATABASE_URL`   | yes      | -                      | PostgreSQL connection string                           |
| `JWT_SECRET`     | yes      | -                      | At least 32 characters                                 |
| `JWT_EXPIRES_IN` | no       | `7d`                   | Token lifetime (e.g. `15m`, `7d`)                      |
| `NODE_ENV`       | no       | `development`          | `development`, `production` or `test`                  |
| `PORT`           | no       | `3000`                 |                                                        |
| `LOG_LEVEL`      | no       | `debug` / `info` (prod) | `error`, `warn`, `info`, `http`, `verbose`, `debug`, `silly` |
| `CORS_ORIGINS`   | no       | local dev origins      | Comma-separated list, or `*`                           |

**Generate a JWT secret:**

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Important:**

- The `JWT_SECRET` placeholder in `.env.example` is intentionally too short; the app won't start until you replace it
- Change `password` in `DATABASE_URL` to your PostgreSQL password
- Update `CORS_ORIGINS` with your frontend URLs

## PostgreSQL Setup

**Windows:** Download from [postgresql.org](https://www.postgresql.org/download/windows/)  
**macOS:** `brew install postgresql@18 && brew services start postgresql@18`  
**Linux:** `sudo apt-get install postgresql postgresql-contrib`

Default port: 5432

## Available Scripts

```bash
npm run dev              # Development server (hot reload)
npm run build            # Production build to dist/
npm start                # Run the production build
npm test                 # Run tests
npm run lint             # Check code quality
npm run typecheck        # Type-check without building
npm run prisma:generate  # Generate Prisma client
npm run prisma:migrate   # Apply migrations in development (creates one if the schema changed)
npm run prisma:deploy    # Apply migrations in production
npm run clean            # Remove build artifacts (never deletes your .env files)
npm run free             # Kill the process listening on the app port
```

**Creating a migration after changing `schema.prisma`:**

```bash
npm run prisma:migrate -- --name add_something
```

## Using Swagger

Access `http://localhost:3000/swagger` for interactive API testing:

1. **Register a user** via `POST /users/register` (new users always get the `GUEST` role)
2. **Login** via `POST /auth/login` - copy the `access_token` from response
3. **Click the lock icon** 🔒 (Authorize button) at the top right
4. **Paste the token** and click "Authorize"
5. **Make authenticated requests** - all protected endpoints will now include your token

To try admin-only behavior, promote a user in the database (see [Security](security.md#authorization)) and log in again.

All API endpoints can be tested directly in Swagger without external tools.

## Troubleshooting

**The app exits with "Environment validation failed":**

- The message names the invalid variable; fix it in `.env` (a short `JWT_SECRET` is the most common cause)

**Database connection failed:**

- Verify PostgreSQL is running
- Check credentials, host and port in `DATABASE_URL`
- Ensure database exists
- `GET /` reports `database: "error"` (HTTP 503) while the database is unreachable

**Port already in use:**

```bash
npm run free
```

**Prisma errors:**

```bash
npm run prisma:generate
npm run prisma:migrate
```
