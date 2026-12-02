import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Opts a route (or a whole controller) out of authentication.
 * AuthGuard is global, so every route requires a valid token unless marked @Public().
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
