// Direct Connect on WhatsApp: receives replies, sends queued messages, runs once a minute.
// Deploy with "Verify JWT" OFF: every way in has its own check below.
//   GET  /dc-wa          Meta's one-time address check            (DC_VERIFY_TOKEN)
//   POST /dc-wa          replies and delivery reports from Meta   (signature made with DC_APP_SECRET)
//   POST /dc-wa/tick     the one-minute timer                     (header x-dc-key = dc_cron_key in the database Vault)
//   POST /dc-wa/admin    buttons in the CRM                       (signed-in admin)
// Secrets: DC_WA_TOKEN, DC_APP_SECRET, DC_VERIFY_TOKEN, DC_PIN (6 digits, the number's two-step PIN). They belong to the new Easy Deals number only,
// so they are separate from the WA_* secrets. SUPABASE_URL and the keys are automatic.
// All rules (who may get what, and when) are in the database functions of 06_direct_connect.sql.

type Json = Record<string, any>;
const env = (k: string) => Deno.env.get(k) ?? "";
const GRAPH = () => `https://graph.facebook.com/${env("DC_GRAPH_VERSION") || "v26.0"}`;
// Any address may ask, because access depends on the signed-in admin's token, not on cookies. So moving the CRM does not break this.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-region",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Supabase is replacing the old keys (anon, service_role) in early 2027. New ones are used when present.
const newKey = (k: string): string => { try { const o = JSON.parse(env(k)); return o.default ?? Object.values(o)[0] ?? ""; } catch { return ""; } };
const serviceKey = () => newKey("SUPABASE_SECRET_KEYS") || env("SUPABASE_SERVICE_ROLE_KEY");
const publicKey = () => newKey("SUPABASE_PUBLISHABLE_KEYS") || env("SUPABASE_ANON_KEY");

async function db(path: string, body?: Json, jwt?: string): Promise<any> {
  const key = jwt ? publicKey() : serviceKey();
  const bearer = jwt || (key.startsWith("sb_") ? "" : key);   // a new-style key goes in apikey only
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { apikey: key, ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}), "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`database ${path}: ${r.status} ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}
const rpc = (fn: string, args: Json = {}, jwt?: string) => db(`rpc/${fn}`, args, jwt);
const settings = async (): Promise<Json> => (await db("dc_settings?id=eq.1&select=enabled,phone_number_id,waba_id"))[0] ?? {};

function same(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function signed(raw: string, header: string | null, secret: string): Promise<boolean> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(raw)));
  return same("sha256=" + Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join(""), (header ?? "").toLowerCase());
}

// ---------- sending ----------
function toMeta(m: Json): Json {
  const base = { messaging_product: "whatsapp", recipient_type: "individual", to: m.to };
  const buttons = (m.buttons ?? []) as { id: string; title: string }[];
  if (m.template && !m.free) {
    return { ...base, type: "template", template: { name: m.template, language: { code: "en" }, components: [
      { type: "body", parameters: m.params.map((text: string) => ({ type: "text", text })) },
      ...buttons.map((b, i) => ({ type: "button", sub_type: "quick_reply", index: String(i), parameters: [{ type: "payload", payload: b.id }] })),
    ] } };
  }
  if (buttons.length) {
    return { ...base, type: "interactive", interactive: { type: "button", body: { text: m.body },
      action: { buttons: buttons.map((b) => ({ type: "reply", reply: { id: b.id, title: b.title } })) } } };
  }
  return { ...base, type: "text", text: { body: m.body, preview_url: false } };
}

const BUSY = [4, 80007, 130429, 131000, 131016, 131048, 131056, 133004];       // Meta is busy: try again in a few minutes
const ACCOUNT = [0, 10, 190, 200, 368, 131005, 131031, 131042, 133010];       // our account: key, payment or restriction

