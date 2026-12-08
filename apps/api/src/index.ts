import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Env } from './env';
import { authRoutes } from './routes/auth.routes';
import { coachRoutes } from './routes/coach.routes';
import { logsRoutes } from './routes/logs.routes';
import { planRoutes } from './routes/plan.routes';
import { profileRoutes } from './routes/profile.routes';
import { syncRoutes } from './routes/sync.routes';

const app = new Hono<Env>();

app.use(
  '*',
  cors({
    origin: (origin, c) => {
      const allowedOrigin = c.env.CORS_ORIGIN;
      if (!origin) return allowedOrigin;
      return origin === allowedOrigin ? origin : allowedOrigin;
    },
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.get('/', (c) => {
  return c.json({ ok: true, message: 'CoachOS API', version: '0.0.0' });
});

app.get('/health', (c) => {
  return c.json({ ok: true, status: 'healthy' });
});

app.route('/api/auth', authRoutes);
app.route('/api/profile', profileRoutes);
app.route('/api/plans', planRoutes);
app.route('/api/sync', syncRoutes);
app.route('/api/logs', logsRoutes);
app.route('/api/coach', coachRoutes);

app.notFound((c) => {
  return c.json(
    {
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: `Route ${c.req.method} ${c.req.path} not found.`,
      },
    },
    404,
  );
});

app.onError((error, c) => {
  console.error('Unhandled API error:', error);
  const isProduction = c.env.APP_ENV === 'production';
  return c.json(
    {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: !isProduction
          ? error instanceof Error
            ? error.message
            : String(error)
          : 'Something went wrong. Please try again.',
      },
    },
    500,
  );
});

export default app;
