/**
 * Zod validation schemas for the users and auth endpoints.
 * Use them with `ZodValidationPipe` (see src/common/pipes).
 */

import { z } from 'zod';
import { isWeakPassword } from './weak-passwords';

// NIST SP 800-63B-4: length matters, composition rules do not. 15 is the minimum when the
// password is the only factor; accept long passphrases.
const MIN_PASSWORD_LENGTH = 15;
const MAX_PASSWORD_LENGTH = 256;
// An email's local part shorter than this would block too many passwords by accident
const MIN_EMAIL_PART_LENGTH = 4;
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
 * Password policy (NIST SP 800-63B-4): 15 to 256 characters, no composition rules (no forced
 * upper case, digit or symbol), and not on the weak list. Hashing has no length limit of its own.
 */
export const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, { message: 'Password must be at least 15 characters long' })
  .max(MAX_PASSWORD_LENGTH, { message: 'Password must be at most 256 characters long' })
  .refine((value) => !isWeakPassword(value), { message: 'Password is too common or predictable' })
  .meta({
    example: 'correct horse battery staple',
    description: '15 to 256 characters. Length matters, not symbols: a passphrase works well.',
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
export const userRegistrationSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    name: z.string().trim().min(1).max(100).meta({ example: 'John Doe' }).optional(),
  })
  .superRefine((data, context) => {
    const localPart = data.email.split('@')[0] ?? '';

    if (
      localPart.length >= MIN_EMAIL_PART_LENGTH &&
      data.password.toLowerCase().includes(localPart)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Password must not contain your email name',
      });
    }
  });

export type UserRegistrationDto = z.infer<typeof userRegistrationSchema>;
export type PaginationQuery = z.infer<typeof paginationSchema>;