async function flush(rounds: number): Promise<{ sent: number; failed: number }> {
  const out = { sent: 0, failed: 0 };
  const until = Date.now() + 40000;
  for (let i = 0; i < rounds && Date.now() < until; i++) {
    const list = await rpc("dc_claim", { p_limit: 10 }) as Json[];
    if (!list?.length) break;
    await Promise.all(list.map(async (m) => {
      let ok = false, retry = false, wait: number | null = null, id: string | null = null, error: string | null = null;
      try {
        const r = await fetch(`${GRAPH()}/${m.phone_number_id}/messages`, {
          method: "POST", signal: AbortSignal.timeout(15000),
          headers: { Authorization: `Bearer ${env("DC_WA_TOKEN")}`, "Content-Type": "application/json" },
          body: JSON.stringify(toMeta(m)),
        });
        const j = await r.json().catch(() => ({}));
        id = j.messages?.[0]?.id ?? null;
        ok = r.ok && !!id;
        if (!ok) {
          const code = j.error?.code ?? -1;
          error = `${code} ${j.error?.error_data?.details ?? j.error?.message ?? "HTTP " + r.status}`.slice(0, 300);
          retry = BUSY.includes(code) || r.status === 429;
          if (ACCOUNT.includes(code)) {
            wait = 30;
            await rpc("dc_need_help", { p_phone: null, p_who: null, p_link: null, p_prop: null, p_reason: "account_problem", p_note: error });
          }
        }
      } catch (e) {
        // No answer: it may have been sent, so it is not repeated. The admin sees it in the help list.
        error = "No answer from WhatsApp; may or may not have been sent. " + (e as Error).message;
      }
      ok ? out.sent++ : out.failed++;
      await rpc("dc_sent", { p_id: m.id, p_ok: ok, p_wa_id: id, p_error: error, p_retry: retry, p_wait: wait });
    }));
  }
  return out;
}

// ---------- receiving ----------
const clean = (t: string) => t.replaceAll("\u0000", "");   // the database cannot store this character
function readMessage(m: Json, contact: Json | undefined): Json | null {
  if (!m.id || m.type === "reaction" || m.type === "system") return null;
  const media = m[m.type] ?? {};
  return {
    id: m.id, from: m.from ?? null, user_id: m.from_user_id ?? contact?.user_id ?? null, type: m.type, context: m.context?.id ?? null,
    text: clean(m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? (media.caption ? `[${m.type}] ${media.caption}` : `[${m.type}]`)),
    payload: m.button?.payload ?? m.interactive?.button_reply?.id ?? null, name: contact?.profile?.name ? clean(String(contact.profile.name)).slice(0, 60) : null,
  };
}

async function webhook(body: Json): Promise<number> {
  const s = await settings();
  let got = 0, bad = "";
  for (const e of body.entry ?? []) for (const c of e.changes ?? []) {
    const v = c.value ?? {};
    if (c.field === "message_template_status_update") {
      await rpc("dc_template_status", { p_name: v.message_template_name, p_status: v.event, p_note: v.reason && v.reason !== "NONE" ? String(v.reason) : null });
    } else if (c.field === "template_category_update" && v.new_category && !v.correct_category) {
      await rpc("dc_template_status", { p_name: v.message_template_name, p_status: null, p_category: v.new_category });
    } else if (c.field === "messages" && s.phone_number_id && String(v.metadata?.phone_number_id) === s.phone_number_id) {
      for (const m of v.messages ?? []) {
        const x = readMessage(m, v.contacts?.[0]);
        if (x) try { await rpc("dc_receive", { m: x }); got++; } catch (e) { bad = (e as Error).message; }
      }
      for (const st of v.statuses ?? []) {
        const err = st.errors?.[0];
        const args = { p_wa_id: st.id, p_status: st.status, p_error: err ? `${err.code} ${err.error_data?.details ?? err.title ?? ""}`.slice(0, 300) : null };
        // A report can arrive a moment before the sender has saved the message id.
        if (!(await rpc("dc_status", args)) && st.status === "failed") { await new Promise((r) => setTimeout(r, 1500)); await rpc("dc_status", args); }
      }
    }
  }
  if (bad) { if (got) await flush(2); throw new Error(bad); }   // the others are done; Meta sends this one again
  return got;
}

