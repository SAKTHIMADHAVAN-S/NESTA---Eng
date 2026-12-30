export default async function handler(req, res) {
  const { question, role, resume = "", language } = req.body || {};
  if (req.method !== "POST" || !question || question.length > 800 || resume.length > 3000) return res.status(400).json({ error: "Invalid request" });
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
  }
  const system = `Interview coach. Job role: ${role}. Candidate facts: ${resume}. Use only those facts; never invent experience, employers or numbers.
Return JSON only: {"points": [3 short talking points with **bold** keywords], "answer": 3-4 sentence English answer, "tip": what the interviewer is testing, written in ${language}}`;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_FAST_MODEL || "gemini-3.5-flash-lite"}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
        "User-Agent": "aistudio-build",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: question }] }],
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
      console.warn(`[api/interview] ${r.status}${reason ? ` (${reason})` : ""}: ${message}`);
      return res.status(502).json({ error: message, reason });
    }
    const raw = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    res.json(JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")));
  } catch (e) {
    console.warn("[api/interview] request failed:", e?.message || e);
    res.status(502).json({ error: "Failed to reach Gemini API." });
  }
}
