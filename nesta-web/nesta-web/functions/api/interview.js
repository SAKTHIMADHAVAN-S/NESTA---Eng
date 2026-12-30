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

  const { question, role, resume = "", language } = body || {};
  if (!question || question.length > 800 || resume.length > 3000) return json({ error: "Invalid request" }, 400);
  if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY is not configured." }, 503);

  const system = `Interview coach. Job role: ${role}. Candidate facts: ${resume}. Use only those facts; never invent experience, employers or numbers.
Return JSON only: {"points": [3 short talking points with **bold** keywords], "answer": 3-4 sentence English answer, "tip": what the interviewer is testing, written in ${language}}`;

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_FAST_MODEL || "gemini-3.5-flash-lite"}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: question }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    if (!r.ok) return json({ error: `Gemini API error (${r.status})` }, 502);
    const raw = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    return json(JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")));
  } catch {
    return json({ error: "Failed to reach Gemini API." }, 502);
  }
}
