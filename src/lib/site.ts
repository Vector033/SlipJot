import "server-only";
import { headers } from "next/headers";

/** Google sign-in shows only where the provider is configured (README "Google sign-in"). */
export function googleEnabled() {
  return process.env.GOOGLE_AUTH_ENABLED === "true";
}

/** Pure origin resolver so OAuth redirects cannot be poisoned by spoofed request headers. */
export function resolveOrigin(env: NodeJS.ProcessEnv, devHost?: string | null): string {
  const configured = env.APP_URL || env.NEXT_PUBLIC_SITE_URL;
  if (configured) {
    const parsed = new URL(configured);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  }
  const vercelHost = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
  if (vercelHost) {
    const cleanHost = vercelHost.replace(/^https?:\/\//, "").split("/")[0];
    if (cleanHost) return `https://${cleanHost}`;
  }
  if (devHost && /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(devHost)) {
    return `http://${devHost}`;
  }
  if (env.NODE_ENV === "production") {
    throw new Error("APP_URL or NEXT_PUBLIC_SITE_URL must be configured in production");
  }
  return "http://localhost:3015";
}

/** Canonical site origin for OAuth redirect URLs. */
export async function requestOrigin() {
  const h = await headers();
  return resolveOrigin(process.env, h.get("host"));
}
