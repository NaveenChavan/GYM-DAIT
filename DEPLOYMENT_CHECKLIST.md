# CoachOS Production Deployment Checklist

## Prerequisites
- Cloudflare account with Workers & Pages access
- `wrangler` CLI authenticated (`wrangler login`)
- Domain (optional, for custom CORS origin)

## 1. Create Production D1 Database
```bash
# Create production D1 database
wrangler d1 create coachos_db

# Note the database_id from output and update apps/api/wrangler.toml:
# database_id = "<PRODUCTION_D1_DATABASE_ID>"
```

## 2. Apply Migrations to Production D1
```bash
cd apps/api
wrangler d1 migrations apply coachos_db --remote
```

## 3. Set Production Secrets (NEVER commit to Git)
```bash
cd apps/api

# Generate a strong JWT secret (32+ chars hex)
# openssl rand -hex 32
wrangler secret put JWT_SECRET

# Set AI API key for DeepSeek V4 Flash / Nemotron 3 Ultra
wrangler secret put AI_API_KEY

# Optional: Set custom domain for CORS
# wrangler secret put CORS_ORIGIN
# (Or update CORS_ORIGIN in wrangler.toml vars section)
```

## 4. Deploy API (Cloudflare Workers)
```bash
cd apps/api
wrangler deploy
# Note the production Worker URL (e.g., https://coachos-api.workers.dev)
```

## 5. Deploy Web App (Cloudflare Pages)
```bash
cd apps/web

# Option A: Via Cloudflare Dashboard (recommended)
# 1. Connect GitHub repo to Cloudflare Pages
# 2. Build command: npm run build
# 3. Build output directory: dist
# 4. Add environment variable: VITE_API_BASE_URL=https://coachos-api.workers.dev
# 5. Deploy

# Option B: Via Wrangler Pages (if configured)
# wrangler pages deploy dist --project-name=coachos
```

## 6. Verify Production Deployment
```bash
# Test API health
curl https://coachos-api.workers.dev/health

# Test web app loads
curl https://coachos.pages.dev

# Verify CORS works
curl -H "Origin: https://coachos.pages.dev" https://coachos-api.workers.dev/health
```

## 7. PWA Mobile Testing (Airplane Mode)
1. Open https://coachos.pages.dev on Android/iOS
2. "Add to Home Screen" / Install PWA
3. Complete onboarding as client
4. Enable Airplane Mode
5. Log workout sets (Pro Fractional Mode with 71.25 kg)
6. Log meals + unplanned Biryani (verify Smart Nudge)
7. Log bodyweight check-in
8. Disable Airplane Mode
9. Verify data syncs to D1 (check via `wrangler d1 execute`)

## 8. Coach Flow Testing
1. Register coach account
2. Copy Coach ID
3. Register client with Coach ID
4. Coach accepts request
5. Verify client shows "Coached by [Name]" banner
6. Coach edits workout plan → Approve & Push
7. Verify client gets updated plan (v+1) without losing history
8. Coach unlinks client → verify plan reverts to auto-active

## Rollback Plan
- Workers: `wrangler rollback` (if needed)
- Pages: Re-deploy previous build from dashboard

## Environment Variables Summary

### apps/api (set via `wrangler secret put` or wrangler.toml vars)
| Variable | Value | Source |
|----------|-------|--------|
| JWT_SECRET | 32+ char hex | `wrangler secret put JWT_SECRET` |
| AI_API_KEY | DeepSeek/Nemotron key | `wrangler secret put AI_API_KEY` |
| CORS_ORIGIN | https://coachos.pages.dev | wrangler.toml [vars] |
| BETA_FREE_UNLOCK | true | wrangler.toml [vars] |
| AI_BASE_URL | https://api.deepseek.com/v1 | wrangler.toml [vars] |
| AI_MODEL | deepseek-chat | wrangler.toml [vars] |

### apps/web (set in Cloudflare Pages dashboard)
| Variable | Value |
|----------|-------|
| VITE_API_BASE_URL | https://coachos-api.workers.dev |

## Post-Deploy Monitoring
- Check Workers logs: `wrangler tail`
- Monitor D1 usage in Cloudflare Dashboard
- Verify PWA install prompts work on mobile
- Check Sentry/error tracking if configured
