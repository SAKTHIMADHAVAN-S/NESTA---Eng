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

  const { image, language, category } = body || {};
  if (!image?.startsWith("data:image/jpeg;base64,")) return json({ error: "Invalid image" }, 400);
  if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY is not configured." }, 503);

  const prompt = `Learner: ${category}. Native language code: ${language}. For school learners name up to 3 objects; otherwise summarise the document and suggest polite replies.
Return JSON only: {"words": [English object names], "note": explanation or summary in the native language, "lines": [3 English sentences]}`;

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL || "gemini-helium"}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: "image/jpeg", data: image.split(",")[1] } }] }],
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
