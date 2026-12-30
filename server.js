import express from "express";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

import assistHandler from "./nesta-web/nesta-web/api/assist.js";
import interviewHandler from "./nesta-web/nesta-web/api/interview.js";
import tutorHandler from "./nesta-web/nesta-web/api/tutor.js";
import visionHandler from "./nesta-web/nesta-web/api/vision.js";
import ttsHandler from "./nesta-web/nesta-web/api/tts.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.join(__dirname, "nesta-web", "nesta-web");
const distDir = path.join(appDir, "dist");
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const isProd = process.env.NODE_ENV === "production" && fs.existsSync(distDir);

const REMINDERS = [
  "Your 60-second voice diary is waiting. Keep your streak going.",
  "Quick 30-second check: “I went”, but “I didn’t go”.",
];

// In-memory fallback store used when Supabase service role key is not configured
const memorySubs = new Map();
const lastTestPush = new Map();

function getPublicVapidKey() {
  return (process.env.VITE_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || "").trim();
}

function getWebPushReady() {
  const pub = getPublicVapidKey();
  const priv = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (process.env.VAPID_SUBJECT || "mailto:reminders@nesta.app").trim();
  if (!pub || !priv) return false;
  try {
    webpush.setVapidDetails(subject, pub, priv);
    return true;
  } catch (err) {
    console.warn("[push] invalid VAPID configuration:", err?.message || err);
    return false;
  }
}

function getSupabaseAdmin() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !serviceKey) return null;
  try {
    new URL(url);
    return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  } catch {
    return null;
  }
}

function isValidPushSubscription(sub) {
  if (!sub || typeof sub !== "object") return false;
  if (typeof sub.endpoint !== "string" || sub.endpoint.length > 2048) return false;
  try {
    const u = new URL(sub.endpoint);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "::1" ||
      h.startsWith("10.") ||
      h.startsWith("192.168.") ||
      h.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    ) {
      return false;
    }
  } catch {
    return false;
  }
  const p256dh = sub.keys?.p256dh;
  const auth = sub.keys?.auth;
  return typeof p256dh === "string" && p256dh.length > 10 && typeof auth === "string" && auth.length > 5;
}

async function resolveUserId(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  try {
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data?.user?.id) return null;
    return data.user.id;
  } catch {
    return null;
  }
}

const app = express();
app.use(express.json({ limit: "6mb" }));

const wrapApi = (handler) => async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: "GEMINI_API_KEY is not configured" });
  }
  try {
    await handler(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500).json({ error: "Internal server error" });
  }
};

// Public browser-safe configuration (never exposes private keys)
app.get("/api/config", (_req, res) => {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  const rawReviewUrl = (process.env.GOOGLE_REVIEW_URL || process.env.VITE_GOOGLE_REVIEW_URL || "").trim();
  let validUrl = false;
  try {
    const u = new URL(supabaseUrl);
    validUrl = u.protocol === "https:" || u.protocol === "http:";
  } catch {
    validUrl = false;
  }
  let googleReviewUrl = "";
  try {
    const ru = new URL(rawReviewUrl);
    if (ru.protocol === "https:") googleReviewUrl = rawReviewUrl;
  } catch {
    googleReviewUrl = "";
  }
  res.json({
    supabaseUrl: validUrl && supabaseAnonKey.length > 10 ? supabaseUrl : "",
    supabaseAnonKey: validUrl && supabaseAnonKey.length > 10 ? supabaseAnonKey : "",
    vapidPublicKey: getPublicVapidKey(),
    googleReviewUrl,
  });
});

app.post("/api/push-subscribe", async (req, res) => {
  const { subscription, time = "20:00", timeZone = "UTC" } = req.body || {};
  if (!isValidPushSubscription(subscription)) {
    return res.status(400).json({ error: "Invalid push subscription" });
  }
  const cleanTime = /^\d{2}:\d{2}$/.test(String(time)) ? String(time) : "20:00";
  const cleanTz = typeof timeZone === "string" ? timeZone.slice(0, 100) : "UTC";
  const userId = await resolveUserId(req);

  const sb = getSupabaseAdmin();
  if (sb) {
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
      return res.status(500).json({ error: "Could not save reminder subscription" });
    }
    return res.json({ ok: true, stored: "supabase" });
  }

  memorySubs.set(subscription.endpoint, {
    endpoint: subscription.endpoint,
    subscription,
    remind_time: cleanTime,
    time_zone: cleanTz,
    last_sent_date: null,
  });
  return res.json({ ok: true, stored: "memory" });
});

