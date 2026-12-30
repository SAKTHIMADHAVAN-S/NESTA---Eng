import React, { useState, useRef, useEffect } from "react";
import { Copy, Volume2, Mic, Square, Send } from "lucide-react";
import { getSupabase, fetchDiaryEntries, insertDiaryEntry } from "./supabase.js";
import { speakNatural, stopSpeaking } from "./voice.js";

const card = "rounded-2xl border border-slate-200/60 bg-white/80 backdrop-blur-md p-4 space-y-2";
const btn = "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold active:scale-95 disabled:opacity-40";
const solid = `${btn} bg-indigo-950 text-white`;
const field = "w-full rounded-xl border border-slate-200 bg-white p-3";
const grad = "linear-gradient(135deg,#06B6D4,#7C3AED,#F97316)";
const speak = (t) => speakNatural(t);
const local = (m, l) => m[l] || "Demo mode: this appears in your language once Gemini is connected.";
const MEANING = { ta: "அனுப்பியவர் கூட்டத்தில் கலந்துகொள்ள முடியுமா என்று உறுதி செய்யக் கேட்கிறார்.", ml: "മീറ്റിംഗിൽ പങ്കെടുക്കാൻ കഴിയുമോ എന്ന് ഉറപ്പിക്കാൻ ആവശ്യപ്പെടുന്നു.", te: "మీరు సమావేశానికి రాగలరా అని నిర్ధారించమని అడుగుతున్నారు.", hi: "भेजने वाला पूछ रहा है कि क्या आप मीटिंग में आ सकते हैं।", mr: "तुम्ही बैठकीला येऊ शकता का, हे कळवायला सांगत आहेत." };
const HINT = { ta: "ஒரு முழு வாக்கியத்தில் பதில் சொல்லுங்கள். இப்படித் தொடங்கலாம்:", ml: "ഒരു പൂർണ്ണ വാക്യത്തിൽ മറുപടി പറയൂ. ഇങ്ങനെ തുടങ്ങാം:", te: "పూర్తి వాక్యంలో జవాబు చెప్పండి. ఇలా మొదలుపెట్టవచ్చు:", hi: "पूरे वाक्य में जवाब दीजिए। ऐसे शुरू कर सकते हैं:", mr: "पूर्ण वाक्यात उत्तर द्या. अशी सुरुवात करा:" };

async function assist(body) { // Gemini via api/assist.js; returns null so the demo can take over
  try {
    const r = await fetch("/api/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
    if (r.ok) return await r.json();
  } catch { /* offline or no backend */ }
  return null;
}

function useVoice(onText) {
  const [on, setOn] = useState(false), [err, setErr] = useState("");
  const sr = useRef(null), want = useRef(false);
  const stop = () => { want.current = false; sr.current?.stop(); };
  const start = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setErr("Voice is not supported here. Type instead."); return false; }
    stopSpeaking();
    const r = new SR(); sr.current = r; r.lang = "en-IN"; r.continuous = true;
    r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim()); };
    r.onerror = e => { if (!["no-speech", "aborted"].includes(e.error)) { want.current = false; setErr("Microphone stopped. Check permission and connection."); } };
    r.onend = () => { if (want.current) setTimeout(() => want.current && r.start(), 250); else setOn(false); };
    want.current = true; setErr(""); setOn(true); r.start(); return true;
  };
  useEffect(() => () => { want.current = false; sr.current?.abort(); }, []);
  return { on, err, start, stop };
}
const add = set => t => set(x => `${x} ${t}`.trim());