// ---------- templates ----------
async function meta(path: string, body?: Json, token = env("DC_WA_TOKEN")): Promise<Json> {
  const r = await fetch(`${GRAPH()}/${path}`, { method: body ? "POST" : "GET", signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.error_user_msg ?? j.error?.message ?? `HTTP ${r.status}`);
  return j;
}
async function syncTemplates(waba: string): Promise<Json[]> {
  const ours = (await db("dc_templates?select=name") as Json[]).map((t) => t.name);
  const list = ((await meta(`${waba}/message_templates?fields=name,status,category,rejected_reason&limit=200`)).data ?? []).filter((t: Json) => ours.includes(t.name));
  for (const t of list) await rpc("dc_template_status", { p_name: t.name, p_status: t.status, p_category: t.category, p_note: t.rejected_reason && t.rejected_reason !== "NONE" ? t.rejected_reason : null });
  return list;
}
async function submitTemplates(waba: string): Promise<Json[]> {
  const there = (await syncTemplates(waba)).map((t) => t.name);
  const out: Json[] = [];
  for (const t of await db("dc_templates?select=*&order=name") as Json[]) {
    if (there.includes(t.name)) continue;
    try {
      const r = await meta(`${waba}/message_templates`, { name: t.name, language: "en", category: t.category, components: [
        { type: "BODY", text: t.body, example: { body_text: [t.samples] } },
        ...(t.buttons.length ? [{ type: "BUTTONS", buttons: t.buttons.map((b: Json) => ({ type: "QUICK_REPLY", text: b.title })) }] : []),
      ] });
      await rpc("dc_template_status", { p_name: t.name, p_status: r.status ?? "PENDING", p_category: r.category ?? null });
      out.push({ name: t.name, status: r.status ?? "PENDING" });
    } catch (e) { out.push({ name: t.name, error: (e as Error).message }); }
  }
  return out;
}

export async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const way = url.pathname.split("/").pop();
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method === "GET") {
    const q = url.searchParams;
    return q.get("hub.mode") === "subscribe" && same(env("DC_VERIFY_TOKEN"), q.get("hub.verify_token") ?? "")
      ? new Response(q.get("hub.challenge") ?? "") : new Response("forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("no", { status: 405 });

  if (way === "tick") {
    const k = req.headers.get("x-dc-key") ?? "";
    if (!k || (await rpc("dc_key_ok", { k }).catch(() => false)) !== true) return new Response("forbidden", { status: 403 });
    const did = await rpc("dc_tick");
    // Read approvals every half hour, in case a notice from Meta was missed. A failure here must not stop the messages.
    if (new Date().getMinutes() % 30 === 0) {
      try { const s = await settings(); if (s.waba_id) await syncTemplates(s.waba_id); } catch (e) { console.error("dc-wa templates:", (e as Error).message); }
    }
    return json({ did, ...(await flush(20)) });
  }

  if (way === "admin") {
    try {
      const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!jwt || (await rpc("ed_is_admin", {}, jwt).catch(() => false)) !== true) return json({ error: "only admin" }, 403);
      const { action } = await req.json();
      const s = await settings();
      if (action === "flush") return json(await flush(3));
      if (!s.waba_id || !env("DC_WA_TOKEN")) return json({ error: "The new number is not connected yet" }, 400);
      if (action === "templates") return json({ templates: await syncTemplates(s.waba_id) });
      if (action === "submit_templates") return json({ templates: await submitTemplates(s.waba_id) });
      if (action === "connect") {
        // Registers the new number for the API and asks Meta to send its replies here. Safe to press again.
        if (!/^\d{6}$/.test(env("DC_PIN"))) return json({ error: "Save the 6-digit DC_PIN secret first" }, 400);
        await meta(`${s.phone_number_id}/register`, { messaging_product: "whatsapp", pin: env("DC_PIN") });
        await meta(`${s.waba_id}/subscribed_apps`, {});
        // Gives Meta this address for replies. Meta checks it at once with DC_VERIFY_TOKEN, so a wrong secret shows up here.
        const app = (await meta("app?fields=id")).id;
        await meta(`${app}/subscriptions`, { object: "whatsapp_business_account", callback_url: `${env("SUPABASE_URL")}/functions/v1/dc-wa`,
          verify_token: env("DC_VERIFY_TOKEN"), fields: "messages,message_template_status_update,template_category_update" }, `${app}|${env("DC_APP_SECRET")}`);
        return json(await meta(`${s.phone_number_id}?fields=display_phone_number,verified_name,quality_rating`));
      }
      return json({ error: "unknown action" }, 400);
    } catch (e) { return json({ error: (e as Error).message }, 500); }
  }

  const secret = env("DC_APP_SECRET");
  if (!secret) return new Response("server not configured", { status: 500 });
  const raw = await req.text();
  if (!(await signed(raw, req.headers.get("x-hub-signature-256"), secret))) return new Response("invalid signature", { status: 401 });
  let body: Json;
  try { body = JSON.parse(raw); } catch { return new Response("bad data", { status: 400 }); }
  try {
    if (await webhook(body)) await flush(2);
    return new Response("ok");
  } catch (e) {
    // Not saved: Meta sends it again, and dc_receive ignores anything it already has.
    console.error("dc-wa:", (e as Error).message);
    return new Response("try again", { status: 500 });
  }
}
Deno.serve(handle);
