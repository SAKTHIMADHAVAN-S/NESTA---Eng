import { setVapidDetails, sendNotification } from "web-push";
import { createClient } from "@supabase/supabase-js";

import * as assist from "./nesta-web/nesta-web/functions/api/assist.js";
import * as config from "./nesta-web/nesta-web/functions/api/config.js";
import * as interview from "./nesta-web/nesta-web/functions/api/interview.js";
import * as tts from "./nesta-web/nesta-web/functions/api/tts.js";
import * as tutor from "./nesta-web/nesta-web/functions/api/tutor.js";
import * as vision from "./nesta-web/nesta-web/functions/api/vision.js";

const routes = { assist, config, interview, tts, tutor, vision };

const REMINDERS = [
  "Your 60-second voice diary is waiting. Keep your streak going.",
  "Quick 30-second check: â€œI wentâ€, but â€œI didnâ€™t goâ€.",
];

const memorySubs = new Map();
const lastTestPush = new Map();

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function getVapidPublicKey(env) {
  return (env.VAPID_PUBLIC_KEY || env.VITE_VAPID_PUBLIC_KEY || "").trim();
}

function webPushReady(env) {
  const pub = getVapidPublicKey(env);
  const priv = (env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (env.VAPID_SUBJECT || "mailto:reminders@nesta.app").trim();
  if (!pub || !priv) return false;
  try {
    setVapidDetails(subject, pub, priv);
    return true;
  } catch (err) {
    console.warn("[push] invalid VAPID configuration:", err?.message || err);
    return false;
  }
}

function supabaseAdmin(env) {
  const url = (env.SUPABASE_URL || "").trim();
  const key = (env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function resolveUserId(request, env) {
  const header = request.headers.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const url = (env.SUPABASE_URL || "").trim();
  const anon = (env.SUPABASE_ANON_KEY || "").trim();
  if (!token || !url || !anon) return null;
  try {
    const sb = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data } = await sb.auth.getUser(token);
    return data?.user?.id || null;
  } catch {
    return null;
  }
}

function isValidPushSubscription(sub) {
  if (!sub || typeof sub !== "object") return false;
  if (typeof sub.endpoint !== "string" || sub.endpoint.length > 2048) return false;
  try {
    if (new URL(sub.endpoint).protocol !== "https:") return false;
  } catch {
    return false;
  }
  const keys = sub.keys;
  return !!keys && typeof keys.p256dh === "string" && typeof keys.auth === "string";
}

async function handlePushSubscribe(request, env) {
  const body = await request.json().catch(() => ({}));
  const { subscription, time = "20:00", timeZone = "UTC" } = body || {};
  if (!isValidPushSubscription(subscription)) {
    return json({ error: "Invalid push subscription" }, 400);
  }
  const cleanTime = /^\d{2}:\d{2}$/.test(String(time)) ? String(time) : "20:00";
  const cleanTz = typeof timeZone === "string" ? timeZone.slice(0, 100) : "UTC";

  const sb = supabaseAdmin(env);
  if (sb) {
    const userId = await resolveUserId(request, env);
    const { error } = await sb.from("push_subscriptions").upsert(
      {
        endpoint: subscription.endpoint,
        user_id: userId,
        subscription,
        remind_time: cleanTime,
        time_zone: cleanTz,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" }
    );
    if (error) {
      console.warn("[push] supabase save failed:", error.message);
      return json({ error: "Could not save reminder subscription" }, 500);
    }
    return json({ ok: true, stored: "supabase" });
  }

  memorySubs.set(subscription.endpoint, {
    endpoint: subscription.endpoint,
    subscription,
    remind_time: cleanTime,
    time_zone: cleanTz,
    last_sent_date: null,
  });
  return json({ ok: true, stored: "memory" });
}

async function handlePushUnsubscribe(request, env) {
  const body = await request.json().catch(() => ({}));
  const endpoint = body?.endpoint;
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://")) {
    return json({ error: "Invalid endpoint" }, 400);
  }
  const sb = supabaseAdmin(env);
  if (sb) {
    const userId = await resolveUserId(request, env);
    let q = sb.from("push_subscriptions").delete().eq("endpoint", endpoint);
    q = userId ? q.eq("user_id", userId) : q.is("user_id", null);
    await q;
  }
  memorySubs.delete(endpoint);
  return json({ ok: true });
}

async function handlePushTest(request, env) {
  const body = await request.json().catch(() => ({}));
  const subscription = body?.subscription;
  if (!isValidPushSubscription(subscription)) {
    return json({ error: "Invalid push subscription" }, 400);
  }
  if (!webPushReady(env)) {
    return json({ error: "Web Push VAPID keys are not configured yet." }, 503);
  }
  const now = Date.now();
  const prev = lastTestPush.get(subscription.endpoint) || 0;
  if (now - prev < 5000) {
    return json({ error: "Please wait a few seconds before sending another test." }, 429);
  }
  lastTestPush.set(subscription.endpoint, now);

  try {
    await sendNotification(
      subscription,
      JSON.stringify({ title: "NESTA", body: REMINDERS[0] })
    );
    return json({ ok: true });
  } catch (err) {
    if (err?.statusCode === 404 || err?.statusCode === 410) {
      const sb = supabaseAdmin(env);
      if (sb) await sb.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
      memorySubs.delete(subscription.endpoint);
    }
    console.warn("[push] test send failed:", err?.statusCode || err?.message);
    return json({ error: "Could not deliver push notification." }, 502);
  }
}

async function runPushScheduler(env) {
  if (!webPushReady(env)) return;
  const sb = supabaseAdmin(env);

  let rows = [];
  if (sb) {
    const { data, error } = await sb
      .from("push_subscriptions")
      .select("endpoint, subscription, remind_time, time_zone, last_sent_date")
      .limit(200);
    if (error || !data) return;
    rows = data;
  } else {
    rows = [...memorySubs.values()];
  }

  const now = new Date();
  for (const row of rows) {
    let parts;
    try {
      parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: row.time_zone || "UTC",
        hour: "2-digit",
        minute: "2-digit",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour12: false,
      }).formatToParts(now);
    } catch {
      continue;
    }
    const get = (type) => parts.find((p) => p.type === type)?.value || "";
    const localHour = Number(get("hour"));
    const localMinute = Number(get("minute"));
    const date = `${get("year")}-${get("month")}-${get("day")}`;
    const [rh, rm] = String(row.remind_time || "20:00").split(":").map(Number);
    const diff = localHour * 60 + localMinute - (rh * 60 + rm);
    if (diff < 0 || diff >= 30 || row.last_sent_date === date) continue;

    const body = REMINDERS[now.getUTCDate() % REMINDERS.length];
    try {
      await sendNotification(row.subscription, JSON.stringify({ title: "NESTA", body }));
      if (sb) {
        await sb.from("push_subscriptions").update({ last_sent_date: date }).eq("endpoint", row.endpoint);
      } else {
        row.last_sent_date = date;
      }
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        memorySubs.delete(row.endpoint);
        if (sb) await sb.from("push_subscriptions").delete().eq("endpoint", row.endpoint);
      }
    }
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/api/push-subscribe") {
      if (request.method === "POST") return handlePushSubscribe(request, env);
      if (request.method === "DELETE") return handlePushUnsubscribe(request, env);
      return json({ error: "Method not allowed" }, 405);
    }
    if (path === "/api/push-test") {
      if (request.method === "POST") return handlePushTest(request, env);
      return json({ error: "Method not allowed" }, 405);
    }

    const match = url.pathname.match(/^\/api\/([a-z0-9_-]+)\/?$/i);
    if (match) {
      const mod = routes[match[1].toLowerCase()];
      if (!mod) return json({ error: "Not found" }, 404);

      const method = request.method.toUpperCase();
      const handler = mod["onRequest" + method[0] + method.slice(1).toLowerCase()] || mod.onRequest;
      if (!handler) return json({ error: "Method not allowed" }, 405);

      return handler({
        request,
        env,
        params: {},
        data: {},
        functionPath: url.pathname,
        waitUntil: (promise) => ctx.waitUntil(promise),
        next: () => env.ASSETS.fetch(request),
      });
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runPushScheduler(env));
  },
};