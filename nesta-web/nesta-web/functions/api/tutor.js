const FALLBACK_MODEL = "gemini-helium";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export async function onRequestPost({ request, env }) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const { input, mode, language, category, codeSwitch } = body || {};
  if (!input || input.length > 600) return json({ error: "Invalid input" }, 400);
  if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY is not configured." }, 503);

  const model = env.GEMINI_MODEL || FALLBACK_MODEL;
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
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: input }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    if (!r.ok) return json({ error: `Gemini API error (${r.status})` }, 502);
    const data = await r.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    return json(JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")));
  } catch {
    return json({ error: "Failed to reach Gemini API." }, 502);
  }
}
