import { sql } from "@/db";

export const dynamic = "force-dynamic";

const TIMEOUT_MS = 4000;

export async function GET() {
  const ts = new Date().toISOString();
  const headers = { "cache-control": "no-store" };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      sql`select 1`,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("health_timeout")), TIMEOUT_MS);
      }),
    ]);
    return Response.json({ ok: true, db: "ok", ts }, { status: 200, headers });
  } catch {
    return Response.json({ ok: false, db: "degraded", ts }, { status: 503, headers });
  } finally {
    if (timer) clearTimeout(timer);
  }
}
