// Family-name Christmas tree orders with Cloudflare Turnstile. Deploy with verify_jwt = false;
// the caller's session (if any) is verified here. Requires the TURNSTILE_SECRET_KEY secret.
import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ||
  "https://innolab.mn,https://www.innolab.mn,http://localhost:3000,http://127.0.0.1:3000")
  .split(",").map(value => value.trim());
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } });
const known = ["invalid_design", "invalid_volume", "invalid_order", "rate_limited", "price_changed", "request_conflict"];
// Same colour lists as lib/xmas-tree.ts.
const textColors = ["#1f7a3a", "#f4c20d", "#c62828"];
const standColors = ["#6b4226", "#c0c6cc", "#1f7a3a", "#c62828", "#f4c20d"];

// Keep only the design fields the workshop needs, so the stored JSON has a known shape.
function cleanDesign(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const d = value as Record<string, unknown>;
  const color = (v: unknown, fallback: string, list = textColors) => typeof v === "string" && list.includes(v.toLowerCase()) ? v.toLowerCase() : fallback;
  const num = (v: unknown, min: number, max: number, fallback: number) => typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(max, Math.max(min, v)) * 100) / 100 : fallback;
  const pick = <T extends string>(v: unknown, options: readonly T[], fallback: T) => options.includes(v as T) ? v as T : fallback;
  // Each name keeps its own turn (degrees, -20..20 in steps of 5); names and turns stay paired when blanks are dropped.
  const rawNames = Array.isArray(d.names) ? d.names : [], rawTurns = Array.isArray(d.turns) ? d.turns : [];
  const pairs = rawNames.map((n, i) => ({ n: typeof n === "string" ? n.replace(/\s+/g, " ").trim() : "", t: Math.round(num(rawTurns[i], -20, 20, 0) / 5) * 5 })).filter(x => x.n);
  return {
    names: pairs.map(x => x.n), turns: pairs.map(x => x.t),
    shape: pick(d.shape, ["tree", "even"] as const, "tree"),
    font: typeof d.font === "string" ? d.font : "",
    depth: num(d.depth, 0.2, 1.2, 0.5),
    topper: pick(d.topper, ["star", "none"] as const, "star"),
    bottomText: typeof d.bottomText === "string" ? d.bottomText.trim() : "",
    stand: pick(d.stand, ["none", "plate", "step", "round", "gift", "log"] as const, "plate"), uppercase: d.uppercase !== false,
    letterSpacing: num(d.letterSpacing, -0.3, 0.05, -0.12), lineSpacing: num(d.lineSpacing, -0.3, 0, -0.12),
    nameColors: pick(d.nameColors, ["single", "alternate"] as const, "single"),
    nameColor: color(d.nameColor, "#c62828"), altColor: color(d.altColor, "#1f7a3a"),
    starColor: color(d.starColor, "#f4c20d"), textColor: color(d.textColor, "#c62828"), standColor: color(d.standColor, "#6b4226", standColors),
  };
}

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
  if (raw.length > 8192) return reply(400, { error: "invalid_request" });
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

  // A signed-in member links the order to their account; anything else is a guest.
  let memberId: string | null = null;
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (bearer && bearer.split(".").length === 3) {
    const { data } = await admin.auth.getUser(bearer);
    memberId = data.user?.id ?? null;
  }
  const design = cleanDesign(input.design);
  if (!design) return reply(400, { error: "invalid_design" });
  const { data, error } = await admin.rpc("place_xmas_tree_order", {
    member_id: memberId, request_id: input.requestId, design, size: input.size, material: input.material,
    quantity: input.quantity, delivery: input.delivery, district: input.district ?? "", address: input.address ?? "",
    last_name: input.lastName, first_name: input.firstName, phone: input.phone, email: input.email,
    note: input.note ?? "", volume: input.volume, expected_total: input.expectedTotal,
  });
  if (error) {
    const code = known.find(value => error.message?.includes(value));
    return reply(code ? 400 : 500, { error: code || "unavailable" });
  }
  return reply(200, data);
});
