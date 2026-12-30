const PROMPTS = {
  reply: l => `Explain the received message in language "${l}". Return JSON {"meaning": string, "replies": [short polite, professional, friendly English replies]}`,
  roleplay: (l, b) => `Act in the scene "${b.scene}". So far: ${JSON.stringify(b.history)}. Return JSON {"line": your next short English line, "hint": null or help in language "${l}"}`,
  journal: () => `Rewrite this spoken diary (it may mix languages) as fluent English without adding facts. Return JSON {"polished": string}`,
};
export default async function handler(req, res) {
  const b = req.body || {}, make = PROMPTS[b.kind];
  if (req.method !== "POST" || !make || (b.text || "").length > 3000) return res.status(400).json({ error: "Invalid request" });
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
  }
  const parts = [{ text: b.text || "Read the screenshot." }];
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(b.image || "");
  if (m) parts.push({ inlineData: { mimeType: m[1], data: m[2] } });
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || "gemini-helium"}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
        "User-Agent": "aistudio-build",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: make(b.language, b) }] },
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    if (!r.ok) {
      let message = `Gemini API error (${r.status})`, reason;
      try {
        const err = (await r.json())?.error;
        message = err?.message || message;
        reason = err?.details?.find((d) => d?.reason)?.reason;
      } catch { /* ignore */ }
      console.warn(`[api/assist] ${r.status}${reason ? ` (${reason})` : ""}: ${message}`);
      return res.status(502).json({ error: message, reason });
    }
    const raw = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    res.json(JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")));
  } catch (e) {
    console.warn("[api/assist] request failed:", e?.message || e);
    res.status(502).json({ error: "Failed to reach Gemini API." });
  }
}
