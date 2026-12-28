import React, { useState, useRef, useEffect } from "react";
import { Mic, Square, Zap, Minimize2, Maximize2 } from "lucide-react";

/* GEMINI: api/interview.js calls a low-latency Flash model. gemini-2.5-flash is deprecated,
   so the default is gemini-3.5-flash-lite (override with GEMINI_FAST_MODEL). The key stays on the server. */
async function generateLiveInterviewAnswer(interviewerQuestion, jobRole, resumeContext, nativeLanguage) {
  try {
    const res = await fetch("/api/interview", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: interviewerQuestion, role: jobRole, resume: resumeContext, language: nativeLanguage }), signal: AbortSignal.timeout(8000) });
    if (res.ok) return await res.json();
  } catch { /* demo below */ }
  const role = jobRole || "this role", skills = resumeContext.slice(0, 120) || "[your key skills]";
  const found = BANK.find(b => b.match.test(interviewerQuestion)) || BANK[BANK.length - 1];
  return { demo: true, points: found.points, answer: found.answer.replace("{role}", role).replace("{skills}", skills), tip: TIPS[nativeLanguage][found.type] };
}

const BANK = [
  { match: /yourself|introduce|background/i, type: 0, points: ["Say your **current position** in one line", "Name **two skills** that fit the job", "End with **why this role**"],
    answer: "I am interested in the {role} position. My main strengths are: {skills}. I enjoy learning quickly and working with others, and I would like to use these strengths here." },
  { match: /strength|hire you/i, type: 0, points: ["Pick **one strength**", "Give a **real example**", "Link it to **their need**"],
    answer: "One strength I can bring to the {role} position comes from these skills: {skills}. I like to understand the problem first and then act. I believe that would help your team." },
  { match: /weakness/i, type: 1, points: ["Name a **real, small** weakness", "Show the **step you are taking**", "Mention **progress**"],
    answer: "I sometimes spend too long checking small details. I now set a time limit for each task and ask for feedback earlier. This is helping me deliver on time." },
  { match: /conflict|challenge|difficult|angry|pressure/i, type: 1, points: ["Describe the **situation** briefly", "Explain **your action**", "Share the **result**"],
    answer: "In a difficult situation, I first listen calmly and confirm the problem. Then I agree on a next step and follow up. That approach keeps trust while the issue gets solved." },
  { match: /explain|what is|difference|how (do|does|would)/i, type: 2, points: ["Give a **one-line definition**", "Add **one example**", "Say a **trade-off**"],
    answer: "Let me start with a simple definition, then give an example. After that, I will explain when I would use it and what the trade-off is." },
  { match: /.*/, type: 1, points: ["**Repeat** the question in your words", "Give **one clear point**", "Support it with an **example**"],
    answer: "That is a good question. Let me take a moment to think about it. My main point is this, and I can share an example from my own experience." },
];
const TIPS = { // [background, behaviour, technical]
  Tamil: ["உங்கள் திறமைகள் இந்த வேலைக்குப் பொருந்துகிறதா என்று பார்க்கிறார்கள்.", "சிக்கலை நீங்கள் எப்படிக் கையாளுகிறீர்கள் என்று பார்க்கிறார்கள்.", "அடிப்படைப் புரிதலும் தெளிவாக விளக்கும் திறனும் சோதிக்கப்படுகிறது."],
  Malayalam: ["നിങ്ങളുടെ കഴിവുകൾ ഈ ജോലിക്ക് ചേരുമോ എന്ന് നോക്കുന്നു.", "പ്രശ്നങ്ങൾ എങ്ങനെ കൈകാര്യം ചെയ്യുന്നു എന്ന് നോക്കുന്നു.", "അടിസ്ഥാന അറിവും വ്യക്തമായി വിശദീകരിക്കാനുള്ള കഴിവും പരിശോധിക്കുന്നു."],
  Telugu: ["మీ నైపుణ్యాలు ఈ ఉద్యోగానికి సరిపోతాయా అని చూస్తున్నారు.", "సమస్యలను ఎలా ఎదుర్కొంటారో చూస్తున్నారు.", "ప్రాథమిక అవగాహన, స్పష్టంగా వివరించే నైపుణ్యం పరీక్షిస్తున్నారు."],
  Hindi: ["वे देख रहे हैं कि आपके कौशल इस नौकरी से मेल खाते हैं या नहीं।", "वे देख रहे हैं कि आप समस्या को कैसे संभालते हैं।", "आपकी बुनियादी समझ और साफ़ समझाने की क्षमता परखी जा रही है।"],
  Marathi: ["तुमची कौशल्ये या कामाला जुळतात का ते पाहत आहेत.", "तुम्ही अडचण कशी हाताळता ते पाहत आहेत.", "तुमची मूलभूत समज आणि स्पष्ट समजावण्याची क्षमता तपासत आहेत."],
};
const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2";
const btn = "flex items-center justify-center gap-2 rounded-full px-4 py-2 font-semibold active:scale-95 disabled:opacity-40";
const grad = "linear-gradient(135deg,#06B6D4,#7C3AED,#F97316)";
const bold = s => s.split("**").map((x, i) => i % 2 ? <b key={i} className="text-violet-700">{x}</b> : x);

