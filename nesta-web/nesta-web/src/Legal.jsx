import React, { useState } from "react";

// DRAFT: have a lawyer review these, and replace the [bracketed] details, before launch.
export const DOCS = {
  terms: ["Terms and Conditions", [
    ["Who can use NESTA", "You must be 18 or older."],
    ["What it is", "An English practice tool from Webnest. AI replies, scores and translations can be wrong, so check anything important. Some screens show sample or simulated results."],
    ["Fair use", "Do not use NESTA to cheat in exams or interviews, to record or upload other people’s words or images without permission, or for unlawful or abusive content."],
    ["Changes and law", "We may update these terms and will ask you to agree again. Indian law applies. Contact: [legal name, address, email]."],
  ]],
  privacy: ["Privacy Policy", [
    ["What we handle", "Your language and track, text you type, speech turned into text, photos and screenshots you choose, resume details you enter, and practice progress."],
    ["Where it goes", "Progress and diary entries stay in this browser. When AI features are connected, what you submit is sent through our server to Google’s Gemini API. Your browser’s speech recognition may send audio to the browser maker."],
    ["Why", "Only to give you practice, corrections and reminders. We do not sell your data."],
    ["Your choices", "Do not enter passwords, ID numbers or other people’s private details. You can delete data saved on this device from the Menu. To withdraw consent, access or delete other data, or complain, contact [grievance officer and email]."],
  ]],
};
export function Doc({ id }) {
  const [title, parts] = DOCS[id];
  return <div className="space-y-3 text-sm"><h2 className="text-lg font-bold">{title}</h2><p className="text-slate-500">Draft, 28 December 2026</p>
    {parts.map(([h, t]) => <div key={h}><b>{h}</b><p>{t}</p></div>)}</div>;
}

const KEY = "nesta-consent", VERSION = "1";
export default function ConsentGate({ children }) {
  const [ok, setOk] = useState(() => { try { return JSON.parse(localStorage.getItem(KEY))?.v === VERSION; } catch { return false; } });
  const [adult, setAdult] = useState(false), [agree, setAgree] = useState(false), [doc, setDoc] = useState("");
  if (ok) return children;
  const accept = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: VERSION, at: new Date().toISOString() })); } catch { /* blocked */ } setOk(true); };
  return <main className="mx-auto max-w-md space-y-4 p-6 text-slate-900">
    {doc ? <><Doc id={doc} /><button onClick={() => setDoc("")} className="rounded-full border px-4 py-2 font-semibold">Back</button></> : <>
      <img src="/icon-192.png" alt="NESTA" className="mx-auto h-24 w-24 rounded-3xl" />
      <h1 className="text-center text-2xl font-extrabold">Before you start</h1>
      {Object.entries(DOCS).map(([id, [title]]) => <button key={id} onClick={() => setDoc(id)} className="block font-semibold text-violet-700 underline">Read the {title}</button>)}
      <label className="flex gap-3"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} />I am 18 or older.</label>
      <label className="flex gap-3"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />I agree to the Terms and Conditions and the Privacy Policy, including AI processing of what I submit.</label>
      <button onClick={accept} disabled={!adult || !agree} className="w-full rounded-full bg-indigo-950 py-3 font-bold text-white disabled:opacity-40">Continue</button></>}
  </main>;
}
