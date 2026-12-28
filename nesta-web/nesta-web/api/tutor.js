// Vercel serverless function. Set GEMINI_API_KEY in the Vercel project settings.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const { input, mode, language, category, codeSwitch } = req.body || {};
  if (!input || input.length > 600) return res.status(400).end();
  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const system = mode === "help"
    ? `The ${category} learner says in ${language} what they need to say. Return JSON only: {"lines": [3 short ready-to-speak English sentences]}`
    : `You are Nesta, a kind English coach for a ${category}. Native language: ${language}. Mixed-language input allowed: ${codeSwitch}; if mixed, put the natural English version in "fix".
Return JSON only: {"fix": corrected English or null, "category": "Verb use"|"Agreement"|"Past tense"|"Prepositions"|null, "note": short gentle explanation in ${language}, "tones": [casual, polite, professional versions], "reply": short English reply}`;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: input }] }],
        generationConfig: { responseMimeType: "application/json" } }),
    });
    if (!r.ok) { console.error(await r.text()); return res.status(502).end(); }
    const data = await r.json();
    res.json(JSON.parse(data.candidates[0].content.parts[0].text));
  } catch (e) { console.error(e); res.status(502).end(); }
}
