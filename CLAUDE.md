# SlipJot — Project & Engineering Playbook

> **Live:** https://slipjot.vercel.app · **Repo:** `Vector033/SlipJot` (Public Portfolio) · **Owner:** Nawat Wattanawong (`Vector033`)
> **Stack:** Next.js 16 (App Router, Turbopack), TypeScript, Tailwind CSS v4, Drizzle ORM, Postgres/Supabase (`slipjot` schema), `@slipjot/slip-reader` (Gemini Vision + Tesseract OCR fallback), Recharts, Vitest, Playwright, Vercel (`sin1`).

---

## 1. ปัญหาและเป้าหมายของโปรเจกต์
- **ปัญหา:** คนไทยโอนจ่ายผ่าน Mobile Banking/PromptPay ทุกวัน สลิปกองอยู่ในอัลบั้ม แต่ไม่มีใครจดรายจ่ายเองได้นาน
- **ทางออก:** อัปโหลดหรือแชร์รูปสลิปจากแอปธนาคาร (PWA Share Target) → อ่านยอด/วันเวลา/ผู้รับ/ธนาคาร/4 ตัวท้าย/บันทึกช่วยจำ → จัดหมวดแบบผสม (กฎที่เรียนรู้ + คีย์เวิร์ดก่อน, ใช้ LLM เฉพาะผู้รับใหม่) → กันสลิปซ้ำ → Dashboard งบรายเดือน + Export CSV
- **จุดขายสำหรับ Portfolio:**
  - อ่านสลิปไทยแบบวัดผลได้ (`93%` ถูกทั้งใบ, `0%` silent error บน held-out synthetic set; แยกรายการไม่แน่ใจเข้าคิวตรวจ)
  - จัดหมวดแบบ Hybrid ลดการเรียก LLM (ส่วนใหญ่จบที่กฎ/คีย์เวิร์ด ไม่เสียโควตาซ้ำ)
  - แยกส่วนอ่านสลิปเป็น workspace package (`packages/slip-reader`) ใช้ร่วมกับโปรเจกต์ HarnKan ได้
  - ธีมรถแดงเชียงใหม่ที่ออกแบบเฉพาะ ([DESIGN.md](DESIGN.md)) พร้อม Mobile-first PWA และมาตรฐานความปลอดภัยระดับ Production

---

## 2. หลักการทำงานและเทคนิคที่ใช้ (Engineering Standards)

### A. Always-On & Data Reliability (Vercel + Supabase Free Tier)
- **กัน Supabase Free-Tier 7-Day Pause:** ใช้ Vercel Cron ใน `vercel.json` (`0 3 * * 1` — ทุกวันจันทร์ 03:00 UTC, ไม่ดับเองหลัง 60 วันเหมือน GitHub Actions) ยิง `GET /api/cron/keepalive` ที่ตรวจ `CRON_SECRET` แบบ `crypto.timingSafeEqual`
- **Static Edge & Caching:** หน้า `/` และ `/privacy` prerender แบบ static (`X-Vercel-Cache: HIT`, ไม่เรียก serverless); `GET /api/health` (timeout 4s) แคชผล `200 OK` ที่ CDN (`s-maxage=60, stale-while-revalidate=300`) และส่ง `no-store` เมื่อ `503`
- **Maintenance ในรอบเดียว:** Keep-alive ยิงทั้ง Postgres (`select 1`) + Supabase Auth API, ล้างรูปสลิปหมดอายุ (`purgeExpiredImages`) และลบ `rate_limits` เก่าเกิน 2 วัน
- **Portfolio Demo สดใหม่ตลอด:** รีเซ็ตข้อมูลเดโมทุกวันจันทร์อัตโนมัติใน SQL transaction เดียว (`src/lib/demo-reset.ts`) โดยใช้ rolling window 90 วันย้อนหลัง (เดือนปัจจุบันมีข้อมูลเสมอ) และคง `auth.users` เดิมไว้ไม่เตะ session
- **Pooler & Graceful Resilience:** คุม `DB_POOL_MAX=3` (`connect_timeout: 10`, `max_lifetime: 300`) กันชนลิมิต 15 connections ของ Supabase session pooler; `src/proxy.ts` มี `sb-*` cookie short-circuit และ `try/catch` รอบ `getClaims()` + root `src/app/error.tsx` กันล่ม 500 หาก DB/Auth สะดุดชั่วคราว

