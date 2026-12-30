import React, { useState, useRef, useEffect } from "react";
import { Camera, Upload, Mic, MicOff, Hand, Volume2, Sparkles, Send } from "lucide-react";
import { getSupabase } from "./supabase.js";
import { speakNatural, stopSpeaking } from "./voice.js";

const card = "rounded-2xl border border-slate-200/60 bg-white/80 backdrop-blur-md p-4";
const btn = "rounded-full px-4 py-2 text-sm font-semibold active:scale-95 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-cyan-500";
const solid = `${btn} bg-indigo-950 text-white`;
const grad = "linear-gradient(135deg,#06B6D4,#7C3AED,#F97316)";
const speak = (t) => speakNatural(t);
const Line = ({ t }) => <p className="flex justify-between gap-2">{t}<button onClick={() => speak(t)} aria-label="Play"><Volume2 size={18} className="text-violet-700" /></button></p>;
const pick = (map, lang) => map[lang] || "Demo mode: this note appears in your language once Gemini is connected.";
const EXPLAIN = { ta: "தினமும் பயன்படும் வாக்கியங்கள். சத்தமாகச் சொல்லிப் பழகுங்கள்.", ml: "ദിവസവും ഉപയോഗിക്കുന്ന വാക്യങ്ങൾ. ഉറക്കെ പറഞ്ഞു പരിശീലിക്കൂ.", te: "రోజూ వాడే వాక్యాలు. గట్టిగా పలికి సాధన చేయండి.", hi: "रोज़ काम आने वाले वाक्य। इन्हें ज़ोर से बोलकर अभ्यास करें।", mr: "रोज वापरली जाणारी वाक्ये. मोठ्याने बोलून सराव करा." };
const SUMMARY = { ta: "இது ஒரு கூட்ட நேர மாற்ற அறிவிப்பு. வெள்ளிக்கிழமைக்குள் பதில் அனுப்ப வேண்டும்.", ml: "ഇത് മീറ്റിംഗ് സമയം മാറ്റിയ അറിയിപ്പാണ്. വെള്ളിയാഴ്ചയ്ക്കകം മറുപടി നൽകണം.", te: "ఇది సమావేశ సమయం మారిన నోటీసు. శుక్రవారంలోగా జవాబు ఇవ్వాలి.", hi: "यह मीटिंग का समय बदलने की सूचना है। शुक्रवार तक जवाब देना है।", mr: "ही बैठकीची वेळ बदलल्याची सूचना आहे. शुक्रवारपर्यंत उत्तर द्यायचे आहे." };
const COACH = { ta: "ஒரு உண்மையான உதாரணத்தையும் அதன் முடிவையும் சேர்த்துச் சொல்லுங்கள்.", ml: "ഒരു യഥാർത്ഥ ഉദാഹരണവും അതിന്റെ ഫലവും ചേർക്കൂ.", te: "ఒక నిజమైన ఉదాహరణను, దాని ఫలితాన్ని చేర్చండి.", hi: "एक असली उदाहरण और उसका नतीजा भी बताइए।", mr: "एक खरे उदाहरण आणि त्याचा परिणामही सांगा." };

/* ---------- Snap & Speak ---------- */
async function analyzeImageWithNestaVision(base64Image, nativeLanguage, userCategory) {
  try { // Gemini Vision via api/vision.js (key stays on the server)
    const res = await fetch("/api/vision", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: base64Image, language: nativeLanguage, category: userCategory }), signal: AbortSignal.timeout(30000) });
    if (res.ok) return await res.json();
  } catch { /* use sample */ }
  await new Promise(r => setTimeout(r, 1800));
  return userCategory.startsWith("School")
    ? { demo: true, words: ["Book", "Pencil", "Bottle"], note: pick(EXPLAIN, nativeLanguage), lines: ["This is my book.", "May I borrow your pencil?", "I fill my bottle every morning."] }
    : { demo: true, words: [], note: pick(SUMMARY, nativeLanguage), lines: ["Thank you for letting me know.", "I will reply by Friday.", "Could you please confirm the new time?"] };
}

