import { createMiddleware } from 'hono/factory';
import type { Env } from '../env';
import { verifyAuthToken } from '../services/crypto';

/**
 * Bearer-token gate for every protected `/api` route.
 * Invalid, missing or expired tokens always return the standard 401 envelope.
 */
export const requireAuth = createMiddleware<Env>(async (c, next) => {
  const header = c.req.header('Authorization');
  const token =
    header && header.toLowerCase().startsWith('bearer ')
      ? header.slice(7).trim()
      : null;

  if (!token) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing bearer token.',
        },
      },
      401,
    );
  }

  const user = await verifyAuthToken(token, c.env.JWT_SECRET);
  if (!user) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired token.',
        },
      },
      401,
    );
  }

  c.set('user', user);
  await next();
});
