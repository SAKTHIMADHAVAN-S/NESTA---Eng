import React, { useState, useRef, useEffect } from "react";
import { Mic, PhoneOff, Phone, Volume2, Send, Zap, Brain, AudioLines, X, Sparkles } from "lucide-react";
import { Bell, BookOpen, Mic2, Wrench, NotebookPen, Menu, Info, User, LogOut, Star } from "lucide-react";
import { LOGO, ICON, getLang, ALL } from "./data.js";
import { SnapSpeak, InterviewLab, Rooms } from "./Features.jsx";
import { Doc } from "./Legal.jsx";
import { ReplyHelper, Roleplay, VoiceDiary } from "./Extras.jsx";
import NotificationManager from "./NotificationManager.jsx";
import Copilot from "./Copilot.jsx";
import { GetAppButton } from "./InstallAppBanner.jsx";
import ReviewsModal from "./ReviewsModal.jsx";
import { coachLocally } from "./coach.js";
import { getSupabase, signInWithGoogle, sendMagicLink, signOutUser, fetchProfile, upsertProfile } from "./supabase.js";
import { speakNatural, stopSpeaking, VOICES, getVoice, setVoice as saveVoice } from "./voice.js";

/* ============ API & DB HOOKS ============ */
// GEMINI: the key lives only on the server (GEMINI_API_KEY, see api/tutor.js). Never paste it here.
async function getNestaAIResponse(input, mode, nativeLanguage, userCategory, isCodeSwitchEnabled) {
  try {
    const res = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input, mode, language: getLang(nativeLanguage).name, category: userCategory, codeSwitch: isCodeSwitchEnabled }),
      signal: AbortSignal.timeout(20000) });
    if (res.ok) return { ...(await res.json()), demo: false };
  } catch { /* no backend: demo simulator below */ }
  return coachLocally(input, mode, nativeLanguage, isCodeSwitchEnabled);
}
// FIREBASE: setDoc(doc(db,"users",uid), userData)   SUPABASE: supabase.from("progress").upsert(userData)
async function syncMistakeMemoryAndProgress(userData) {
  try { localStorage.setItem("nesta2", JSON.stringify(userData)); } catch { /* storage blocked */ }
}
const load = () => { try { return JSON.parse(localStorage.getItem("nesta2")) || {}; } catch { return {}; } };

/* ============ CONTENT ============ */
const DRILLS = {
  "Verb use": ["___ with you.", "I agree", "I am agree"],
  "Agreement": ["She ___ like tea.", "doesn't", "don't"],
  "Past tense": ["I didn't ___ there.", "go", "went"],
  "Prepositions": ["Let's ___ the plan.", "discuss", "discuss about"],
};
const SHADOW = [["I'd", "*love", "to", "*join", "your", "team,", "/", "because", "I", "*enjoy", "solving", "*problems."],
  ["Could", "you", "*please", "*repeat", "that,", "/", "a", "little", "more", "*slowly?"]];
const TRACKS = ["College student", "Working professional"];
const TONES = ["Casual", "Polite", "Professional"];
const MODES = [["call", "Live call"], ["voice", "Voice message"], ["chat", "Text chat"]];
const card = "rounded-2xl border border-slate-200/60 bg-white/80 backdrop-blur-md p-4";
const btn = "rounded-full px-4 py-2 text-sm font-semibold transition active:scale-95 focus-visible:ring-2 focus-visible:ring-cyan-500";
const grad = "linear-gradient(135deg,#06B6D4,#7C3AED,#F97316)";

const speak = (text, onEnd) => speakNatural(text, { onEnd });
const Say = ({ t }) => <button onClick={() => speak(t)} aria-label="Play pronunciation" className="shrink-0 p-1 text-violet-700"><Volume2 size={18} /></button>;

function Fix({ said, r }) {
  const [tone, setTone] = useState(null);
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-1 rounded-2xl border border-orange-200 bg-orange-50 p-3 text-sm text-slate-900">
      {r.fix ? <>
        <p>❌ <span className="text-slate-500">{said}</span></p>
        <p className="flex items-center gap-1 font-bold">✅ {r.fix}<Say t={r.fix} /></p>
        <p dir="auto">{r.note}</p>
      </> : <p className="text-slate-600">{said}</p>}
      {r.tones && <button onClick={() => setOpen(!open)} aria-expanded={open} className={`${btn} flex items-center gap-1 bg-white text-violet-700`}><Sparkles size={14} />Upgrade tone</button>}
      {open && <div>
        <div className="flex gap-1">{TONES.map((n, i) => <button key={n} onClick={() => setTone(i)} className={`${btn} ${tone === i ? "bg-violet-700 text-white" : "bg-white"}`}>{n}</button>)}</div>
        {tone !== null && <p className="mt-2 flex items-center gap-1">{r.tones[tone]}<Say t={r.tones[tone]} /></p>}
      </div>}
    </div>
  );
}