export function SnapSpeak({ lang, track }) {
  const [img, setImg] = useState(""), [out, setOut] = useState(null), [busy, setBusy] = useState(false), [cam, setCam] = useState(false), [err, setErr] = useState("");
  const video = useRef(null), stream = useRef(null), alive = useRef(true);
  const stopCam = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; setCam(false); };
  useEffect(() => { alive.current = true; return () => { alive.current = false; stopCam(); }; }, []);
  useEffect(() => { if (cam && video.current) video.current.srcObject = stream.current; }, [cam]);
  const openCam = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
      if (!alive.current) return s.getTracks().forEach(t => t.stop());
      stream.current = s; setImg(""); setOut(null); setErr(""); setCam(true);
    } catch { setErr("Camera unavailable. Allow access or upload a photo."); }
  };
  const process = async (source, w, h) => {
    if (!w) return;
    const k = Math.min(1, 1024 / Math.max(w, h)), c = document.createElement("canvas");
    c.width = w * k; c.height = h * k; c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
    const data = c.toDataURL("image/jpeg", 0.8);
    stopCam(); setImg(data); setOut(null); setBusy(true);
    const r = await analyzeImageWithNestaVision(data, lang, track);
    if (alive.current) { setOut(r); setBusy(false); }
  };
  const upload = e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    const i = new Image(), url = URL.createObjectURL(f);
    i.onload = () => { process(i, i.width, i.height); URL.revokeObjectURL(url); };
    i.onerror = () => setErr("That file is not a readable image."); i.src = url;
  };
  return <section className="space-y-3">
    <div className="flex gap-2">
      <button onClick={openCam} disabled={busy} className={`${solid} flex gap-2`}><Camera size={18} />Open camera</button>
      <label className={`${btn} flex cursor-pointer gap-2 border bg-white`}><Upload size={18} />Upload photo<input type="file" accept="image/*" onChange={upload} disabled={busy} className="sr-only" /></label>
    </div>
    {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
    {cam && <><video ref={video} autoPlay playsInline muted className="w-full rounded-2xl" /><button onClick={() => process(video.current, video.current.videoWidth, video.current.videoHeight)} className={solid}>Capture</button></>}
    {img && <div className="relative overflow-hidden rounded-2xl"><img src={img} alt="Your capture" className="w-full" />{busy && <div className="laser" style={{ background: grad }} />}</div>}
    {out && <div className={`${card} space-y-2`}>
      <h2 className="font-bold">Vision insight</h2>
      {out.demo && <p className="text-xs text-orange-600">Sample result, not read from your photo. Connect Gemini for real analysis.</p>}
      <div className="flex gap-2">{out.words?.map(w => <button key={w} onClick={() => speak(w)} className={`${btn} border`}>{w} 🔊</button>)}</div>
      <p dir="auto">{out.note}</p>{out.lines.map(l => <Line key={l} t={l} />)}
    </div>}
  </section>;
}

/* ---------- Interview & Viva Lab ---------- */
const ROLES = {
  "HR Self-Introduction": ["Tell me about yourself.", "What is your greatest strength?", "Describe a challenge you faced.", "Why should we hire you?", "Where do you see yourself in five years?"],
  "Tech/Core Viva": ["Which subject do you know best?", "Explain one key concept from it.", "Where is it used in real life?", "Describe your project.", "What would you improve in it?"],
  "Salary & Offer Discussion": ["How do you feel about our offer?", "What salary do you expect?", "Why is that figure fair?", "Which benefits matter to you?", "When can you join?"],
  "Client Meeting": ["Please introduce yourself and your team.", "What problem can you solve for us?", "What is your timeline?", "The cost seems high. Why?", "What are the next steps?"],
};
const PRO = ["Start with your main point in one clear sentence.", "Name one strength and prove it with an example.", "Explain the situation, your action, then the result.", "Connect your skills to what they need.", "End with a clear, realistic goal or next step."];
const FILLERS = ["um+", "uh+", "like", "actually", "you know"];

