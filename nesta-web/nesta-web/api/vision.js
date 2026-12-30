export default async function handler(req, res) {
  const { image, language, category } = req.body || {};
  if (req.method !== "POST" || !image?.startsWith("data:image/jpeg;base64,")) return res.status(400).json({ error: "Invalid image" });
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
  }
  const prompt = `Learner: ${category}. Native language code: ${language}. For school learners name up to 3 objects; otherwise summarise the document and suggest polite replies.
Return JSON only: {"words": [English object names], "note": explanation or summary in the native language, "lines": [3 English sentences]}`;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || "gemini-helium"}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
        "User-Agent": "aistudio-build",
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: "image/jpeg", data: image.split(",")[1] } }] }],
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
      console.warn(`[api/vision] ${r.status}${reason ? ` (${reason})` : ""}: ${message}`);
      return res.status(502).json({ error: message, reason });
    }
    const raw = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    res.json(JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")));
  } catch (e) {
    console.warn("[api/vision] request failed:", e?.message || e);
    res.status(502).json({ error: "Failed to reach Gemini API." });
  }
}