### B. Web Security & PDPA Compliance (30-Point Audit Standard)
- **Headers & Bot Defense:** Dynamic routes (`/app/*`, `/login`, `/auth/*`) ใช้ per-request nonce CSP (`strict-dynamic`, `frame-ancestors 'none'`, `object-src 'none'`) ผ่าน `src/proxy.ts` ส่วน `/` และ `/privacy` ใช้ static CSP ใน `next.config.ts`; รวม HSTS, `X-Frame-Options: DENY`, `nosniff`, `poweredByHeader: false`, `productionBrowserSourceMaps: false`, `src/app/robots.ts` บล็อก AI scrapers 16 ตัว (เปิด index เฉพาะ `/` และ `/privacy`) คู่กับ Vercel Edge Firewall (`403`)
- **Canonical Origin & Redirect Guards:** ใช้ `APP_URL` (`src/lib/site.ts`) เป็น canonical origin สำหรับ OAuth/callback ไม่เชื่อ `Origin`/`X-Forwarded-Host` ที่ปลอมได้; ตรวจ internal redirect ทุกจุดด้วย `safeNext()` (บล็อก `//`, `\`, control chars, prefix bypass)
- **Auth & Abuse Protection:** httpOnly session cookies, HIBP k-anonymity breached-password check, Postgres HMAC rate limiting (อ่าน `x-vercel-forwarded-for` ก่อน, บังคับมี secret ใน prod), รวมข้อความ error ตอนสมัครเพื่อลด User Enumeration, CSRF check (`isSameOrigin`) บน route handlers
- **Input & AI Safety:** ล้าง EXIF/GPS ด้วยการ re-encode รูปก่อนประมวลผล (`image-safety.ts`), escape `%`/`_`/`\` ใน `ilike`, ใส่ prompt-injection boundary + sanitize/จำกัดความยาว input ก่อนส่ง Gemini (`categorize-llm.ts`)
- **PDPA & Transparency (`/privacy`):** ลบรูปสลิปหลังยืนยันหรือภายใน 7 วันโดยค่าเริ่มต้น, เก็บเลขบัญชีแค่ 4 ตัวท้าย, เปิดเผยการใช้ AI และรายชื่อ Subprocessors (Vercel `sin1`, Supabase, Google Gemini API, HIBP), รองรับ Export CSV และลบข้อมูล/บัญชีถาวรเองได้ทุกเมื่อ

### C. UX/UI, Mobile Web Rules & Copywriting
- **ยึดธีมรถแดงเชียงใหม่ ([DESIGN.md](DESIGN.md)) ห้ามย้อน:** ฟอนต์ `Chonburi` + `Anuphan` + `Barlow Semi Condensed`, ใช้สีเหลืองป้ายทะเบียนเฉพาะยอดเงิน/ป้ายที่ไฟติด/ปุ่มหลัก/focus เท่านั้น, คง `.fluted-glass` และ `.iridescent-border`, หน้าแรกมีมิติได้แต่ `/app/*` ต้องนิ่งอ่านง่าย
- **10 Mobile Web UX Rules:** `font-size: max(16px, 1em)` กัน iOS Safari auto-zoom, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation` ตัดดีเลย์ 300ms, ครอบ `:hover` ด้วย `@media (hover: hover)` กันปุ่มค้างบนจอสัมผัส, `overscroll-behavior: contain` บน overlay/modal, `inputMode="decimal"`/`"email"`, `autoCapitalize="none"` + `spellCheck={false}` บนอีเมล, `enterKeyHint="search"` บนช่องค้นหา, จุดแตะ ≥ 44px ทุกจุด และไม่คลิปที่จอ 375px
- **Humanizer Copy:** ใช้ภาษาไทยธรรมชาติ กระชับ อ่านรู้เรื่องทันที ไม่มีกลิ่น AI-slop และ **ห้ามเคลมตัวเลขที่ไม่ได้วัดจริง** (เช่น ห้ามเขียน "2 วิ" หรือ "แม่นยำเสมอ")

---

## 3. แนวทางทำงานร่วมกับ AI Agent (Workflow & Guardrails)
- **Skills ที่ยึดเป็นประจำ:**
  - `ponytail-senior-dev`: แก้โค้ดแบบ surgical diff น้อยที่สุดที่ครบงาน ไม่งอก boilerplate หรือไฟล์ซ้ำ
  - `caveman`: ตอบสั้น ตรงประเด็น ภาษาไทยธรรมชาติ ตัดน้ำออก คงข้อเท็จจริง/ไฟล์/ตัวเลข/error ครบ 100%
  - `humanizer`: ขัดข้อความใน UI/เอกสารให้เป็นภาษาคนจริง
  - `ux-ui-pro-max` + Mobile UX rules: ปรับ UI/UX ให้คมโดยเคารพ [DESIGN.md](DESIGN.md)
- **Multi-Model Pattern:** วางแผนและตัดขอบเขตด้วย `/grill-me` → เขียนแผน + Handoff Prompt → ให้โมเดลเร็ว/ประหยัดโควตา (เช่น Gemini 4 Hydrogen) ลงมือทำ → รีวิว diff, verify ครบ (`typecheck` → `lint` → `test` → `build`) แล้วค่อย commit/push/deploy
- **Public Repo Hygiene:** เก็บไฟล์แผนส่งต่อระหว่าง session และ tooling ส่วนตัว (`NEXT_SESSION.md`, `HANDOFF.md`, `CLAUDE_*.md`, `AGENTS.md`, `.claude/`, `.impeccable/`, `brag-output/`) ไว้ใน `.gitignore` ให้หน้า repo บน GitHub คลีนสำหรับ Recruiter
- **Hard Guardrails:**
  - ตอบภาษาไทยกระชับ และ **ถามก่อน commit, push หรือ deploy ทุกครั้ง**
  - ห้าม commit สลิปจริงหรือข้อมูลการเงินจริง และห้ามส่งสลิปจริงผ่าน LLM provider ฟรี
  - ไม่แตะ DB schema (`drizzle/`, `src/db/schema.ts`) หรือ logic อ่านสลิป (`packages/slip-reader/`) เว้นแต่สั่งชัดเจน
  - บัญชีเดโมใช้ร่วมกันทุกคน: ห้ามลบบัญชีหรือเปลี่ยนวิธีเข้าสู่ระบบ
