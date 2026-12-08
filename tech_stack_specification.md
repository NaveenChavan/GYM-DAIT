# 02 — Tech Stack & Tooling Specification

> **Document Purpose:** Exact, pinned technology stack optimized for **zero fixed Cloudflare cost**, **offline gym reliability**, and **maximum 1-shot accuracy for mid-tier AI coding agents (DeepSeek V4 Flash / Nemotron 3 Ultra)**. AI coding agents MUST NOT introduce unlisted frameworks, ORMs, chart libraries, or third-party auth SDKs.

---

## 1. Full-Stack Overview (100% Cloudflare Edge + Zero Fixed Monthly Cost)

| Layer | Technology | Pinned Version | Role |
| :--- | :--- | :--- | :--- |
| **Monorepo Layout** | npm Workspaces | Node 20+ LTS | Houses `apps/web`, `apps/api`, and `packages/shared`. |
| **Frontend Framework** | React + TypeScript + Vite | `react@^18.3.1`, TS `5.x`, Vite `6.x` | Fast SPA compiled to static assets hosted on **Cloudflare Pages**. |
| **Styling & UI** | Tailwind CSS v3.4 + Lucide Icons | `tailwindcss@^3.4.15`, `lucide-react@^0.460` | Mobile-first dark UI with standard `tailwind.config.js` (zero v4 AI-hallucination breakage). |
| **Charts** | Zero-Dependency Custom SVG (`<SimpleLineChart />`) | Pure React + SVG | ~60-line responsive chart for Bodyweight & E1RM trends. Zero peer-dependency conflicts, 0 KB bundle bloat. |
| **PWA & Offline Sync** | `vite-plugin-pwa` (Workbox) + `Dexie.js` | `dexie@^4.0.10` | Installable phone app + IndexedDB storage for offline workout/diet logging & atomic sync queue. |
| **Frontend State** | Zustand | `zustand@^5.0.2` | Lightweight global store for auth session, active workout draft, and online/offline status. |
| **Backend API** | Cloudflare Workers + **Hono** | `hono@^4.6.14` | Ultra-fast TypeScript edge API with clean routing, middleware, and Zod validation. |
| **Database** | **Cloudflare D1** (SQLite) | D1 Production | Primary relational database for users, coaches, profiles, plans, and logs. |
| **ORM / Migrations** | **Drizzle ORM** + `drizzle-kit` | `drizzle-orm@^0.36.4` | Type-safe SQL queries + versioned SQLite migrations for Cloudflare D1. |
| **Validation** | **Zod** | `zod@^3.23.8` | Shared runtime validation for API requests, form inputs, and LLM JSON output. |
| **Authentication** | Custom JWT (`jose`) + Web Crypto PBKDF2 | `jose@^5.9.6` | Edge-native, zero-cost auth using Cloudflare Workers native `globalThis.crypto.subtle` (NO Node `crypto` or `bcrypt`). |
| **AI Plan Assembler** | Standard Edge `fetch()` | DeepSeek V4 Flash / Nemotron 3 Ultra | Called ONLY on plan creation / weekly regeneration to assemble Indian meals & human coaching notes from deterministic constraints. |
| **Future Media Storage** | **Cloudflare R2** (V2 Ready) | Stubbed in V1 | Zero-egress object storage reserved for compressed WebP/MP4 exercise demos in V2. |

---

## 2. Self-Critique: Why This Exact Stack (And Audit Fixes Made)

Every choice was stress-tested specifically for **Cloudflare edge compatibility** and **preventing AI coding agent build failures**:

1. **Why React 18.3 + Tailwind v3.4 instead of React 19 + Tailwind v4?**
   * *Audit Catch:* Mid-tier AI models (DeepSeek/Nemotron) were heavily trained on React 18 and Tailwind v3 (`tailwind.config.js` + `@tailwind base;`). Forcing Tailwind v4 or React 19 causes frequent CSS build failures and peer-dependency conflicts during `npm install`.
   * *Verdict:* **React 18.3 + Tailwind v3.4** gives 100% identical UX and performance with near-zero config hallucinations from AI coding agents.

2. **Why Custom 60-Line SVG Charts instead of Recharts?**
   * *Audit Catch:* Recharts adds ~150 KB to the offline PWA bundle and frequently throws `react-is` / ResizeObserver layout bugs on mobile viewports. We only need two simple trend lines (Bodyweight 7-day rolling average & Lift E1RM).
   * *Verdict:* One clean, reusable `<SimpleLineChart data={...} unit="kg" />` component in `apps/web/src/components/` gives instant rendering, zero dependencies, and full dark-mode styling control.

