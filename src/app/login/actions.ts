"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient, demoEmail } from "@/lib/supabase/admin";
import { isBreachedPassword } from "@/lib/breached-password";
import { LIMITS, RateLimitError, clientIp, enforce, hit, retryText } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { passwordProblem } from "@/lib/password";
import { googleEnabled, requestOrigin } from "@/lib/site";

export type AuthState = { error?: string; message?: string };

const credentials = z.object({
  email: z.email("กรอกอีเมลให้ถูกต้อง"),
  password: z.string().min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร"),
  mode: z.enum(["signin", "signup"]),
});

const AUTH_ERRORS_TH: Record<string, string> = {
  "Invalid login credentials": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
};

function signInErrorTh(message: string) {
  return AUTH_ERRORS_TH[message] ?? "เข้าสู่ระบบไม่สำเร็จ ลองตรวจอีเมลและรหัสผ่านแล้วลองใหม่";
}

function signUpErrorTh(message: string) {
  if (/rate limit|too many/i.test(message)) {
    return "ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่";
  }
  // Unified message avoids leaking whether an email is already registered (user enumeration).
  return "สมัครใช้งานไม่สำเร็จ หากเคยใช้อีเมลนี้แล้ว ลองเข้าสู่ระบบหรือใช้ Google แทน";
}

export async function authAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password, mode } = parsed.data;
  const ip = await clientIp();

  try {
    if (mode === "signup") await enforce([LIMITS.signupIp, ip]);
    await enforce([LIMITS.signinIp, ip], [LIMITS.signinEmail, email]);
  } catch (err) {
    if (err instanceof RateLimitError) return { error: `ลองหลายครั้งเกินไป รออีก ${retryText(err.retryAfterSec)} แล้วลองใหม่` };
    throw err;
  }

  if (mode === "signup") {
    const problem = passwordProblem(password, email);
    if (problem) return { error: problem };
    if (await isBreachedPassword(password)) {
      return { error: "รหัสผ่านนี้เคยหลุดในเหตุข้อมูลรั่วของเว็บอื่นแล้ว เลือกรหัสใหม่ที่ไม่ซ้ำกับที่เคยใช้" };
    }
    // Audit note: Accounts are created server-side with `email_confirm: true` intentionally because
    // this portfolio app sends no SMTP confirmation emails. Abuse is mitigated via IP/email rate limits,
    // password-strength + HIBP k-anonymity checks, and authenticated-only Google account linking.
    const { error } = await createAdminClient().auth.admin.createUser({ email, password, email_confirm: true });
    if (error) return { error: signUpErrorTh(error.message) };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: signInErrorTh(error.message) };
  redirect("/app");
}

/** Opens the shared demo account. The credentials stay on the server. */
export async function demoLoginAction(): Promise<AuthState> {
  const email = demoEmail();
  if (!email) return { error: "ไม่มีบัญชีเดโมในเซิร์ฟเวอร์นี้" };
  const limit = await hit(LIMITS.demoIp, await clientIp());
  if (!limit.ok) return { error: `เปิดบัญชีเดโมถี่เกินไป รออีก ${retryText(limit.retryAfterSec)}` };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: process.env.DEMO_PASSWORD! });
  if (error) return { error: "เปิดบัญชีเดโมไม่สำเร็จ" };
  redirect("/app");
}

/** "เข้าสู่ระบบด้วย Google": Supabase sends the browser to Google and back to /auth/callback. */
export async function googleSignInAction(): Promise<AuthState> {
  if (!googleEnabled()) return { error: "เซิร์ฟเวอร์นี้ยังไม่ได้เปิดใช้การเข้าสู่ระบบด้วย Google" };
  const limit = await hit(LIMITS.signinIp, await clientIp());
  if (!limit.ok) return { error: `ลองหลายครั้งเกินไป รออีก ${retryText(limit.retryAfterSec)} แล้วลองใหม่` };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await requestOrigin()}/auth/callback?next=/app` },
  });
  if (error || !data.url) return { error: "ติดต่อ Google ไม่ได้ ลองใหม่ หรือเข้าสู่ระบบด้วยอีเมล" };
  redirect(data.url);
}
