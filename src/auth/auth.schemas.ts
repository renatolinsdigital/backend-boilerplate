import { z } from 'zod';
import { emailSchema } from '../users/users.schemas';

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, { message: 'Password is required' })
    .max(128)
    .meta({ example: 'Password123' }),
});

/** Body of POST /auth/refresh and POST /auth/logout. */
export const refreshTokenSchema = z.object({
  refresh_token: z
    .string()
    .min(1, { message: 'Refresh token is required' })
    .max(512)
    .meta({ example: 'q3Yw0m8C2F1l...' }),
});

export type LoginDto = z.infer<typeof loginSchema>;
export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;
