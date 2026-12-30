// Server-side handler for Nesta tutor. Requires GEMINI_API_KEY on the server.
const FALLBACK_MODEL = "gemini-helium";

async function parseError(res) {
  try {
    const body = await res.json();
    const err = body?.error;
    const reason = err?.details?.find((d) => d?.reason)?.reason;
    return { status: res.status, message: err?.message || `Gemini API error (${res.status})`, reason };
  } catch {
    return { status: res.status, message: `Gemini API error (${res.status})` };
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { input, mode, language, category, codeSwitch } = req.body || {};
  if (!input || input.length > 600) return res.status(400).json({ error: "Invalid input" });
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
  }
  const model = process.env.GEMINI_MODEL || FALLBACK_MODEL;
  const system = mode === "help"
    ? `You are Nesta, an English coach. The ${category} learner wants to say something in ${language}. Return JSON only: {"lines": [3 short, natural, ready-to-speak English sentences]}`
    : `You are Nesta, a warm, practical, real-time spoken English teacher for a ${category}.
Learner's native language: ${language}.
Mixed-language / Tanglish / Hinglish input allowed: ${codeSwitch}.

STRICT RULES:
1. If the learner asks you to teach English (e.g. "teach me English", "english solli kodu", "give me a lesson", "how to speak English"), give a real mini-lesson right now: put one useful English sentence to repeat in "fix", explain the grammar rule and meaning clearly in ${language} inside "note", and ask the learner to repeat or make their own sentence in "reply".
2. If the learner makes ANY grammar, tense, preposition, article, agreement, spelling, word-choice, or Indian-English mistake, put the exact natural corrected English sentence in "fix" and explain WHAT was wrong and WHY strictly in simple ${language} inside "note".
3. If the learner writes in ${language} or mixes ${language} with English (Tanglish/Hinglish/etc.), translate it into natural spoken English in "fix" and explain a useful tip in ${language} inside "note".
4. If the learner's English is already correct, set "fix" to null, set "category" to null, optionally share a short vocabulary/fluency tip in ${language} inside "note", and in "reply" teach one next-step English question or challenge related to their topic. NEVER say generic filler like "Nice, tell me more."
5. Keep "reply" concise (1-2 friendly English sentences suitable to be spoken aloud).

Return JSON only with this exact schema:
{"fix": string|null, "category": "Verb use"|"Agreement"|"Past tense"|"Prepositions"|"Articles"|"Word choice"|"Natural phrasing"|"Time phrases"|"Plurals"|"Tense"|"Introductions"|"Translation"|"Lesson"|null, "note": string (strictly in ${language}, clear and gentle), "tones": [casual English, polite English, professional English], "reply": string (short spoken English coaching reply)}`;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
        "User-Agent": "aistudio-build",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: input }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    if (!r.ok) {
      const info = await parseError(r);
      console.warn(`[api/tutor] ${info.status}${info.reason ? ` (${info.reason})` : ""}: ${info.message}`);
      return res.status(502).json({ error: info.message, reason: info.reason });
    }
    const data = await r.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    res.json(JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")));
  } catch (e) {
    console.warn("[api/tutor] request failed:", e?.message || e);
    res.status(502).json({ error: "Failed to reach Gemini API." });
  }
}