export function ReplyHelper({ lang }) {
  const [text, setText] = useState(""), [image, setImage] = useState(""), [out, setOut] = useState(null), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const upload = e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 3e6) return setNote("Choose a screenshot under 3 MB.");
    const r = new FileReader(); r.onload = () => { setImage(r.result); setOut(null); setNote(""); }; r.readAsDataURL(f);
  };
  const run = async () => {
    setBusy(true);
    const r = await assist({ kind: "reply", text, image, language: lang });
    setOut(r || { demo: true, meaning: local(MEANING, lang), replies: ["Sure, I will be there. Thank you.", "Thank you for the update. I confirm that I will attend the meeting.", "Sounds good! See you there."] });
    setBusy(false);
  };
  const copy = async t => { try { await navigator.clipboard.writeText(t); setNote("Copied."); } catch { setNote("Copy failed. Select the text instead."); } };
  return <section className="space-y-3">
    <textarea value={text} onChange={e => { setText(e.target.value); setOut(null); }} aria-label="Received message" placeholder="Paste the message or email you received" className={`${field} h-28`} />
    <label className="block text-sm">Or upload a chat screenshot <input type="file" accept="image/*" onChange={upload} /></label>
    {image && <img src={image} alt="Screenshot" className="max-h-48 rounded-xl" />}
    <button onClick={run} disabled={busy || (!text.trim() && !image)} className={solid}>{busy ? "Reading…" : "Help me reply"}</button>
    {note && <p role="status" className="text-sm">{note}</p>}
    {out && <div className={card}>
      {out.demo && <p className="text-xs text-orange-600">Sample about a meeting, not based on your message. Do not send without checking.</p>}
      <p dir="auto">{out.meaning}</p>
      {out.replies.map((r, i) => <div key={i} className="rounded-xl bg-slate-100 p-3"><b className="text-sm">{["Short & Polite", "Professional", "Friendly"][i]}</b><p>{r}</p>
        <div className="flex gap-3 text-violet-700"><button onClick={() => copy(r)} aria-label="Copy"><Copy size={18} /></button><button onClick={() => speak(r)} aria-label="Listen"><Volume2 size={18} /></button></div></div>)}
    </div>}
  </section>;
}

const STORIES = [
  ["Airport Immigration Check", "", ["Good morning. What is the purpose of your visit?", "How long will you stay?", "Where will you be staying?"], "I am visiting for"],
  ["The New Classmate", "School", ["Hi, I am new here. What is your name?", "Which subject do you like, and why?", "Can you show me the library?"], "My name is"],
  ["Pitching Your Startup Idea", "College", ["You have my attention. What problem do you solve?", "Who will pay for it?", "Why is your team the right one?"], "Our idea helps"],
  ["First Day at a New Office", "Working", ["Welcome! Tell the team about yourself.", "What did you do in your last role?", "How can we help you settle in?"], "I am happy to join"],
];
export function Roleplay({ lang, track }) {
  const [story, setStory] = useState(null), [step, setStep] = useState(0), [log, setLog] = useState([]), [text, setText] = useState(""), [hint, setHint] = useState(false), [busy, setBusy] = useState(false);
  const v = useVoice(add(setText)), run = useRef(0);
  const open = s => { run.current++; setStory(s); setStep(0); setHint(false); setText(""); setBusy(false); setLog(s ? [s[2][0]] : []); v.stop(); if (s) speak(s[2][0]); };
  const reply = async () => {
    const id = run.current, said = text.trim(); v.stop(); setBusy(true);
    const r = await assist({ kind: "roleplay", text: said, scene: story[0], history: log, language: lang });
    if (id !== run.current) return;
    const stuck = !r && said.split(/\s+/).length < 4; // demo branching: short answers get a retry
    const next = r ? r.line : stuck ? `Try a full sentence starting with "${story[3]}..." so you can practise clearly.` : story[2][step + 1] || "Wonderful. That completes this scene!";
    if (!r && !stuck) setStep(step + 1);
    setHint(r ? r.hint || false : stuck); setLog(l => [...l, `You: ${said}`, next]); setText(""); setBusy(false); speak(next);
  };
  if (!story) return <section className="grid gap-3 sm:grid-cols-2">{STORIES.filter(s => track.startsWith(s[1])).map(s => <button key={s[0]} onClick={() => open(s)} className={`${card} text-left font-bold`}>{s[0]}</button>)}</section>;
  return <section className="space-y-3">
    <button onClick={() => open(null)} className={`${btn} border`}>All scenes</button><h2 className="font-bold">{story[0]}</h2>
    {log.map((l, i) => <p key={i} className={`rounded-2xl p-3 ${l.startsWith("You:") ? "bg-indigo-950 text-white" : "bg-slate-100"}`}>{l}</p>)}
    {hint && <p className="rounded-2xl bg-violet-50 p-3 text-sm" dir="auto">{typeof hint === "string" ? hint : <>{local(HINT, lang)} <b>“{story[3]}…”</b></>}</p>}
    {step < 3 && <><textarea value={text} onChange={e => setText(e.target.value)} aria-label="Your line" className={field} placeholder="Speak or type your line" />
      {v.err && <p role="alert" className="text-sm text-red-600">{v.err}</p>}
      <div className="flex gap-2"><button onClick={v.on ? v.stop : v.start} className={`${btn} border`}>{v.on ? <Square size={16} /> : <Mic size={16} />}{v.on ? "Stop" : "Speak"}</button>
        <button onClick={() => setHint(true)} className={`${btn} border`}>I am stuck</button>
        <button onClick={reply} disabled={busy || !text.trim()} className={solid}><Send size={16} />Reply</button></div></>}
  </section>;
}

