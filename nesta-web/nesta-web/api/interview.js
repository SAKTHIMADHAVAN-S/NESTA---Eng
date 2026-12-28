export default async function handler(req, res) {
  const { question, role, resume = "", language } = req.body || {};
  if (req.method !== "POST" || !question || question.length > 800 || resume.length > 3000) return res.status(400).end();
  const system = `Interview coach. Job role: ${role}. Candidate facts: ${resume}. Use only those facts; never invent experience, employers or numbers.
Return JSON only: {"points": [3 short talking points with **bold** keywords], "answer": 3-4 sentence English answer, "tip": what the interviewer is testing, written in ${language}}`;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_FAST_MODEL || "gemini-3.5-flash-lite"}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: question }] }], generationConfig: { responseMimeType: "application/json" } }) });
    if (!r.ok) return res.status(502).end();
    res.json(JSON.parse((await r.json()).candidates[0].content.parts[0].text));
  } catch (e) { console.error(e); res.status(502).end(); }
}
