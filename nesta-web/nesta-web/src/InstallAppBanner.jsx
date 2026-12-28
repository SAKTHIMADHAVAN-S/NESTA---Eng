import React, { useState, useEffect } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";

const KEY = "nesta-install-dismissed", DAY = 864e5, OPEN = "nesta:get-app";
let deferred = null; // caught at module level so an early event is not lost
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event("nesta:ready")); });

const ua = navigator.userAgent;
const isIOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
const installed = () => window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
const snoozed = () => { try { return Date.now() - Number(localStorage.getItem(KEY)) < DAY; } catch { return false; } };
const grad = "linear-gradient(135deg,#06B6D4,#7C3AED,#F97316)";

export function GetAppButton() {
  const [hide, setHide] = useState(installed);
  useEffect(() => {
    const done = () => setHide(true);
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  if (hide) return null;
  return <button onClick={() => window.dispatchEvent(new Event(OPEN))} aria-label="Get App" title="Get App" className="rounded-full border border-slate-200 p-2 text-violet-700"><Download size={18} /></button>;
}

export default function InstallAppBanner() {
  const [show, setShow] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if (installed()) return;
    const auto = () => !snoozed() && setShow(true);
    const open = () => { setShow(true); setHelp(!deferred); };
    const done = () => { deferred = null; setShow(false); };
    if (isIOS || deferred) auto();
    window.addEventListener("nesta:ready", auto);
    window.addEventListener(OPEN, open);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("nesta:ready", auto); window.removeEventListener(OPEN, open); window.removeEventListener("appinstalled", done); };
  }, []);

  const close = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* blocked */ } setShow(false); setHelp(false); };
  const install = async () => {
    if (!deferred) return setHelp(true);
    const e = deferred; deferred = null; // a prompt can be used only once
    e.prompt();
    const { outcome } = await e.userChoice;
    outcome === "accepted" ? setShow(false) : close();
  };
  if (!show) return null;

  const steps = isIOS
    ? [[Share, "Tap the Share button in your browser (Safari shows it in the toolbar or the ••• menu)."], [SquarePlus, "Select “Add to Home Screen”."], [Download, "Tap “Add”."]]
    : [[Download, "Chrome or Edge: open the browser menu and choose Install app."], [SquarePlus, "Safari on Mac: choose File, then Add to Dock."]];

  return (
    <div role="dialog" aria-label="Install NESTA" className="fixed inset-x-3 z-30 mx-auto max-w-md rounded-3xl p-0.5 shadow-2xl" style={{ background: grad, bottom: "calc(12px + env(safe-area-inset-bottom, 0px))" }}>
      <div className="rounded-3xl bg-white p-4 text-slate-900">
        <div className="flex items-start gap-3">
          <img src="/icon-192.png" alt="" className="h-12 w-12 rounded-xl" />
          <div className="mr-auto"><b>Install NESTA App</b><p className="text-sm text-slate-500">Learn English faster, offline-ready & full-screen</p></div>
          <button onClick={close} aria-label="Dismiss"><X size={20} /></button>
        </div>
        {help ? <ol className="mt-3 space-y-3 text-sm">
          {steps.map(([Icon, t]) => <li key={t} className="flex items-center gap-3"><Icon className="shrink-0 text-violet-700" />{t}</li>)}
        </ol> : <button onClick={install} className="mt-3 w-full rounded-full py-3 font-bold text-white shadow-lg shadow-violet-300 active:scale-95" style={{ background: grad }}>{isIOS ? "Show me how" : "Install Now"}</button>}
      </div>
    </div>
  );
}
