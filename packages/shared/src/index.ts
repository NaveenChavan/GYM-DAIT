/**
 * `@coachos/shared` — deterministic domain contracts and engines shared by
 * the Cloudflare Worker API and the React PWA.
 *
 * Every Zod schema below is the single source of truth for both runtime
 * validation and inferred TypeScript types.
 */
export * from './schemas';
export * from './data/exercises.seed';
export * from './data/indianFoods.seed';
export * from './engine/safetyGate';
export * from './engine/planSafety';
export * from './engine/macroEngine';
export * from './engine/splitEngine';
export * from './engine/progression';
export * from './engine/dietNudge';
export * from './engine/dietFallback';
