# Security Checklist

A rule without a test is a wish. [Lessons Learned](../process/lessons_learned.md#security) lists the mistake behind each rule and what catches it (a test, CI, or only you).

**Implemented:**

- ✅ Argon2id password hashing and the NIST password policy
- ✅ Short-lived JWT access tokens + rotating, hashed, revocable refresh tokens with reuse detection
- ✅ Authentication by default on every route (`AuthGuard` + `@Public()` opt-out)
- ✅ Rate limiting (global, plus stricter on login, register and refresh)
- ✅ Security headers (Helmet)
- ✅ Input validation (Zod schemas) on every endpoint
- ✅ Ownership/role check on delete; no self-assigned roles on registration
- ✅ SQL injection prevention (Prisma)
- ✅ Password hashes never returned (Prisma `omit`)
- ✅ Environment variable validation (no fallback secrets)
- ✅ CORS configuration (credentials disabled for `*`)
- ✅ One error shape with stable codes; generic messages; internals never sent to clients
- ✅ Login timing equalized for unknown emails
- ✅ Swagger off in production by default
- ✅ Graceful shutdown (database connections are closed)
- ✅ Dependencies audited (`npm audit` reports 0 vulnerabilities)

**Not implemented (decide per project):**

- HTTPS termination, minimal database permissions, monitoring and alerting (infrastructure)
- A shared rate-limit store (Redis) when running several instances
- Email verification and password reset
- Access-token revocation (would need a denylist or very short lifetimes)


## Resources

- [JWT.io](https://jwt.io/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP JWT Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- [Prisma Security](https://www.prisma.io/docs/guides/database/advanced-database-hardening)