export function InterviewLab({ lang }) {
  const [role, setRole] = useState(""), [answers, setAnswers] = useState([]), [text, setText] = useState(""), [rec, setRec] = useState(false), [err, setErr] = useState("");
  const sr = useRef(null), qs = ROLES[role], n = answers.length;
  useEffect(() => { if (role && n < 5) speak(ROLES[role][n]); return () => { sr.current?.abort(); stopSpeaking(); }; }, [role, n]);
  const mic = () => {
    if (rec) return sr.current.stop();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return setErr("Voice is not supported here. Type your answer.");
    stopSpeaking();
    const r = new SR(); sr.current = r; r.lang = "en-IN"; r.continuous = true;
    let base = text;
    r.onresult = e => setText(`${base} ${[...e.results].map(x => x[0].transcript).join(" ")}`.trim());
    r.onerror = e => e.error !== "aborted" && setErr("Could not hear you. Check the microphone.");
    r.onend = () => setRec(false);
    setErr(""); setRec(true); r.start();
  };
  const next = () => { sr.current?.abort(); setAnswers([...answers, text.trim()]); setText(""); };

  if (!role) return <section className="grid gap-3 sm:grid-cols-2">{Object.keys(ROLES).map(r => <button key={r} onClick={() => setRole(r)} className={`${card} text-left font-bold`}>{r}</button>)}</section>;
  if (n < 5) return <section className={`${card} space-y-3`}>
    <p className="text-sm text-slate-500">Question {n + 1} of 5</p><Line t={qs[n]} />
    <textarea value={text} onChange={e => setText(e.target.value)} aria-label="Your answer" placeholder="Speak or type your answer" className="h-28 w-full rounded-xl border border-slate-200 p-3" />
    {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
    <div className="flex gap-2"><button onClick={mic} className={`${btn} border`}>{rec ? "Stop" : "Speak"}</button><button onClick={next} disabled={!text.trim()} className={solid}>{n === 4 ? "See scorecard" : "Next question"}</button></div>
  </section>;

  const all = answers.join(" ").toLowerCase();
  const counts = FILLERS.map(f => [f.replace("+", ""), (all.match(new RegExp(`\\b${f}\\b`, "g")) || []).length]);
  const score = Math.max(0, Math.min(100, Math.round(all.split(/\s+/).length / 5 * 100 / 20) - counts.reduce((a, c) => a + c[1], 0) * 3));
  return <section className="space-y-3">
    <div className={`${card} text-center`}>
      <div className="mx-auto grid h-32 w-32 place-items-center rounded-full" style={{ background: `conic-gradient(#7C3AED ${score * 3.6}deg,#E2E8F0 0)` }}><b className="grid h-24 w-24 place-items-center rounded-full bg-white text-2xl">{score}%</b></div>
      <p className="mt-2 font-bold">Fluency & confidence</p><p className="text-xs text-slate-500">Practice estimate from answer length and filler words</p>
      <p className="mt-3 text-sm">{counts.map(([w, c]) => `${w}: ${c}`).join("   ")}</p>
    </div>
    {answers.map((a, i) => <div key={i} className={card}><b>{qs[i]}</b>
      <div className="mt-2 grid gap-2 sm:grid-cols-2"><div className="rounded-xl bg-slate-100 p-3"><b>Your answer</b><p>{a}</p></div>
        <div className="rounded-xl bg-violet-50 p-3"><b>Executive Pro structure</b><Line t={PRO[i]} /></div></div>
      <p className="mt-2 text-sm" dir="auto">{pick(COACH, lang)}</p></div>)}
    <button onClick={() => { setRole(""); setAnswers([]); }} className={solid}>New interview</button>
  </section>;
}

/* ---------- Practice Rooms ---------- */
// FIREBASE + WebRTC: use Realtime Database for presence and signalling (offer/answer/ICE); add a TURN server.
async function joinPracticeRoom(roomId) { return { roomId, peers: ["Priya", "Arun", "Meera"] }; } // mock
function sendAudioStream(stream) { /* stream?.getTracks().forEach(t => peerConnection.addTrack(t, stream)) */ }
const ROOMS = [["Daily Casual Chat: Beginners", "School"], ["Story Circle", "School"], ["Placement GD Practice", "College"], ["Campus Small Talk", "College"], ["Client Call Rehearsal", "Working"], ["Coffee Break English", "Working"]];
const PROMPTS = ["What made you smile this week?", "Do you agree? Tell the group why.", "Ask the person on your left a question."];

export function Rooms({ track, user }) {
  const [room, setRoom] = useState(null), [muted, setMuted] = useState(true), [hand, setHand] = useState(false), [t, setT] = useState(0);
  const [liveMode, setLiveMode] = useState(false), [members, setMembers] = useState([]), [chat, setChat] = useState([]), [draft, setDraft] = useState("");
  const chanRef = useRef(null);
  const meName = (user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Guest").slice(0, 24);
  const myKeyRef = useRef(user?.id || `guest-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    if (!room) return;
    const id = setInterval(() => setT(x => x + 1), 1000);
    return () => clearInterval(id);
  }, [room]);

  useEffect(() => {
    if (!room) return;
    let active = true;
    let ch = null;
    (async () => {
      const sb = await getSupabase();
      if (!active || !sb) { setLiveMode(false); return; }
      const slug = room.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      ch = sb.channel(`nesta-room:${slug}`, { config: { presence: { key: myKeyRef.current } } });
      chanRef.current = ch;
      ch.on("presence", { event: "sync" }, () => {
        const state = ch.presenceState();
        const list = Object.entries(state).map(([key, metas]) => ({ key, ...(metas[0] || {}) }));
        if (active) setMembers(list);
      });
      ch.on("broadcast", { event: "msg" }, ({ payload }) => {
        if (active && payload?.text) setChat(prev => [...prev.slice(-29), payload]);
      });
      ch.subscribe(async (status) => {
        if (status === "SUBSCRIBED" && active) {
          setLiveMode(true);
          await ch.track({ name: meName, hand: false, muted: true });
        }
      });
    })();
    return () => {
      active = false;
      chanRef.current = null;
      if (ch) getSupabase().then(sb => sb?.removeChannel(ch));
      setLiveMode(false);
      setMembers([]);
      setChat([]);
    };
  }, [room, meName]);

  useEffect(() => {
    if (liveMode && chanRef.current) {
      chanRef.current.track({ name: meName, hand, muted }).catch(() => {});
    }
  }, [hand, muted, liveMode, meName]);

  const sendMsg = () => {
    const text = draft.trim().slice(0, 300);
    if (!text || !chanRef.current) return;
    const payload = { id: `${Date.now()}-${Math.random()}`, name: meName, text };
    chanRef.current.send({ type: "broadcast", event: "msg", payload }).catch(() => {});
    setChat(prev => [...prev.slice(-29), payload]);
    setDraft("");
  };

  if (!room) return <section className="space-y-3">{ROOMS.filter(r => track.startsWith(r[1])).map(([name]) => <div key={name} className={`${card} flex items-center`}>
    <div className="mr-auto"><b>{name}</b><p className="text-xs text-slate-500">Live room with Nesta co-host</p></div>
    <button onClick={async () => { setT(0); setRoom({ name, ...(await joinPracticeRoom(name)) }); }} className={solid}>Join</button></div>)}</section>;
  const phase = t % 30, talking = phase < 18 ? Math.floor(phase / 6) : -1, quiet = phase - 18;
  const shown = liveMode && members.length ? members : [...room.peers.map((name, i) => ({ key: `p-${i}`, name, hand: false, muted: i !== talking })), { key: myKeyRef.current, name: "You", hand, muted }];
  return <section className="space-y-3">
    <h2 className="font-bold">{room.name}</h2>
    <p className="text-xs text-slate-500">{liveMode ? `Live room connected (${shown.length} online). Audio voice calls need a WebRTC TURN server.` : "Simulation: no real people, and your microphone is not used."}</p>
    <div className="grid grid-cols-4 gap-2 text-center text-sm">{shown.map((p, i) => <div key={p.key}>
      <div className={`mx-auto grid h-14 w-14 place-items-center rounded-full text-lg font-bold text-white ${!liveMode && i === talking ? "animate-pulse ring-4 ring-cyan-400" : ""}`} style={{ background: grad }}>{(p.name || "?")[0].toUpperCase()}</div>
      <div className="truncate">{p.name}{p.hand ? " ✋" : ""}{p.muted ? " 🔇" : ""}</div></div>)}</div>
    <div className={card}><p className="flex gap-2 font-bold text-violet-700"><Sparkles size={18} />Nesta AI co-host</p>
      <p className="mt-1">{quiet > 10 ? `Quiet for a while. Try this: ${PROMPTS[Math.floor(t / 30) % 3]}` : "Listening to the group."}</p>
      <p className="mt-2 text-sm text-slate-500">Group tip: say “I agree”, not “I am agree”.</p></div>
    {liveMode && <div className={`${card} space-y-2`}>
      <div className="max-h-36 space-y-1 overflow-y-auto text-sm">
        {!chat.length && <p className="text-slate-400">Say hello to start chatting live.</p>}
        {chat.map(m => <p key={m.id}><b>{m.name}:</b> {m.text}</p>)}
      </div>
      <div className="flex gap-2">
        <input value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => e.key === "Enter" && sendMsg()} placeholder="Type a live message" aria-label="Live message" className="min-w-0 flex-1 rounded-full border border-slate-200 px-3 py-1.5 text-sm" />
        <button onClick={sendMsg} disabled={!draft.trim()} aria-label="Send message" className={`${solid} flex items-center gap-1`}><Send size={14} /></button>
      </div>
    </div>}
    <div className="flex gap-2">
      <button onClick={() => setMuted(!muted)} aria-pressed={muted} className={`${btn} flex gap-1 border bg-white`}>{muted ? <><MicOff size={16} />Muted</> : <><Mic size={16} />Mic on</>}</button>
      <button onClick={() => setHand(!hand)} aria-pressed={hand} className={`${btn} flex gap-1 border bg-white`}><Hand size={16} />{hand ? "Lower hand" : "Raise hand"}</button>
      <button onClick={() => { setRoom(null); setHand(false); setMuted(true); }} className={`${btn} bg-red-600 text-white`}>Leave</button></div>
  </section>;
}
