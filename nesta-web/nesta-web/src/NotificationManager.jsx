import React, { useState, useEffect } from "react";
import { Bell } from "lucide-react";
import { getSupabase } from "./supabase.js";

const MESSAGES = [
  "Your 60-second voice diary is waiting. Keep your streak going.",
  "Quick 30-second check: “I went”, but “I didn’t go”.",
];
const read = () => { try { return JSON.parse(localStorage.getItem("nesta-remind")) || {}; } catch { return {}; } };
const write = (v) => { try { localStorage.setItem("nesta-remind", JSON.stringify(v)); } catch { /* blocked */ } };

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

async function getVapidPublicKey() {
  const envKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY || "").trim();
  if (envKey) return envKey;
  try {
    const r = await fetch("/api/config", { signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      const cfg = await r.json();
      return (cfg?.vapidPublicKey || "").trim();
    }
  } catch { /* ignore */ }
  return "";
}

async function authHeaders() {
  const headers = { "Content-Type": "application/json" };
  try {
    const sb = await getSupabase();
    const { data } = (await sb?.auth.getSession()) || {};
    const token = data?.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch { /* guest */ }
  return headers;
}

async function notify(body) {
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification("NESTA", { body, icon: "/icon-192.png", badge: "/icon-192.png", tag: "nesta-reminder" });
}

async function subscribeUserToPushNotifications(time) {
  const key = await getVapidPublicKey();
  if (!key) return { ok: false, reason: "missing-key" };
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const sub = existing || (await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(key),
  }));
  const r = await fetch("/api/push-subscribe", {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({
      subscription: sub.toJSON(),
      time,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    }),
  });
  return { ok: r.ok, sub };
}

async function unsubscribePush() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const endpoint = sub.endpoint;
    await fetch("/api/push-subscribe", {
      method: "DELETE",
      headers: await authHeaders(),
      body: JSON.stringify({ endpoint }),
    }).catch(() => {});
    await sub.unsubscribe();
  } catch { /* ignore */ }
}

async function scheduleDailyReminder(time) {
  write({ ...read(), time, on: true });
  return subscribeUserToPushNotifications(time);
}

export default function NotificationManager() {
  const [time, setTime] = useState(read().time || "20:00");
  const [on, setOn] = useState(!!read().on);
  const [msg, setMsg] = useState("");
  const supported = typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;

  useEffect(() => {
    if (!on || !supported) return;
    const id = setInterval(() => {
      const s = read();
      const now = new Date();
      const [h, m] = (s.time || "20:00").split(":").map(Number);
      const late = now.getHours() * 60 + now.getMinutes() - (h * 60 + m);
      if (late >= 0 && late < 30 && s.sent !== now.toDateString() && Notification.permission === "granted") {
        write({ ...s, sent: now.toDateString() });
        notify(MESSAGES[now.getDate() % 2]).catch(console.error);
      }
    }, 20000);
    return () => clearInterval(id);
  }, [on, supported]);

  const allow = async () => {
    if (!supported) {
      setMsg("Notifications are not available. On iPhone, add NESTA to the Home Screen first.");
      return false;
    }
    if ((await Notification.requestPermission()) !== "granted") {
      setMsg("Notifications are blocked. Allow them in your browser settings.");
      return false;
    }
    return true;
  };

  const enable = async () => {
    if (!(await allow())) return;
    setOn(true);
    try {
      const res = await scheduleDailyReminder(time);
      setMsg(res?.ok ? "Daily push reminders enabled." : "Saved. This reminds you while NESTA is open.");
    } catch {
      setMsg("Saved. This reminds you while NESTA is open.");
    }
  };

  const updateTime = async (nextTime) => {
    setTime(nextTime);
    if (!on) return;
    try {
      await scheduleDailyReminder(nextTime);
      setMsg("Reminder time updated.");
    } catch { /* ignore */ }
  };

  const test = async () => {
    if (!(await allow())) return;
    try {
      const res = await subscribeUserToPushNotifications(time);
      if (res?.ok && res?.sub) {
        const pushRes = await fetch("/api/push-test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subscription: res.sub.toJSON() }),
        });
        if (pushRes.ok) {
          setMsg("Push test sent.");
          return;
        }
      }
    } catch { /* fallback to local notification */ }
    notify(MESSAGES[0]).then(
      () => setMsg("Test sent."),
      () => setMsg("The notification could not be shown.")
    );
  };

  const off = async () => {
    write({ ...read(), on: false });
    setOn(false);
    await unsubscribePush();
    setMsg("Reminders off.");
  };

  return (
    <div className="space-y-2 rounded-2xl border border-violet-200 bg-white/80 p-4 backdrop-blur-md">
      <p className="flex items-center gap-2 font-bold"><Bell size={18} className="text-violet-700" />Enable Daily Speaking Reminders</p>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <input type="time" value={time} onChange={(e) => updateTime(e.target.value)} aria-label="Reminder time" className="rounded-xl border border-slate-200 p-2" />
        <button onClick={on ? off : enable} className="rounded-full bg-indigo-950 px-4 py-2 font-semibold text-white">{on ? "Turn off" : "Enable"}</button>
        <button onClick={test} className="rounded-full border border-slate-200 px-4 py-2 font-semibold">Test Notification Now</button>
      </div>
      {msg && <p role="status" className="text-sm text-slate-500">{msg}</p>}
    </div>
  );
}
