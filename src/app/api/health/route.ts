import { sql } from "@/db";

export const dynamic = "force-dynamic";

const TIMEOUT_MS = 4000;

const OK_CACHE = { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" };
const NO_STORE = { "cache-control": "no-store" };

export async function GET() {
  const ts = new Date().toISOString();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      sql`select 1`,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("health_timeout")), TIMEOUT_MS);
      }),
    ]);
    return Response.json({ ok: true, db: "ok", ts }, { status: 200, headers: OK_CACHE });
  } catch {
    return Response.json({ ok: false, db: "degraded", ts }, { status: 503, headers: NO_STORE });
  } finally {
    if (timer) clearTimeout(timer);
  }
}
