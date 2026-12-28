export default async function handler(req, res) {
  const { image, language, category } = req.body || {};
  if (req.method !== "POST" || !image?.startsWith("data:image/jpeg;base64,")) return res.status(400).end();
  const prompt = `Learner: ${category}. Native language code: ${language}. For school learners name up to 3 objects; otherwise summarise the document and suggest polite replies.
Return JSON only: {"words": [English object names], "note": explanation or summary in the native language, "lines": [3 English sentences]}`;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || "gemini-3.8-flash"}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: "image/jpeg", data: image.split(",")[1] } }] }], generationConfig: { responseMimeType: "application/json" } }) });
    if (!r.ok) return res.status(502).end();
    res.json(JSON.parse((await r.json()).candidates[0].content.parts[0].text));
  } catch (e) { console.error(e); res.status(502).end(); }
}
