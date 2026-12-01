/**
 * Zod validation schemas for the users and auth endpoints.
 * Use them with `ZodValidationPipe` (see src/common/pipes).
 */

import { z } from 'zod';

// bcrypt only uses the first 72 bytes of a password and silently ignores the rest
const BCRYPT_MAX_PASSWORD_BYTES = 72;
// Largest value of a PostgreSQL `integer` column (the type of User.id)
const MAX_INT4 = 2_147_483_647;

/**
 * Email: trimmed and lower-cased first, then validated.
 */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: 'Invalid email format' }))
  // `.meta()` feeds the generated Swagger docs (see ZodApiBody)
  .meta({ format: 'email', example: 'user@example.com' });

/**
 * Password complexity (medium level):
 * - 8 characters minimum, 72 bytes maximum
 * - at least one uppercase letter, one lowercase letter and one number
 */
export const passwordSchema = z
  .string()
  .min(8, { message: 'Password must be at least 8 characters long' })
  .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter' })
  .regex(/[a-z]/, { message: 'Password must contain at least one lowercase letter' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number' })
  .refine((value) => Buffer.byteLength(value, 'utf8') <= BCRYPT_MAX_PASSWORD_BYTES, {
    message: `Password must be at most ${BCRYPT_MAX_PASSWORD_BYTES} bytes long`,
  })
  .meta({
    example: 'Password123',
    description: 'Min 8 chars, must include uppercase, lowercase, and number',
  });

/**
 * Numeric ID (positive integer that fits the database column).
 */
export const idSchema = z.coerce
  .number({ message: 'Invalid user ID format' })
  .int({ message: 'ID must be an integer' })
  .positive({ message: 'ID must be a positive number' })
  .max(MAX_INT4, { message: 'ID is out of range' });

export const pageSchema = z.coerce
  .number({ message: 'Page must be a positive integer' })
  .int({ message: 'Page must be a positive integer' })
  .positive({ message: 'Page must be a positive integer' });

export const limitSchema = z.coerce
  .number({ message: 'Limit must be an integer between 1 and 1000' })
  .int({ message: 'Limit must be an integer between 1 and 1000' })
  .min(1, { message: 'Limit must be an integer between 1 and 1000' })
  .max(1000, { message: 'Limit must be an integer between 1 and 1000' });

/**
 * Pagination query: `page` defaults to 1 and `limit` to 10.
 */
export const paginationSchema = z.object({
  page: pageSchema.default(1),
  limit: limitSchema.default(10),
});

/**
 * Public registration.
 * `role` is intentionally NOT accepted: new users always get the database default (GUEST).
 * Unknown keys are stripped, so a client-sent `role` is ignored.
 */
export const userRegistrationSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(1).max(100).meta({ example: 'John Doe' }).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, { message: 'Password is required' })
    .max(128)
    .meta({ example: 'Password123' }),
});

export type UserRegistrationDto = z.infer<typeof userRegistrationSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type PaginationQuery = z.infer<typeof paginationSchema>;
