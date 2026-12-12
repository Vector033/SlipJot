import { lt } from "drizzle-orm";
import { db, sql } from "@/db";
import { rateLimits } from "@/db/schema";
import { verifyCronAuth } from "@/lib/cron-auth";
import { purgeExpiredImages } from "@/lib/data";
import { resetDemoAccountInPlace } from "@/lib/demo-reset";
import { createAdminClient, demoEmail } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const auth = verifyCronAuth(request.headers.get("authorization"), process.env.CRON_SECRET);
  if (!auth.ok) {
    return Response.json({ ok: false }, { status: auth.status, headers: { "cache-control": "no-store" } });
  }

  const headers = { "cache-control": "no-store" };
  try {
    // Step A: Keep both Postgres and Supabase Auth API active so the shared free-tier project stays awake.
    await sql`select 1`;
    const { error: authErr } = await createAdminClient().auth.admin.listUsers({ page: 1, perPage: 1 });
    if (authErr) throw authErr;

    // Step B: Clean up expired slip images (7-day review TTL) and old rate-limit windows.
    await purgeExpiredImages();
    await db.delete(rateLimits).where(lt(rateLimits.windowStart, new Date(Date.now() - 2 * 86_400_000)));

    // Step C: Refresh the shared demo dataset every Monday UTC or on explicit ?resetDemo=1.
    const url = new URL(request.url);
    const shouldResetDemo = url.searchParams.get("resetDemo") === "1" || new Date().getUTCDay() === 1;
    const email = demoEmail();
    let demoReset: "done" | "skipped" | "not_found" = "skipped";
    if (shouldResetDemo && email) {
      const res = await resetDemoAccountInPlace(sql, email);
      demoReset = res.reset ? "done" : "not_found";
    }

    return Response.json(
      { ok: true, db: "ok", auth: "ok", demoReset, ts: new Date().toISOString() },
      { status: 200, headers },
    );
  } catch (err) {
    console.error("keepalive failed:", err instanceof Error ? err.message.slice(0, 200) : "unknown");
    return Response.json({ ok: false }, { status: 500, headers });
  }
}