const GROUPS = [
  ["Learn", BookOpen, ["Learn"]],
  ["Practice", Mic2, ["Interview & Viva Lab", "Roleplay Adventures", "Practice Rooms", "Live Interview Copilot"]],
  ["Tools", Wrench, ["Snap & Speak", "Reply Helper"]],
  ["Diary", NotebookPen, ["Voice Diary"]],
];

/* ============ APP ============ */
export default function NestaApp() {
  const [init] = useState(load);
  const [lang, setLang] = useState(init.lang || "");
  const [track, setTrack] = useState(init.track || "");
  const [weak, setWeak] = useState(init.weak || {});
  const [tab, setTab] = useState("Learn");
  const [menu, setMenu] = useState("");
  const [bell, setBell] = useState(false);
  const [mode, setMode] = useState("call");
  const [mix, setMix] = useState(true);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState(false);
  const [call, setCall] = useState(false);
  const [panel, setPanel] = useState(null); // "help" | "weak" | "shadow"
  const [lines, setLines] = useState([]);
  const [shadow, setShadow] = useState({ i: 0, score: null });
  const [answer, setAnswer] = useState({});
  const [error, setError] = useState("");
  const [user, setUser] = useState(null);
  const [sbReady, setSbReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authMsg, setAuthMsg] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [voice, setVoiceState] = useState(getVoice);
  const sr = useRef(null), live = useRef(false), run = useRef(0), remoteHydrated = useRef(false);
  const changeVoice = (v) => { setVoiceState(v); saveVoice(v); speakNatural("Hi, I am Nesta. Let us practise English together.", { voice: v }); };

  useEffect(() => {
    let active = true;
    let sub = null;
    getSupabase().then((sb) => {
      if (!active || !sb) return;
      setSbReady(true);
      sb.auth.getSession().then(({ data }) => {
        if (active) setUser(data?.session?.user || null);
      });
      const res = sb.auth.onAuthStateChange((_event, session) => {
        if (active) {
          remoteHydrated.current = false;
          setUser(session?.user || null);
        }
      });
      sub = res.data.subscription;
    });
    return () => { active = false; sub?.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    let channel = null;
    (async () => {
      const p = await fetchProfile(user.id);
      if (active && p) {
        if (p.lang) setLang(p.lang);
        if (p.track) setTrack(p.track);
        if (p.weak && typeof p.weak === "object") setWeak(p.weak);
      }
      if (active) remoteHydrated.current = true;
      const sb = await getSupabase();
      if (!active || !sb) return;
      channel = sb
        .channel(`profile:${user.id}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: `id=eq.${user.id}` }, (payload) => {
          const row = payload.new;
          if (!row) return;
          if (row.lang) setLang(row.lang);
          if (row.track) setTrack(row.track);
          if (row.weak && typeof row.weak === "object") setWeak(row.weak);
        })
        .subscribe();
    })();
    return () => { active = false; if (channel) getSupabase().then((sb) => sb?.removeChannel(channel)); };
  }, [user]);

  useEffect(() => {
    syncMistakeMemoryAndProgress({ lang, track, weak });
    if (!user || !remoteHydrated.current) return;
    const t = setTimeout(() => { upsertProfile(user.id, { lang, track, weak }).catch(() => {}); }, 500);
    return () => clearTimeout(t);
  }, [lang, track, weak, user]);

  const stop = () => { run.current++; live.current = false; sr.current?.abort(); stopSpeaking(); setCall(false); setRec(false); setBusy(false); setError(""); };
  useEffect(() => stop, []);

  // One utterance. The browser ends it by itself after silence.
  const listen = (done, idle) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setError("Voice is not supported in this browser. Use Chrome, or Text chat."); return stopCallOnly(); }
    sr.current?.abort();
    stopSpeaking();
    const r = new SR(), id = run.current; sr.current = r; r.lang = "en-IN";
    let heard = "";
    r.onresult = e => { heard = [...e.results].map(x => x[0].transcript).join(" "); };
    r.onerror = e => { if (e.error === "not-allowed") { setError("Allow the microphone, then try again."); stopCallOnly(); } };
    r.onend = () => { if (id !== run.current) return; setRec(false); heard ? done(heard) : idle?.(); };
    setError(""); setRec(true); r.start();
  };
  const stopCallOnly = () => { live.current = false; setCall(false); };

  const send = async (said) => {
    if (!said.trim()) return;
    const id = run.current; setBusy(true); setText("");
    try {
      const r = await getNestaAIResponse(said, mode, lang, track, mix);
      if (id !== run.current) return;
      setMsgs(m => [...m.slice(-19), { said, r }]);
      if (r.fix && r.category) setWeak(w => ({ ...w, [r.category]: (w[r.category] || 0) + 1 }));
      if (mode !== "chat") {
        speak(r.fix ? `${r.fix}. ${r.reply}` : r.reply, () => {
          if (live.current && id === run.current) loop();
        });
      }
    } catch { setError("No reply. Check your connection and try again."); }
    finally { if (id === run.current) setBusy(false); }
  };
  const loop = () => listen(send, () => live.current && setTimeout(() => live.current && loop(), 400));
  const startCall = () => { live.current = true; setCall(true); loop(); };

  const quickHelp = async (t) => {
    const r = await getNestaAIResponse(t, "help", lang, track, true);
    setLines(r.lines || []); 
  };
  const open = p => { stop(); setPanel(p); };
  const target = SHADOW[shadow.i].filter(w => w !== "/").map(w => w.replace("*", ""));
  const mimic = () => listen(h => {
    const clean = s => s.toLowerCase().replace(/[^a-z' ]/g, "");
    const got = clean(h).split(" "), want = target.map(clean);
    setShadow(s => ({ ...s, score: Math.round(100 * want.filter(w => got.includes(w)).length / want.length) }));
  });

  const handleGoogleSignIn = async () => {
    setAuthBusy(true); setAuthMsg("");
    const { error: e } = await signInWithGoogle();
    if (e) setAuthMsg(e.message || "Could not start Google sign-in.");
    setAuthBusy(false);
  };
  const handleMagicLink = async () => {
    if (!authEmail.trim()) return;
    setAuthBusy(true); setAuthMsg("");
    const { error: e } = await sendMagicLink(authEmail);
    setAuthMsg(e ? (e.message || "Could not send sign-in link.") : "Check your email for the sign-in link.");
    setAuthBusy(false);
  };
  const handleSignOut = async () => {
    await signOutUser();
    setAuthOpen(false);
    setAuthMsg("");
  };

  const authModal = authOpen && (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/40 sm:items-center" onClick={() => setAuthOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label="Account" onClick={e => e.stopPropagation()} className="w-full max-w-sm space-y-3 rounded-t-3xl bg-white p-5 sm:rounded-2xl" style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom, 0px))" }}>
        <button onClick={() => setAuthOpen(false)} aria-label="Close" className="float-right"><X /></button>
        <h2 className="font-bold">{user ? "Your account" : "Sign in to sync progress"}</h2>
        {user ? (
          <div className="space-y-3 text-sm">
            <p className="rounded-xl bg-slate-100 p-3 font-medium">{user.email || user.user_metadata?.full_name || "Signed in"}</p>
            <button onClick={handleSignOut} className={`${btn} flex w-full items-center justify-center gap-2 border border-red-200 text-red-600`}><LogOut size={16} />Sign out</button>
          </div>
        ) : !sbReady ? (
          <p className="text-sm text-slate-500">Cloud sign-in is currently unavailable. Please try again in a moment.</p>
        ) : (
          <div className="space-y-3">
            <button onClick={handleGoogleSignIn} disabled={authBusy} className={`${btn} w-full bg-indigo-950 text-white disabled:opacity-40`}>Continue with Google</button>
            <div className="flex gap-2">
              <input type="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="you@example.com" aria-label="Email address" className="min-w-0 flex-1 rounded-full border border-slate-200 px-4 py-2 text-sm" />
              <button onClick={handleMagicLink} disabled={authBusy || !authEmail.trim()} className={`${btn} border border-slate-200 disabled:opacity-40`}>Send link</button>
            </div>
            {authMsg && <p role="status" className="text-xs text-slate-600">{authMsg}</p>}
          </div>
        )}
      </div>
    </div>
  );

  const header = (
    <header className="flex items-center gap-3 border-b border-slate-200/60 bg-white/80 px-4 py-2">
      <img src={ICON} alt="NESTA" className="h-11 w-11 rounded-xl" style={{ boxShadow: "0 0 18px #7C3AED66" }} />
      <div className="mr-auto leading-tight"><b className="text-lg tracking-wide">NESTA</b><div className="text-xs text-slate-500">BY WEBNEST</div></div>
      <button onClick={() => { setAuthMsg(""); setAuthOpen(true); }} aria-label="Account" className={`rounded-full border border-slate-200 p-2 ${user ? "bg-violet-50 text-violet-700" : "text-slate-600"}`}><User size={18} /></button>
      {track && <button onClick={() => setBell(!bell)} aria-label="Reminders" aria-expanded={bell} className="rounded-full border border-slate-200 p-2 text-violet-700"><Bell size={18} /></button>}
      <GetAppButton />
      {track && <button onClick={() => { stop(); setTrack(""); setLang(""); }} className={`${btn} border border-slate-200`}>{getLang(lang).native}</button>}
    </header>
  );
  const shell = "flex min-h-screen flex-col text-slate-900";
  const style = { background: "#FAFAFC", fontFamily: "'Plus Jakarta Sans',system-ui,sans-serif" };

  if (!lang || !track) return (
    <div className={shell} style={style}>{header}
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col space-y-4 p-4">
        <h1 className="text-2xl font-extrabold">{lang ? "Who is learning?" : "Choose your mother tongue"}</h1>
        {!lang && <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search languages" aria-label="Search languages" className="w-full rounded-full border border-slate-200 px-4 py-2" />}
        <div className={`grid gap-3 ${lang ? "" : "max-h-96 grid-cols-2 overflow-y-auto"}`}>
          {lang ? TRACKS.map(t => <button key={t} onClick={() => setTrack(t)} className={`${card} text-left font-bold`}>{t}</button>)
            : ALL.filter(l => `${l.name} ${l.native}`.toLowerCase().includes(query.toLowerCase())).map(l =>
              <button key={l.k} onClick={() => setLang(l.k)} className={card}><b dir="auto">{l.native}</b><div className="text-xs text-slate-500">{l.name}</div></button>)}
        </div>
      </main>
      {authModal}
    </div>
  );

  const last = msgs[msgs.length - 1];
  const group = GROUPS.find(g => g[2].includes(tab));
  return (
    <div className={shell} style={style}>{header}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3 p-4 pb-14">
        {/* stays mounted so reminders keep running while hidden */}
        <div hidden={!bell}><NotificationManager /></div>
        {group[2].length > 1 && <div className="flex flex-wrap gap-2">{group[2].map(n => <button key={n} onClick={() => { stop(); setTab(n); }} className={`${btn} ${tab === n ? "bg-violet-700 text-white" : "border border-slate-200 bg-white"}`}>{n}</button>)}</div>}
        {tab === "Snap & Speak" && <SnapSpeak lang={lang} track={track} />}
        {tab === "Interview & Viva Lab" && <InterviewLab lang={lang} />}
        {tab === "Practice Rooms" && <Rooms track={track} user={user} />}
        {tab === "Live Interview Copilot" && <Copilot />}
        {tab === "Reply Helper" && <ReplyHelper lang={lang} />}
        {tab === "Roleplay Adventures" && <Roleplay lang={lang} track={track} />}
        {tab === "Voice Diary" && <VoiceDiary lang={lang} user={user} />}
        {tab === "Learn" && <>
        <nav className="grid grid-cols-3 rounded-full bg-slate-100 p-1">
          {MODES.map(([k, n]) => <button key={k} onClick={() => { stop(); setMode(k); }} className={`${btn} ${mode === k ? "bg-white shadow" : "text-slate-500"}`}>{n}</button>)}
        </nav>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="mr-auto flex items-center gap-2"><input type="checkbox" checked={mix} onChange={e => setMix(e.target.checked)} />Mix {getLang(lang).name} + English</label>
          <select value={voice} onChange={e => changeVoice(e.target.value)} aria-label="Voice" className={`${btn} border border-slate-200 bg-white pr-2`}>
            {VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
          <button onClick={() => open("shadow")} className={`${btn} flex gap-1 bg-white border border-slate-200`}><AudioLines size={16} />Shadow practice</button>
          <button onClick={() => open("weak")} className={`${btn} flex gap-1 bg-white border border-slate-200`}><Brain size={16} />My weak spots</button>
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

        {mode === "call" ? (
          <section className="flex flex-col items-center gap-4 py-6 text-center">
            <div className={`h-44 w-44 rounded-full shadow-2xl ${call ? "animate-pulse" : ""}`} style={{ background: grad }} />
            <p className="font-semibold">{!call ? "Start a call with Nesta" : busy ? "Thinking…" : rec ? "Listening…" : "Nesta is speaking…"}</p>
            <button onClick={call ? stop : startCall} className={`${btn} flex gap-2 text-white ${call ? "bg-red-600" : "bg-indigo-950"}`}>{call ? <><PhoneOff size={18} />End call</> : <><Phone size={18} />Start call</>}</button>
            {last && <div className="w-full space-y-2 text-left"><Fix key={msgs.length} said={last.said} r={last.r} /><p>{last.r.reply}</p></div>}
          </section>
        ) : (
          <section className="space-y-3">
            {msgs.map((m, i) => <div key={i} className="space-y-2">
              <div className="ml-auto w-fit max-w-xs rounded-2xl bg-indigo-950 px-4 py-2 text-white">{mode === "voice" && <AudioLines size={16} />}{m.said}</div>
              <Fix said={m.said} r={m.r} />
              <div className="flex w-fit items-center gap-2 rounded-2xl bg-slate-100 px-4 py-2">{m.r.reply}<Say t={m.r.reply} /></div>
            </div>)}
            {busy && <p className="text-sm text-slate-500">Nesta is thinking…</p>}
            {mode === "voice" ? (
              <div className="text-center">
                <div className="flex h-10 items-center justify-center gap-1">{rec && [4,8,6,10,5,9,7,4].map((h, i) => <span key={i} className="w-1.5 animate-pulse rounded-full bg-violet-600" style={{ height: h * 4, animationDelay: `${i * 90}ms` }} />)}</div>
                <button onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); listen(send); }} onPointerUp={() => sr.current?.stop()} onContextMenu={e => e.preventDefault()}
                  onKeyDown={e => e.key === "Enter" && !e.repeat && listen(send)} aria-label="Hold to talk" className="touch-none select-none rounded-full bg-indigo-950 p-6 text-white active:scale-110"><Mic size={28} /></button>
                <p className="mt-2 text-xs text-slate-500">Hold to talk, release to send</p>
              </div>
            ) : (
              <div className="flex gap-2">
                <input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === "Enter" && !busy && !e.nativeEvent.isComposing && send(text)} placeholder="Try: I am agree with you" className="min-w-0 flex-1 rounded-full border border-slate-200 px-4 py-2" />
                <button onClick={() => send(text)} disabled={busy || !text.trim()} aria-label="Send" className={`${btn} bg-indigo-950 text-white disabled:opacity-40`}><Send size={18} /></button>
              </div>
            )}
          </section>
        )}
        </>}
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-slate-200 bg-white" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        {GROUPS.map(([n, Icon, tabs]) => <button key={n} onClick={() => { stop(); setTab(tabs[0]); }} aria-current={group[0] === n ? "page" : undefined} className={`flex flex-col items-center py-2 text-xs font-semibold ${group[0] === n ? "text-violet-700" : "text-slate-500"}`}><Icon size={20} />{n}</button>)}
        <button onClick={() => { stop(); setMenu("list"); }} aria-haspopup="dialog" className="flex flex-col items-center py-2 text-xs font-semibold text-slate-500"><Menu size={20} />Menu</button>
      </nav>

      {menu && <div className="fixed inset-0 z-20 flex items-end justify-center bg-slate-900/40" onClick={() => setMenu("")}>
        <div role="dialog" aria-modal="true" aria-label="Menu" onClick={e => e.stopPropagation()} className="w-full max-w-lg space-y-3 rounded-t-3xl bg-white p-5" style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom, 0px))" }}>
          <button onClick={() => setMenu("")} aria-label="Close" className="float-right"><X /></button>
          <h2 className="font-bold">{menu === "list" ? "Menu" : ""}</h2>
          {menu === "list" ? <div className="space-y-2">
            <button onClick={() => { setMenu(""); setReviewsOpen(true); }} className="flex w-full items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 font-semibold text-slate-900"><Star size={20} className="fill-amber-400 text-amber-400" />Rate &amp; Review NESTA</button>
            <button onClick={() => setMenu("about")} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 p-4 font-semibold"><Info size={20} className="text-violet-700" />About</button>
            {[["terms", "Terms and Conditions"], ["privacy", "Privacy Policy"]].map(([k, n]) => <button key={k} onClick={() => setMenu(k)} className="w-full rounded-2xl border border-slate-200 p-4 text-left font-semibold">{n}</button>)}
            <button onClick={() => { if (menu && window.confirm("Delete all NESTA data saved on this device?")) { stop(); localStorage.clear(); location.reload(); } }} className="w-full rounded-2xl border border-red-200 p-4 text-left font-semibold text-red-600">Delete my data</button></div>
            : menu !== "about" ? <div className="max-h-96 overflow-y-auto"><Doc id={menu} /><button onClick={() => setMenu("list")} className={`${btn} mt-3 border border-slate-200`}>Back</button></div>
            : <div className="space-y-3 text-center">
              <img src={ICON} alt="NESTA" className="mx-auto h-20 w-20 rounded-2xl" />
              <p className="font-bold">NESTA</p>
              <p className="text-sm text-slate-500">Practise spoken English with help in your mother tongue.</p>
              <p className="flex items-center justify-center gap-2 text-xs text-slate-500"><img src={LOGO} alt="WebNest logo" className="h-6 w-8 object-contain" />Powered by Webnest</p>
              <button onClick={() => setMenu("list")} className={`${btn} border border-slate-200`}>Back</button>
            </div>}
        </div>
      </div>}

      <button onClick={() => open("help")} className={`${btn} fixed right-4 flex gap-2 text-white shadow-xl`} style={{ background: grad, bottom: "calc(72px + env(safe-area-inset-bottom, 0px))" }}><Zap size={18} />Quick Help</button>

      {panel && <div className="fixed inset-0 z-20 flex items-end justify-center bg-slate-900/40 sm:items-center">
        <div role="dialog" aria-modal="true" className="max-h-full w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl bg-white p-5">
          <button onClick={() => { stop(); setPanel(null); }} aria-label="Close" className="float-right"><X /></button>
          {panel === "help" && <>
            <h2 className="font-bold">What do you want to say?</h2>
            <textarea value={text} onChange={e => setText(e.target.value)} placeholder={`Type in ${getLang(lang).name}`} dir="auto" className="w-full rounded-xl border border-slate-200 p-3" />
            <button onClick={() => quickHelp(text)} disabled={!text.trim()} className={`${btn} bg-indigo-950 text-white disabled:opacity-40`}>Give me 3 lines</button>
            {lines.map(l => <p key={l} className={`${card} flex justify-between`}>{l}<Say t={l} /></p>)}
          </>}
          {panel === "weak" && <>
            <h2 className="font-bold">My weak spots</h2>
            {!Object.keys(weak).length && <p className="text-sm text-slate-500">Your mistakes appear here as you practise.</p>}
            {Object.entries(weak).sort((a, b) => b[1] - a[1]).filter(([k]) => DRILLS[k]).map(([k, n]) => {
              const [q, good, bad] = DRILLS[k];
              return <div key={k} className={card}><b>{k}</b> <span className="text-sm text-slate-500">missed {n} times</span><p className="my-2">{q}</p>
                {[bad, good].map(o => <button key={o} onClick={() => setAnswer({ ...answer, [k]: o })} className={`${btn} mr-2 border ${answer[k] !== o ? "border-slate-200" : o === good ? "bg-green-100" : "bg-red-100"}`}>{o}</button>)}</div>;
            })}
          </>}
          {panel === "shadow" && <>
            <h2 className="font-bold">Shadow practice</h2>
            <p className="text-xl leading-loose">{SHADOW[shadow.i].map((w, i) => w === "/" ? <span key={i} className="text-orange-500"> | </span> : w[0] === "*" ? <b key={i} className="text-violet-700">{w.slice(1)} </b> : w + " ")}</p>
            <p className="text-xs text-slate-500">Stress the bold words. Pause at the line.</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => speak(target.join(" "))} className={`${btn} border`}>Listen</button>
              <button onClick={mimic} className={`${btn} bg-indigo-950 text-white`}>{rec ? "Listening…" : "Record"}</button>
              <button onClick={() => { stop(); setShadow({ i: (shadow.i + 1) % SHADOW.length, score: null }); }} className={`${btn} border`}>Next sentence</button>
            </div>
            {shadow.score !== null && <p className="font-bold">Word match: {shadow.score}%</p>}
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          </>}
        </div>
      </div>}
      {reviewsOpen && <ReviewsModal user={user} onClose={() => setReviewsOpen(false)} />}
      {authModal}
    </div>
  );
}