const loadDiary = () => { try { return JSON.parse(localStorage.getItem("nesta-diary")) || []; } catch { return []; } };
const tidy = s => { const t = s.replace(/\b(um+|uh+)\b/gi, "").replace(/\bi am agree\b/gi, "I agree").replace(/\bdidn't went\b/gi, "didn't go").replace(/\bi\b/g, "I").replace(/\s+/g, " ").trim(); return t && t[0].toUpperCase() + t.slice(1).replace(/([^.!?])$/, "$1."); };
export function VoiceDiary({ lang, user }) {
  const [raw, setRaw] = useState(""), [left, setLeft] = useState(60), [entries, setEntries] = useState(loadDiary), [busy, setBusy] = useState(false);
  const v = useVoice(add(setRaw));
  useEffect(() => {
    if (!user) return;
    let active = true;
    let channel = null;
    (async () => {
      const remote = await fetchDiaryEntries(user.id);
      if (active && remote) setEntries(remote);
      const sb = await getSupabase();
      if (!active || !sb) return;
      channel = sb
        .channel(`diary:${user.id}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "diary_entries", filter: `user_id=eq.${user.id}` }, (payload) => {
          const row = payload.new;
          if (!row) return;
          const mapped = { id: row.id, date: row.date_label, raw: row.raw, polished: row.polished, demo: row.demo };
          setEntries((prev) => prev.some((e) => e.id && e.id === mapped.id) ? prev : [mapped, ...prev].slice(0, 30));
        })
        .subscribe();
    })();
    return () => { active = false; if (channel) getSupabase().then((sb) => sb?.removeChannel(channel)); };
  }, [user]);
  useEffect(() => {
    if (!v.on) return;
    const end = Date.now() + left * 1000;
    const id = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); setLeft(s); if (!s) v.stop(); }, 250);
    return () => clearInterval(id);
  }, [v.on]);
  const save = async () => {
    setBusy(true);
    const r = await assist({ kind: "journal", text: raw, language: lang });
    const entry = { date: new Date().toLocaleDateString("en-IN"), raw, polished: r?.polished || tidy(raw), demo: !r };
    const saved = user ? await insertDiaryEntry(user.id, entry) : null;
    const next = saved || entry;
    const list = [next, ...entries.filter((e) => !next.id || e.id !== next.id)].slice(0, 30);
    setEntries(list); try { localStorage.setItem("nesta-diary", JSON.stringify(list)); } catch { /* storage blocked */ }
    setRaw(""); setLeft(60); setBusy(false);
  };
  return <section className="space-y-3">
    <div className={`${card} text-center`}><h2 className="font-bold">1-Minute Voice Diary</h2><p className="text-4xl font-extrabold">{left}s</p>
      <div className="flex h-10 items-center justify-center gap-1">{v.on && [14, 28, 18, 36, 22, 30, 16].map((h, i) => <i key={i} className="w-1.5 animate-pulse rounded-full" style={{ height: h, background: grad, animationDelay: `${i * 100}ms` }} />)}</div>
      <button onClick={v.on ? v.stop : v.start} disabled={!left && !v.on} className={`${solid} mx-auto`}>{v.on ? "Stop" : "Start speaking"}</button></div>
    {v.err && <p role="alert" className="text-sm text-red-600">{v.err}</p>}
    <textarea value={raw} onChange={e => setRaw(e.target.value)} aria-label="Transcript" placeholder="Your words appear here" className={`${field} h-28`} />
    <div className="flex gap-2"><button onClick={save} disabled={!raw.trim() || v.on || busy} className={solid}>{busy ? "Polishing…" : "Polish and save"}</button><button onClick={() => { setRaw(""); setLeft(60); }} disabled={v.on} className={`${btn} border`}>Reset</button></div>
    <p className="text-sm text-slate-500">Last 30 entries: {entries.length} saved</p>
    {entries.map((e, i) => <div key={i} className={card}><b>{e.date}</b><p className="text-sm text-slate-500">{e.raw.split(/\s+/).length} words. Before: {e.raw}</p><p><b>After:</b> {e.polished}</p>{e.demo && <p className="text-xs text-orange-600">Demo: basic cleanup only</p>}</div>)}
  </section>;
}
