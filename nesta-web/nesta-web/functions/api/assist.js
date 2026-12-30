const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const PROMPTS = {
  reply: (l) => `Explain the received message in language "${l}". Return JSON {"meaning": string, "replies": [short polite, professional, friendly English replies]}`,
  roleplay: (l, b) => `Act in the scene "${b.scene}". So far: ${JSON.stringify(b.history)}. Return JSON {"line": your next short English line, "hint": null or help in language "${l}"}`,
  journal: () => `Rewrite this spoken diary (it may mix languages) as fluent English without adding facts. Return JSON {"polished": string}`,
};

export async function onRequestPost({ request, env }) {
  let b = {};
  try {
    b = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const make = PROMPTS[b.kind];
  if (!make || (b.text || "").length > 3000) return json({ error: "Invalid request" }, 400);
  if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY is not configured." }, 503);

  const parts = [{ text: b.text || "Read the screenshot." }];
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(b.image || "");
  if (m) parts.push({ inlineData: { mimeType: m[1], data: m[2] } });

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL || "gemini-helium"}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: make(b.language, b) }] },
        contents: [{ parts }],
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