3. **Why React + Vite SPA instead of Next.js?**
   * *Critique:* Next.js SSR adds Cloudflare adapter fragility (`@cloudflare/next-on-pages`), breaks offline-first PWA ergonomics, and causes Server/Client Component hydration bugs.
   * *Verdict:* Authenticated utility apps belong on a pure **React + Vite SPA** with Workbox caching.

4. **Why Hono + Drizzle ORM + Shared `packages/shared`?**
   * *Verdict:* Putting 100% of pure coaching math, safety gates, diet nudge logic, and Zod schemas inside `packages/shared` guarantees zero drift between browser offline logic and Cloudflare Workers API validation. Drizzle catches D1 SQL column typos at TypeScript compile time.

5. **Why Custom JWT (`jose`) + `crypto.subtle` instead of Clerk / Supabase / Firebase?**
   * *Verdict:* Zero external vendor latency, zero monthly auth fees, and clean single-database foreign keys inside Cloudflare D1. Note: **NEVER import `node:crypto` or `bcryptjs`** — Cloudflare Workers natively expose `crypto.subtle` and `crypto.getRandomValues` / `crypto.randomUUID()`.

6. **Why Direct `fetch()` to AI Models + Deterministic Fallback instead of LangChain?**
   * *Verdict:* A 70-line `aiAssembler.ts` using native `fetch()`, a 12-second `AbortController`, Zod validation, and an automatic fallback to `dietFallback.ts` guarantees zero crashes even if the AI API times out or returns malformed JSON.

---

## 3. Exact Package List (Minimal & Pinned)

AI coding agents MUST stay strictly within these dependencies:

### Root (`package.json`)
* Workspaces: `["apps/web", "apps/api", "packages/shared"]`
* DevDependencies: `typescript@^5.6.3`, `vitest@^2.1.8`, `wrangler@^3.90.0`

### `packages/shared`
* Dependencies: `zod@^3.23.8`
* Role: Pure TypeScript coaching engines, seed catalogs (80 exercises, 35 Indian foods), TypeScript types, Zod schemas. **Zero browser (`window`, `document`) or Node/Cloudflare-specific imports allowed.**

### `apps/api` (Cloudflare Workers)
* Dependencies: `hono@^4.6.14`, `drizzle-orm@^0.36.4`, `jose@^5.9.6`, `zod@^3.23.8`, `@coachos/shared`
* DevDependencies: `@cloudflare/workers-types@^4.20241127.0`, `drizzle-kit@^0.28.1`, `wrangler@^3.90.0`

### `apps/web` (Cloudflare Pages PWA)
* Dependencies: `react@^18.3.1`, `react-dom@^18.3.1`, `react-router-dom@^6.28.0`, `zustand@^5.0.2`, `dexie@^4.0.10`, `lucide-react@^0.460.0`, `zod@^3.23.8`, `@coachos/shared`
* DevDependencies: `vite@^6.0.1`, `@vitejs/plugin-react@^4.3.4`, `vite-plugin-pwa@^0.21.1`, `tailwindcss@^3.4.15`, `postcss@^8.4.49`, `autoprefixer@^10.4.20`, `@types/react@^18.3.12`, `@types/react-dom@^18.3.1`

---

## 4. Environment Variables & Cloudflare Bindings

### `apps/api/wrangler.toml`
~~~toml
name = "coachos-api"
main = "src/index.ts"
compatibility_date = "2025-11-01"

[[d1_databases]]
binding = "DB"
database_name = "coachos_db"
database_id = "<REPLACE_WITH_D1_ID>"
migrations_dir = "drizzle"

[vars]
APP_ENV = "production"
BETA_FREE_UNLOCK = "true"
CORS_ORIGIN = "http://localhost:5173"
AI_BASE_URL = "https://api.deepseek.com/v1"
AI_MODEL = "deepseek-chat"
~~~

### Secrets (Set via `wrangler secret put`, NEVER committed to Git)
* `JWT_SECRET` — Minimum 32-character random hex string.
* `AI_API_KEY` — API key for DeepSeek V4 Flash / Nemotron 3 Ultra provider.

### `apps/web/.env`
* `VITE_API_BASE_URL` — `http://localhost:8787` (local) or `https://api.yourdomain.com` (prod).

---

## 5. Free-Tier Capacity Reality Check (Cloudflare)

* **Cloudflare Pages:** Unlimited bandwidth, 500 builds/month (₹0).
* **Cloudflare Workers:** 100,000 requests/day free (~3M/month); Paid plan is $5/mo for 10M requests.
* **Cloudflare D1:** 5 GB storage, 5M row reads/day, 100K row writes/day free — supports **1,500+ daily active gym users** at ₹0.
* **AI Cost Control:** Plans are generated once at onboarding and cached in D1. 1,000 active users = fewer than 4,000 small JSON completions/month (~₹150–₹400/month total AI spend).