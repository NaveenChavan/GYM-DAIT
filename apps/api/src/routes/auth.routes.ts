import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import {
  ChangePasswordInputSchema,
  LoginInputSchema,
  RegisterInputSchema,
  type UserTier,
} from '@coachos/shared';
import { getDb } from '../db/client';
import { users } from '../db/schema';
import type { Env } from '../env';
import { errorBody, validationMessage } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import {
  buildMePayload,
  generateUniqueCoachCode,
  publicUser,
} from '../services/authHelpers';
import {
  hashPassword,
  signAuthToken,
  verifyPassword,
} from '../services/crypto';

export const authRoutes = new Hono<Env>();

authRoutes.post('/register', async (c) => {
  const parsed = RegisterInputSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success) {
    return c.json(
      errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
      400,
    );
  }

  const input = parsed.data;
  const db = getDb(c.env.DB);

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .get();
  if (existing) {
    return c.json(
      errorBody('EMAIL_TAKEN', 'An account with this email already exists.'),
      409,
    );
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(input.password);
  const isCoach = input.role === 'coach';
  const tier: UserTier = isCoach ? 'coach_free' : 'free';
  const coachCode = isCoach
    ? await generateUniqueCoachCode(db)
    : null;

  try {
    await db.insert(users).values({
      id,
      name: input.name,
      email: input.email,
      passwordHash,
      phoneWhatsapp: input.phoneWhatsapp ?? null,
      role: input.role,
      coachCode,
      tier,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('UNIQUE') && message.includes('email')) {
      return c.json(
        errorBody('EMAIL_TAKEN', 'An account with this email already exists.'),
        409,
      );
    }
    throw error;
  }

  const row = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .get();
  if (!row) {
    return c.json(
      errorBody('INTERNAL_ERROR', 'Account was created but could not be read.'),
      500,
    );
  }

  const user = publicUser(row);
  const token = await signAuthToken(
    { id: user.id, email: user.email, role: user.role, tier: user.tier },
    c.env.JWT_SECRET,
  );

  return c.json({ ok: true, data: { token, user } }, 201);
});

authRoutes.post('/login', async (c) => {
  const parsed = LoginInputSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success) {
    return c.json(
      errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
      400,
    );
  }

  const { email, password } = parsed.data;
  const db = getDb(c.env.DB);
  const row = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .get();

  if (!row || !(await verifyPassword(password, row.passwordHash))) {
    return c.json(
      errorBody('INVALID_CREDENTIALS', 'Invalid email or password.'),
      401,
    );
  }

  const user = publicUser(row);
  const token = await signAuthToken(
    { id: user.id, email: user.email, role: user.role, tier: user.tier },
    c.env.JWT_SECRET,
  );

  return c.json({ ok: true, data: { token, user } });
});

authRoutes.get('/me', requireAuth, async (c) => {
  const claims = c.get('user');
  const db = getDb(c.env.DB);

  const row = await db
    .select()
    .from(users)
    .where(eq(users.id, claims.id))
    .get();
  if (!row) {
    return c.json(
      errorBody('UNAUTHORIZED', 'Account no longer exists.'),
      401,
    );
  }

  const data = await buildMePayload(
    db,
    row,
    c.env.BETA_FREE_UNLOCK === 'true',
  );
  return c.json({ ok: true, data });
});

authRoutes.put('/change-password', requireAuth, async (c) => {
  const parsed = ChangePasswordInputSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success) {
    return c.json(
      errorBody('VALIDATION_ERROR', validationMessage(parsed.error)),
      400,
    );
  }

  const claims = c.get('user');
  const db = getDb(c.env.DB);
  const row = await db
    .select()
    .from(users)
    .where(eq(users.id, claims.id))
    .get();
  if (!row) {
    return c.json(
      errorBody('UNAUTHORIZED', 'Account no longer exists.'),
      401,
    );
  }

  const { currentPassword, newPassword } = parsed.data;
  if (!(await verifyPassword(currentPassword, row.passwordHash))) {
    return c.json(
      errorBody('INVALID_CREDENTIALS', 'Current password is incorrect.'),
      401,
    );
  }

  if (currentPassword === newPassword) {
    return c.json(
      errorBody(
        'VALIDATION_ERROR',
        'New password must be different from the current password.',
      ),
      400,
    );
  }

  const passwordHash = await hashPassword(newPassword);
  await db
    .update(users)
    .set({ passwordHash })
    .where(eq(users.id, claims.id));

  return c.json({ ok: true, data: { changed: true } });
});
