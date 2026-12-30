import React, { useState, useEffect, useCallback } from "react";
import { Mail, ArrowRight, ExternalLink } from "lucide-react";
import { ICON, LOGO } from "./data.js";
import { getSupabase, signInWithGoogle, sendMagicLink, isEmbeddedFrame } from "./supabase.js";

const LETTERS = ["N", "E", "S", "T", "A"];
const LETTER_STEP_MS = 220;
const INTRO_DURATION_MS = 2900;
const FADE_MS = 650;

function isOAuthCallback() {
  try {
    const hash = window.location.hash || "";
    const search = window.location.search || "";
    return (
      /access_token=|refresh_token=|error_description=/.test(hash) ||
      /[?&]code=/.test(search)
    );
  } catch {
    return false;
  }
}

function isSafeHttpsUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.84z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.8.14-1.57.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4.01-3.1z" />
      <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4.01 3.1c.94-2.84 3.59-4.95 6.71-4.95z" />
    </svg>
  );
}

export default function IntroAndLogin({ children }) {
  const returningFromAuth = isOAuthCallback();
  const [phase, setPhase] = useState(returningFromAuth ? "checking" : "intro"); // "intro" | "fading" | "checking" | "login" | "app"
  const [sbReady, setSbReady] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [googleUrl, setGoogleUrl] = useState("");

  const finishIntro = useCallback(() => {
    setPhase((prev) => (prev === "intro" ? "fading" : prev));
  }, []);

  useEffect(() => {
    if (phase !== "intro") return;
    const t = setTimeout(finishIntro, INTRO_DURATION_MS);
    return () => clearTimeout(t);
  }, [phase, finishIntro]);

  useEffect(() => {
    if (phase !== "fading") return;
    const t = setTimeout(() => setPhase("checking"), FADE_MS);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    let active = true;
    let sub = null;
    getSupabase().then((sb) => {
      if (!active) return;
      if (!sb) {
        setSbReady(false);
        return;
      }
      setSbReady(true);
      sb.auth.getSession().then(({ data }) => {
        if (!active) return;
        if (data?.session?.user) {
          setPhase("app");
        } else if (returningFromAuth) {
          setPhase("login");
        }
      });
      const res = sb.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (session?.user) {
          setGoogleUrl("");
          setPhase("app");
        } else if (event === "SIGNED_OUT") {
          setMsg("");
          setError("");
          setGoogleUrl("");
          setPhase("login");
        }
      });
      sub = res.data.subscription;
    });
    return () => {
      active = false;
      sub?.unsubscribe();
    };
  }, [returningFromAuth]);

  useEffect(() => {
    if (phase !== "checking") return;
    let active = true;
    (async () => {
      const sb = await getSupabase();
      if (!active) return;
      if (!sb) {
        setSbReady(false);
        setPhase("login");
        return;
      }
      setSbReady(true);
      const { data } = await sb.auth.getSession();
      if (!active) return;
      setPhase(data?.session?.user ? "app" : "login");
    })();
    return () => {
      active = false;
    };
  }, [phase]);

  const handleGoogle = async () => {
    setBusy(true);
    setError("");
    setMsg("");
    setGoogleUrl("");
    const { data, error: e } = await signInWithGoogle();
    if (e) {
      setError(e.message || "Could not start Google sign-in.");
      setBusy(false);
      return;
    }
    if (isEmbeddedFrame() && data?.url && isSafeHttpsUrl(data.url)) {
      setGoogleUrl(data.url);
      setMsg("Finish Google Sign-In in the browser preview window.");
      setBusy(false);
    }
  };

  const handleEmail = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setError("");
    setMsg("");
    setGoogleUrl("");
    const { error: err } = await sendMagicLink(email);
    if (err) {
      setError(err.message || "Could not send sign-in link.");
    } else {
      setMsg("Check your inbox for the sign-in link to enter NESTA.");
    }
    setBusy(false);
  };

  if (phase === "app") return children;

  if (phase === "intro" || phase === "fading") {
    return (
      <div
        onClick={finishIntro}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " " || e.key === "Escape") && finishIntro()}
        aria-label="NESTA intro — tap to skip"
        className={`nesta-stage fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden px-6 select-none ${
          phase === "fading" ? "nesta-fade-out" : ""
        }`}
      >
        <div className="nesta-grain pointer-events-none fixed inset-0" />
        <div className="nesta-spotlight pointer-events-none fixed h-96 w-96 rounded-full" />

        <div className="relative flex flex-col items-center">
          <div className="flex items-center justify-center gap-3 sm:gap-6">
            {LETTERS.map((ch, idx) => (
              <span
                key={ch + idx}
                className="nesta-letter text-6xl font-extrabold tracking-widest sm:text-8xl"
                style={{ animationDelay: `${180 + idx * LETTER_STEP_MS}ms` }}
              >
                {ch}
              </span>
            ))}
          </div>

          <div className="relative mt-5 w-64 overflow-hidden sm:w-96">
            <div className="nesta-rule w-full" />
            <div className="nesta-flare absolute inset-0 w-full" />
          </div>

          <p className="nesta-credit mt-4 text-xs font-semibold uppercase text-slate-300 sm:text-sm">
            BY WEBNEST
          </p>
        </div>

        <span className="fixed right-5 bottom-6 text-xs font-medium tracking-wider text-slate-500 uppercase">
          Tap to skip
        </span>
      </div>
    );
  }

  if (phase === "checking") {
    return <div className="nesta-stage fixed inset-0 z-50" />;
  }

  return (
    <main className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-white px-4 py-10 text-slate-900" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      <div className="nesta-login-card relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-7 text-slate-900 shadow-xl shadow-slate-200/60 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <img
            src={ICON}
            alt="NESTA"
            className="h-16 w-16 rounded-2xl shadow-md"
          />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">
            NESTA
          </h1>
          <p className="text-xs font-semibold tracking-[0.28em] text-violet-700 uppercase">
            BY WEBNEST
          </p>
          <p className="mt-3 text-sm text-slate-500">
            Sign in to sync your progress, voice diary, and live practice rooms.
          </p>
        </div>

        <div className="mt-6 space-y-4">
          {googleUrl ? (
            <a
              href={googleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-indigo-950 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98]"
            >
              <GoogleMark />
              Open Google Sign-In
              <ExternalLink size={15} />
            </a>
          ) : (
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy || !sbReady}
              className="flex w-full items-center justify-center gap-3 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
            >
              <GoogleMark />
              Continue with Google
            </button>
          )}

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            <span>or sign in with email</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleEmail} className="space-y-3">
            <div className="relative">
              <Mail
                size={18}
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address"
                className="w-full rounded-full border border-slate-200 bg-slate-50 py-3 pr-4 pl-11 text-sm outline-none transition focus:border-violet-500 focus:bg-white focus:ring-2 focus:ring-violet-200"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !sbReady || !email.trim()}
              className="nesta-brand-grad flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? "Please wait…" : "Send sign-in link"}
              {!busy && <ArrowRight size={16} />}
            </button>
          </form>

          {!sbReady && (
            <p className="text-center text-xs text-slate-500">
              Sign-in is currently unavailable. Please try again in a moment.
            </p>
          )}
          {msg && (
            <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-2.5 text-center text-xs font-medium text-emerald-700">
              {msg}
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-2.5 text-center text-xs font-medium text-red-600">
              {error}
            </p>
          )}
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-xs font-medium text-slate-500">
          <img src={LOGO} alt="WebNest logo" className="h-5 w-7 object-contain" />
          <span>Powered by <b className="font-semibold text-violet-700">Webnest</b></span>
        </p>
      </div>
    </main>
  );
}
