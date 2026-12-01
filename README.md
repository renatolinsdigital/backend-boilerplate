# BackEnd Boilerplate

A **Node.js + NestJS** back-end application with **Prisma** as ORM for **PostgreSQL**. Includes user management and JWT authentication with rotating refresh tokens, rate limiting and security headers.

![Print](print/swagger_print.png)

## Main Stack

- **TypeScript** - Type-safe JavaScript
- **Node.js** - Runtime environment
- **NestJS** - Progressive framework with dependency injection
- **PostgreSQL** - Relational database
- **Prisma** - Type-safe ORM with migrations

## Tools & Libraries

- **JWT** - Token-based authentication
- **bcryptjs** - Password hashing
- **Zod** - Schema validation for data and environment variables
- **Helmet** + **@nestjs/throttler** - Security headers and rate limiting
- **Winston** - Structured logging
- **Swagger/OpenAPI** - Interactive API documentation
- **Jest** + **supertest** - Unit and HTTP-level testing
- **ESLint** - Code linting
- **Prettier** - Code formatting
- **Husky** - Git hooks for pre-commit checks

## Running the project

To have this project up and running on your machine, check the **[Setup Guide](doc/setup.md)**, then access the API at `http://localhost:3000`

## Technical Implementations

- ✅ Modular and scalable architecture
- ✅ JWT access tokens + rotating refresh tokens (hashed, revocable, with reuse detection)
- ✅ Every route protected by default (`@Public()` to opt out)
- ✅ Rate limiting (global and stricter on login/register/refresh) and Helmet security headers
- ✅ CORS configuration for cross-origin access control
- ✅ User management (register, retrieve, delete with admin-or-self authorization)
- ✅ Paginated user listing
- ✅ Password security (bcrypt + complexity validation)
- ✅ Data and Environment variables validation with Zod
- ✅ Global exception filter (generic messages, internals never leaked)
- ✅ Health check endpoint with database connectivity
- ✅ Unit and HTTP-level testing with Jest and supertest
- ✅ Production-ready logging with Winston (daily rotation, multiple levels)
- ✅ Interactive API documentation with Swagger/OpenAPI
- ✅ Code quality with strict TypeScript, ESLint + Prettier, Git hooks and CI

## Development

### Available Scripts

```bash
# Development
npm run dev          # Start development server (Nest CLI watch mode)
npm run free         # Kill any process using port 3000
npm run clean        # Remove everything in .gitignore (node_modules, dist, logs, ...); never deletes .env files

# Building
npm run build        # Compile TypeScript to dist/
npm start            # Run the production build

# Code Quality
npm run lint         # Check code for linting errors
npm run lint:fix     # Auto-fix linting errors
npm run format       # Format code with Prettier
npm run format:check # Check code formatting
npm run typecheck    # Type-check without building

# Testing
npm test             # Run all unit tests
npm run test:watch   # Run tests in watch mode
npm run test:cov     # Run tests with coverage report

# Database
npm run prisma:generate # Regenerate the Prisma Client (src/generated, also runs on npm install)
npm run prisma:migrate  # Apply migrations in development (npm run prisma:migrate -- --name <name> for a new one)
npm run prisma:deploy   # Apply migrations in production
```

## Documentation

- **[Setup & Getting Started](doc/setup.md)** - Installation and configuration
- **[API Documentation](http://localhost:3000/swagger)** - Interactive Swagger UI (run `npm run dev` first)
- **[Testing](doc/testing.md)** - Unit testing guide
- **[Logging](doc/logging.md)** - Winston logging with daily rotation
- **[Security](doc/security.md)** - Authentication, password hashing, CORS
- **[Validation](doc/zod_validation.md)** - Zod schema validation
- **[Code Quality](doc/code_quality.md)** - Linting, formatting, git hooks, CI
- **[Lessons Learned](doc/lessons_learned.md)** - Mistakes already made and the rule that prevents each one (read before contributing)
- **[Modules](doc/modules.md)** - Application module structure
- **[Extending](doc/extending.md)** - Adding new features