export default function Copilot() {
  const [role, setRole] = useState(""), [resume, setResume] = useState(""), [language, setLanguage] = useState("Tamil");
  const [q, setQ] = useState(""), [out, setOut] = useState(null), [on, setOn] = useState(false), [busy, setBusy] = useState(false), [small, setSmall] = useState(false), [err, setErr] = useState("");
  const sr = useRef(null), want = useRef(false), latest = useRef(0), skip = useRef(0), count = useRef(0);

  const stop = () => { want.current = false; sr.current?.abort(); setOn(false); };
  useEffect(() => stop, []);

  const start = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return setErr("Voice is not supported here. Type the question instead.");
    const r = new SR(); sr.current = r; r.lang = "en-IN"; r.continuous = true; r.interimResults = true;
    r.onresult = e => {
      count.current = e.results.length;
      const heard = [...e.results].slice(skip.current).map(x => x[0].transcript).join(" ").trim();
      if (heard) setQ(heard);
    };
    r.onerror = e => { if (!["no-speech", "aborted"].includes(e.error)) { want.current = false; setErr("Listening stopped. Check the microphone and connection."); } };
    r.onend = () => { // browsers end long sessions, so restart while the toggle is on
      skip.current = 0; count.current = 0;
      if (want.current) setTimeout(() => { if (want.current && sr.current === r) r.start(); }, 250); else setOn(false);
    };
    want.current = true; skip.current = 0; setErr(""); setOn(true); r.start();
  };
  const generate = async () => {
    const id = ++latest.current; skip.current = count.current; setBusy(true);
    const r = await generateLiveInterviewAnswer(q, role, resume, language);
    if (id === latest.current) { setOut(r); setBusy(false); }
  };

  return (
    <section className={small ? "fixed right-2 top-2 z-30 w-80 max-w-full space-y-2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl" : "space-y-3"} style={small ? { maxHeight: "95vh" } : undefined}>
      {!small && <div className="grid gap-2 sm:grid-cols-2">
        <input value={role} onChange={e => setRole(e.target.value)} aria-label="Job role" placeholder="Job role, e.g. Frontend Developer" className={input} />
        <select value={language} onChange={e => setLanguage(e.target.value)} aria-label="Hint language" className={input}>{Object.keys(TIPS).map(l => <option key={l}>{l}</option>)}</select>
        <textarea value={resume} onChange={e => setResume(e.target.value)} aria-label="Resume highlights" placeholder="Resume highlights and skills (optional)" className={`${input} sm:col-span-2`} />
      </div>}
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={on ? stop : start} className={`${btn} ${on ? "bg-red-600" : "bg-indigo-950"} text-white`}>{on ? <Square size={16} /> : <Mic size={16} />}{on ? "Stop" : "Start Copilot Listening"}</button>
        {on && <span className="flex items-center gap-1" aria-label="Listening">{[12, 24, 16, 28, 14].map((h, i) => <i key={i} className="w-1 animate-pulse rounded-full" style={{ height: h, background: grad, animationDelay: `${i * 120}ms` }} />)}</span>}
        <button onClick={() => setSmall(!small)} className={`${btn} ml-auto border border-slate-200`}>{small ? <Maximize2 size={16} /> : <Minimize2 size={16} />}{small ? "Full view" : "Compact Teleprompter View"}</button>
      </div>
      {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      <textarea value={q} onChange={e => setQ(e.target.value)} aria-label="Interviewer question" placeholder="The interviewer’s question appears here. You can also type it." className={`${input} font-semibold`} />
      <button onClick={generate} disabled={!q.trim()} className={`${btn} w-full text-white`} style={{ background: grad }}><Zap size={16} />{busy ? "Generating…" : "Generate Answer Now"}</button>
      {out && <div className={`space-y-3 rounded-2xl border border-slate-200/60 bg-white/80 p-4 backdrop-blur-md ${busy ? "opacity-40" : ""}`}>
        {out.demo && <p className="text-xs text-orange-600">Demo answer. Check it is true for you before you say it.</p>}
        <h2 className="text-sm font-bold text-slate-500">Smart talking points</h2>
        <ul className={`list-disc space-y-2 pl-5 ${small ? "text-lg" : "text-2xl"}`}>{out.points.map(p => <li key={p}>{bold(p)}</li>)}</ul>
        <h2 className="text-sm font-bold text-slate-500">Ready-to-speak answer</h2>
        <p className={`leading-relaxed ${small ? "text-base" : "text-xl"}`}>{out.answer}</p>
        <p className="rounded-2xl bg-violet-50 px-4 py-2 text-sm" dir="auto">{out.tip}</p>
      </div>}
    </section>
  );
}
