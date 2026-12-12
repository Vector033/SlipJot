import { timingSafeEqual } from "node:crypto";

export function verifyCronAuth(
  authHeader: string | null,
  secret: string | undefined,
): { ok: true } | { ok: false; status: 401 | 503 } {
  if (!secret) return { ok: false, status: 503 };
  if (!authHeader || !authHeader.startsWith("Bearer ")) return { ok: false, status: 401 };
  const token = authHeader.slice(7);
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, status: 401 };
  return { ok: true };
}
