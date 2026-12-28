import React, { useState, useEffect } from "react";
import { Bell } from "lucide-react";

const MESSAGES = ["Your 60-second voice diary is waiting. Keep your streak going.", "Quick 30-second check: “I went”, but “I didn’t go”."];
const read = () => { try { return JSON.parse(localStorage.getItem("nesta-remind")) || {}; } catch { return {}; } };
const write = v => { try { localStorage.setItem("nesta-remind", JSON.stringify(v)); } catch { /* blocked */ } };

async function notify(body) {
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification("NESTA", { body, icon: "/icon-192.png", badge: "/icon-192.png", tag: "nesta-reminder" });
}

/* WEB PUSH (needed for reminders while the app is closed)
   1. npx web-push generate-vapid-keys  2. VITE_VAPID_PUBLIC_KEY in the frontend, private key only in Supabase secrets
   3. api/push-subscribe: store { subscription, time, timeZone }
   4. Supabase Edge Function on a cron (every 15 min): find due rows, send with web-push, delete 404/410 subscriptions */
async function subscribeUserToPushNotifications() {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!key) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); // POST this to your backend
}
async function scheduleDailyReminder(time) {
  write({ ...read(), time, on: true }); // send time + Intl.DateTimeFormat().resolvedOptions().timeZone to your backend
}

export default function NotificationManager() {
  const [time, setTime] = useState(read().time || "20:00"), [on, setOn] = useState(!!read().on), [msg, setMsg] = useState("");
  const supported = "Notification" in window && "serviceWorker" in navigator;

  useEffect(() => { // while the app is open
    if (!on || !supported) return;
    const id = setInterval(() => {
      const s = read(), now = new Date(), [h, m] = (s.time || "20:00").split(":").map(Number);
      const late = now.getHours() * 60 + now.getMinutes() - (h * 60 + m);
      if (late >= 0 && late < 30 && s.sent !== now.toDateString() && Notification.permission === "granted") {
        write({ ...s, sent: now.toDateString() });
        notify(MESSAGES[now.getDate() % 2]).catch(console.error);
      }
    }, 20000);
    return () => clearInterval(id);
  }, [on]);

  const allow = async () => {
    if (!supported) { setMsg("Notifications are not available. On iPhone, add NESTA to the Home Screen first."); return false; }
    if (await Notification.requestPermission() !== "granted") { setMsg("Notifications are blocked. Allow them in your browser settings."); return false; }
    return true;
  };
  const enable = async () => {
    if (!await allow()) return;
    await scheduleDailyReminder(time); setOn(true);
    subscribeUserToPushNotifications().catch(console.error);
    setMsg("Saved. This reminds you while NESTA is open.");
  };
  const test = async () => { if (await allow()) notify(MESSAGES[0]).then(() => setMsg("Test sent."), () => setMsg("The notification could not be shown.")); };
  const off = () => { write({ ...read(), on: false }); setOn(false); setMsg("Reminders off."); };

  return <div className="space-y-2 rounded-2xl border border-violet-200 bg-white/80 p-4 backdrop-blur-md">
    <p className="flex items-center gap-2 font-bold"><Bell size={18} className="text-violet-700" />Enable Daily Speaking Reminders</p>
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <input type="time" value={time} onChange={e => { setTime(e.target.value); if (on) scheduleDailyReminder(e.target.value); }} aria-label="Reminder time" className="rounded-xl border border-slate-200 p-2" />
      <button onClick={on ? off : enable} className="rounded-full bg-indigo-950 px-4 py-2 font-semibold text-white">{on ? "Turn off" : "Enable"}</button>
      <button onClick={test} className="rounded-full border border-slate-200 px-4 py-2 font-semibold">Test Notification Now</button>
    </div>
    {msg && <p role="status" className="text-sm text-slate-500">{msg}</p>}
  </div>;
}
