// Course registration with Cloudflare Turnstile. Deploy with verify_jwt = false;
// the caller's session (if any) is verified here. Requires the TURNSTILE_SECRET_KEY secret.
import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ||
  "https://innolab.mn,https://www.innolab.mn,http://localhost:3000,http://127.0.0.1:3000")
  .split(",").map(value => value.trim());
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } });
const known = ["invalid_registration", "course_unavailable", "group_unavailable", "group_started", "invalid_people",
  "rate_limited", "group_full", "price_changed", "request_conflict"];

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const cors = {
    "Access-Control-Allow-Origin": origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0],
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store", "Vary": "Origin",
  };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (origin && !allowedOrigins.includes(origin)) return reply(403, { error: "origin_not_allowed" });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const raw = await req.text();
  if (raw.length > 4096) return reply(400, { error: "invalid_request" });
  let input: Record<string, unknown>;
  try { input = JSON.parse(raw); } catch { return reply(400, { error: "invalid_request" }); }
  const captchaToken = input.captchaToken;
  if (typeof captchaToken !== "string" || !captchaToken || captchaToken.length > 2048) return reply(400, { error: "captcha_failed" });

  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) return reply(503, { error: "captcha_not_configured" });
  const form = new FormData();
  form.append("secret", secret); form.append("response", captchaToken);
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip) form.append("remoteip", ip);
  try {
    const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form, signal: AbortSignal.timeout(10000) });
    const result = await check.json();
    if (!result.success) { console.warn("turnstile_rejected", JSON.stringify(result["error-codes"] || []), result.hostname || ""); return reply(400, { error: "captcha_failed" }); }
  } catch { return reply(503, { error: "captcha_unavailable" }); }

  // A signed-in member links the registration to their account; anything else is a guest.
  let memberId: string | null = null;
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (bearer && bearer.split(".").length === 3) {
    const { data } = await admin.auth.getUser(bearer);
    memberId = data.user?.id ?? null;
  }
  const { data, error } = await admin.rpc("register_for_course", {
    member_id: memberId, request_id: input.requestId, target_course: input.courseId, target_group: input.groupId,
    people: input.people, last_name: input.lastName, first_name: input.firstName, phone: input.phone,
    email: input.email, expected_total: input.expectedTotal,
  });
  if (error) {
    const code = known.find(value => error.message?.includes(value));
    return reply(code ? 400 : 500, { error: code || "unavailable" });
  }
  return reply(200, data);
});
