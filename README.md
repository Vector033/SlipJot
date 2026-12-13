# SlipJot

**ถ่ายสลิป แล้วระบบบันทึกรายจ่ายและจัดหมวดให้.** Thai mobile banking and PromptPay slips pile up in phone albums while manual expense trackers get abandoned. SlipJot extracts fields from transfer slip images via Gemini Vision (or local Thai OCR with zero API key), applies learned payee rules before calling an LLM, and tracks monthly budgets on mobile.

**Live:** https://slipjot.vercel.app (1-click **ลองดูด้วยบัญชีเดโม** on landing & `/login`, rolling 90-day synthetic dataset) · **[▶ Watch 16s Showcase (1920×1080)](docs/demo/slipjot-showcase.mp4)**

> Accuracy benchmarks below come from **fictional synthetic slips**, not real user transfers. See [Evaluation](#evaluation).

| Landing | Dashboard | Expenses |
|---|---|---|
| ![Landing](docs/screenshots/mobile-landing.png) | ![Dashboard](docs/screenshots/mobile-dashboard.png) | ![Expenses](docs/screenshots/mobile-expenses.png) |
| **Reading slips** | **Unsure → review** | **Saved and sorted** |
| ![Two slips being read](docs/screenshots/mobile-flow-reading.png) | ![An unsure read waiting in the review queue](docs/screenshots/mobile-flow-review.png) | ![Read results with amounts and categories](docs/screenshots/mobile-flow-saved.png) |

## What it does

- **Multi-upload & PWA Share Target:** Pick multiple slips at once or share straight from banking apps on Android Chrome via `public/sw.js`; iOS Safari uses the album picker.
- **Confidence-gated extraction:** Reads amount, Buddhist-era date/time, payee, bank, last-4 digits, reference, and memo; uncertain reads pause in `/app/review` with the slip image and yellow-highlighted fields (`0%` silent errors on held-out synthetic slips).
- **Hybrid categorisation:** Runs learned payee rules → memo keywords → payee keywords → Gemini; LLM answers and user edits save as payee rules so each payee costs at most one model call.
- **4-layer deduplication:** Catches identical files by SHA-256 before reading, exact slips by QR payload or transaction ref, re-screenshots by dHash + amount, and same-minute payee/amount collisions in review.
- **Dashboard & budget pace alerts:** Monthly total vs. last month, daily bar chart, category donut, top payees, and per-category budget warnings at 80% spend or projected month-end overshoot.
- **UTF-8 BOM CSV export:** Opens Thai text cleanly in Excel with spreadsheet formula prefixes neutralised.

## Architecture, Reliability & Security

### Static Edge & Always-On Free-Tier Ops
- `/` and `/privacy` prerender statically and serve from Vercel CDN (`X-Vercel-Cache: HIT`, zero serverless invocations for public visits).
- `/api/health` caches `200 OK` at the CDN (`s-maxage=60, stale-while-revalidate=300`; `no-store` on `503` with a 4 s DB timeout).
- Weekly Vercel Cron (`0 3 * * 1` → `/api/cron/keepalive`, timing-safe `CRON_SECRET`) pings Postgres + Supabase Auth to prevent free-tier 7-day pauses, purges expired images and old `rate_limits`, and resets the rolling 90-day demo dataset in-place.
- `DB_POOL_MAX=3` bounds session-pooler connections; auth/error boundaries (`src/proxy.ts`, `src/app/error.tsx`) keep public pages serving if DB or Auth calls fail.

### Bot & Crawler Defense
- `src/app/robots.ts` blocks 16 AI scrapers (`meta-externalagent`, `GPTBot`, `ClaudeBot`, `Bytespider`, etc.) and restricts indexing to `/` and `/privacy` (`X-Robots-Tag: noindex, nofollow` on non-prod previews).
- Vercel Edge Firewall blocks hostile bots with `403` at the edge before requests reach serverless functions.

### Security & PDPA (`/privacy`)
- **CSP & Cookies:** Dynamic routes (`/app/*`, `/login`, `/auth/*`) get a per-request nonce CSP (`strict-dynamic`, `frame-ancestors 'none'`) with an `sb-*` cookie short-circuit in `src/proxy.ts`; `/` and `/privacy` enforce static CSP in `next.config.ts`. Session cookies are `httpOnly`, `Secure`, and `SameSite=Lax`.
- **Origin, Auth & Abuse:** CSRF Fetch Metadata/Origin checks, canonical `APP_URL` OAuth origin, strict `safeNext` redirect guard, Postgres HMAC-hashed rate limits, and HIBP k-anonymity password checks (10+ chars).
- **Files, AI & Schema:** Byte-verified images re-encode to JPEG to strip EXIF/GPS; LLM inputs pass prompt-injection delimiters & length clamps; `productionBrowserSourceMaps: false`; tables live in an unexposed `slipjot` schema with RLS enabled and no public policies.
- **PDPA Retention & Controls:** Slip images delete immediately on confirm or after 7 days (opt-in retention in settings); only the last 4 account digits are stored; `/app/settings/account` supports password changes, per-device session sign-out, CSV export, data wipe, and account deletion.

### Design & Mobile UX
- Chiang Mai red songthaew theme ([DESIGN.md](DESIGN.md)) using `Chonburi`, `Anuphan`, and `Barlow Semi Condensed` with yellow licence-plate numerals.
- `≥16px` mobile inputs (preventing iOS Safari auto-zoom), `touch-action: manipulation`, `@media (hover: hover)`, `overscroll-behavior: contain`, and `≥44px` touch targets.

## Evaluation

### Slip reading (`npm run eval:slips`)

| reader | set | slips | amount | date+time | payee (exact) | payee (≥85%) | last4 | ref | all key fields | review | silent errors |
|---|---|---|---|---|---|---|---|---|---|---|---|
| local OCR | dev (5 × 12) | 60 | 100% | 95% | 73% | 100% | 100% | 100% | 95% | 22% | **0%** |
| local OCR | held-out (5 × 8) | 40 | 95% | 95% | 85% | 100% | 98% | 100% | 93% | 15% | **0%** |
| Gemini 3.5 Flash-Lite | held-out (5 × 8) | 40 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 0% | **0%** |

Per-bank tables are in [`eval/results/`](eval/results).

- **Latency & cost:** Local OCR averages ~754 ms/slip (`$0`; consonant-skeleton payee keys tolerate dropped Thai tone marks). Pinned `gemini-3.5-flash-lite` averages ~3.1 s/slip (~1,200 input + ~330 output tokens, ≈ `$0.0012`/slip upper bound at Flash pricing) inside a 35 s call budget before falling back to OCR.
- **Caveat:** Synthetic fixtures (`scripts/generate-synthetic-slips.mts`) are clean renders without bank logos; real phone screenshots will score lower than `100%`. Local FreeLLMAPI evaluation (`npm run eval:compare`) is fenced to `127.0.0.1` and synthetic sets only—real slip folders (`--dir`) are refused.

### Categorisation (`npm run eval:categorize`)

Replays 381 synthetic slips across 90 days (31 payees with OCR noise); simulated user edits train payee rules once per mistake.

| metric | no LLM | Gemini Flash-Lite |
|---|---|---|
| categorised without LLM (rules + keywords) | 96.6% | 96.6% |
| LLM calls (first week → last month share) | 0 (23.3% → 0.8% fallback) | 13 of 381 (23.3% → 0.8%, 11/13 right) |
| user corrections in 90 days | 13 (3.4%) | 2 (0.5%) |

## Stack & Repo Map

Next.js 16 (App Router, Turbopack) · TypeScript · Tailwind CSS 4 · Drizzle ORM · Supabase Auth + Postgres (`slipjot` schema) · Recharts · Gemini REST API + tesseract.js + sharp + jsQR · Vitest · Playwright.

```text
packages/slip-reader/   shared image → validated JSON package (Gemini Vision + OCR parser)
src/lib/core/           pure logic: categorize, dedup, budget, Bangkok month, CSV export
src/lib/                slips.ts pipeline, data.ts, demo-reset.ts, rate-limit, request-guard, image-safety
src/app/                /, /privacy, /login, /app/*, /share-target, robots.ts
src/app/api/            /api/slips, /api/export, /api/health, /api/cron/keepalive
src/proxy.ts            scoped nonce CSP + session cookie short-circuit for /app, /login, /auth
eval/                   synthetic slip and categorisation evals, fixtures, results
e2e/                    Playwright mobile flow, security headers/CSRF, and live smoke specs
```

## Quick Start & Tests

Needs Node 24+ and Docker Desktop.

```bash
npm install && npx playwright install chromium
npm run db:start                  # local Supabase on 546xx; copy keys into .env.local from .env.example
npm run db:migrate && npm run seed:demo
npm run dev
```

Set `GEMINI_API_KEY` in `.env.local` for Gemini reading and unknown-payee categorisation; leave unset for local Thai OCR + rules only.

```bash
npm test                          # 97 unit tests (Vitest)
npm run typecheck && npm run lint
npm run test:e2e                  # Playwright mobile suite against local stack
npm run eval:slips                # -- --set holdout | -- --provider gemini | -- --dir <path>
npm run eval:categorize
```

## Deploy & Roadmap

Deployed on Vercel (`sin1`) + hosted Supabase Singapore (`slipjot` schema sharing `auth.users` with HarnKan under Supabase's 2-project free-tier cap; requires session pooler `:5432` because pipelined queries hang on transaction pooler `:6543`, and `outputFileTracingIncludes` for `tesseract.js` workers). Google OAuth stays hidden unless `GOOGLE_AUTH_ENABLED=true`. Smoke check: `E2E_BASE_URL=https://slipjot.vercel.app npx playwright test live`.

- [x] Slip reader package (Gemini + OCR fallback), synthetic evals, categorisation eval
- [x] Multi-upload, PWA share target, 4-layer dedup, review queue, auto-delete images
- [x] Dashboard, budgets, CSV export, PDPA `/privacy`, security hardening, weekly keepalive cron, static edge caching
- [ ] Evaluate accuracy on a private folder of real phone screenshots kept outside the repo
