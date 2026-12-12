// Creates or resets the demo account with ~90 days of FICTIONAL rolling expenses,
// for screenshots, manual testing and the "try the demo" button.
// Run: npm run seed:demo  (re-running resets the account in place)
// Production: SEED_ALLOW_REMOTE=1 node --env-file=.env.vercel-production scripts/seed-demo.mts

import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { resetDemoAccountInPlace } from "../src/lib/demo-reset.ts";

export const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@slipjot.test";
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "slipjot-demo-2026";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!/127\.0\.0\.1|localhost/.test(url) && process.env.SEED_ALLOW_REMOTE !== "1") {
  throw new Error("seed-demo runs against local Supabase unless SEED_ALLOW_REMOTE=1");
}

const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const sql = postgres(process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL!, { prepare: false });

const [existing] = await sql`select id from auth.users where lower(email) = lower(${DEMO_EMAIL})`;
if (!existing) {
  const { error } = await admin.auth.admin.createUser({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;
}

const result = await resetDemoAccountInPlace(sql, DEMO_EMAIL);
if (!result.reset) throw new Error(`failed to reset demo account: ${result.reason}`);

console.log(`demo account ${DEMO_EMAIL}: ${result.expenses} expenses`);
await sql.end();
