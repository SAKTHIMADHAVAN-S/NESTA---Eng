export const VOICES = [
  { id: "Kore", label: "Kore · Warm" },
  { id: "Zephyr", label: "Zephyr · Calm" },
  { id: "Puck", label: "Puck · Bright" },
  { id: "Charon", label: "Charon · Deep" },
  { id: "Fenrir", label: "Fenrir · Clear" },
];

const VOICE_KEY = "nesta-voice";
const urlCache = new Map();
let activeAudio = null;
let activeAbort = null;

export function getVoice() {
  try {
    const saved = localStorage.getItem(VOICE_KEY);
    if (saved && VOICES.some((v) => v.id === saved)) return saved;
  } catch { /* ignore */ }
  return "Kore";
}

export function setVoice(id) {
  if (!VOICES.some((v) => v.id === id)) return;
  try { localStorage.setItem(VOICE_KEY, id); } catch { /* ignore */ }
}

export function stopSpeaking() {
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch { /* ignore */ }
    activeAudio = null;
  }
  try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
}

function base64ToWavUrl(base64, mimeType = "audio/wav") {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
}

function pickFallbackVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  return (
    voices.find((v) => /en-IN/i.test(v.lang) && /natural|google|neural|microsoft|samantha|rishi|veena|heera/i.test(v.name)) ||
    voices.find((v) => /en-IN/i.test(v.lang)) ||
    voices.find((v) => /en/i.test(v.lang) && /natural|google|neural|samantha|karen/i.test(v.name)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  );
}

function browserSpeak(text, onEnd) {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    onEnd?.();
    return null;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickFallbackVoice();
  if (v) u.voice = v;
  u.lang = v?.lang || "en-IN";
  u.rate = 0.94;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
  return u;
}

export async function speakNatural(text, opts = {}) {
  const clean = (text || "").trim();
  if (!clean) {
    opts.onEnd?.();
    return { natural: false };
  }
  stopSpeaking();

  const voice = opts.voice || getVoice();
  const cacheKey = `${voice}|${clean}`;
  const ctrl = new AbortController();
  activeAbort = ctrl;

  const playUrl = (url) => {
    if (ctrl.signal.aborted) return;
    const audio = new Audio(url);
    activeAudio = audio;
    const finish = () => {
      if (activeAudio === audio) activeAudio = null;
      opts.onEnd?.();
    };
    audio.onended = finish;
    audio.onerror = finish;
    audio.play().catch(() => {
      if (activeAudio === audio) activeAudio = null;
      browserSpeak(clean, opts.onEnd);
    });
  };

  const cachedUrl = urlCache.get(cacheKey);
  if (cachedUrl) {
    playUrl(cachedUrl);
    return { natural: true };
  }

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: clean, voice, style: opts.style }),
      signal: ctrl.signal,
    });
    if (ctrl.signal.aborted) return { natural: false, aborted: true };
    if (res.ok) {
      const data = await res.json();
      if (data?.audio) {
        const url = base64ToWavUrl(data.audio, data.mimeType || "audio/wav");
        if (urlCache.size >= 40) {
          const oldest = urlCache.keys().next().value;
          const oldUrl = urlCache.get(oldest);
          urlCache.delete(oldest);
          if (oldUrl) URL.revokeObjectURL(oldUrl);
        }
        urlCache.set(cacheKey, url);
        playUrl(url);
        return { natural: true };
      }
    }
  } catch (err) {
    if (err?.name === "AbortError") return { natural: false, aborted: true };
  }

  if (ctrl.signal.aborted) return { natural: false, aborted: true };
  browserSpeak(clean, opts.onEnd);
  return { natural: false };
}