app.delete("/api/push-subscribe", async (req, res) => {
  const endpoint = req.body?.endpoint;
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://")) {
    return res.status(400).json({ error: "Invalid endpoint" });
  }
  memorySubs.delete(endpoint);
  const sb = getSupabaseAdmin();
  if (sb) {
    const userId = await resolveUserId(req);
    let q = sb.from("push_subscriptions").delete().eq("endpoint", endpoint);
    q = userId ? q.eq("user_id", userId) : q.is("user_id", null);
    await q;
  }
  res.json({ ok: true });
});

app.post("/api/push-test", async (req, res) => {
  const { subscription } = req.body || {};
  if (!isValidPushSubscription(subscription)) {
    return res.status(400).json({ error: "Invalid push subscription" });
  }
  if (!getWebPushReady()) {
    return res.status(503).json({ error: "Web Push VAPID keys are not configured yet." });
  }
  const now = Date.now();
  const prev = lastTestPush.get(subscription.endpoint) || 0;
  if (now - prev < 5000) {
    return res.status(429).json({ error: "Please wait a few seconds before sending another test." });
  }
  lastTestPush.set(subscription.endpoint, now);
  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify({ title: "NESTA", body: REMINDERS[0] })
    );
    return res.json({ ok: true });
  } catch (err) {
    if (err?.statusCode === 404 || err?.statusCode === 410) {
      memorySubs.delete(subscription.endpoint);
      const sb = getSupabaseAdmin();
      if (sb) await sb.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
    }
    console.warn("[push] test send failed:", err?.statusCode || err?.message);
    return res.status(502).json({ error: "Could not deliver push notification." });
  }
});

// Background scheduler checks every 60s for due daily speaking reminders
function getLocalClock(tz) {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = Object.fromEntries(fmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      minutes: Number(parts.hour) * 60 + Number(parts.minute),
    };
  } catch {
    const d = new Date();
    return {
      date: d.toISOString().slice(0, 10),
      minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    };
  }
}

async function runPushScheduler() {
  if (!getWebPushReady()) return;
  const sb = getSupabaseAdmin();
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

  for (const row of rows) {
    const [h, m] = String(row.remind_time || "20:00").split(":").map(Number);
    const { date, minutes } = getLocalClock(row.time_zone);
    const diff = minutes - (h * 60 + m);
    if (diff < 0 || diff >= 30 || row.last_sent_date === date) continue;
    const body = REMINDERS[new Date().getDate() % REMINDERS.length];
    try {
      await webpush.sendNotification(row.subscription, JSON.stringify({ title: "NESTA", body }));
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

app.all("/api/assist", wrapApi(assistHandler));
app.all("/api/interview", wrapApi(interviewHandler));
app.all("/api/tutor", wrapApi(tutorHandler));
app.all("/api/vision", wrapApi(visionHandler));
app.all("/api/tts", wrapApi(ttsHandler));

async function start() {
  if (isProd) {
    app.use(express.static(distDir));
    app.use((req, res) => {
      if (req.path.startsWith("/api/")) return res.status(404).end();
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    let viteMod;
    try {
      viteMod = await import("vite");
    } catch {
      const req = createRequire(path.join(appDir, "package.json"));
      viteMod = await import(pathToFileURL(req.resolve("vite")).href);
    }
    const { createServer: createViteServer } = viteMod;
    const vite = await createViteServer({
      root: appDir,
      configFile: path.join(appDir, "vite.config.js"),
      server: {
        middlewareMode: true,
        allowedHosts: true,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`NESTA server listening on http://${HOST}:${PORT}`);
    setInterval(() => { runPushScheduler().catch(() => {}); }, 60_000);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
