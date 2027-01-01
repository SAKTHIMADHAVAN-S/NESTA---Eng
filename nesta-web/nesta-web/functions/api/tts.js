const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);
const DEFAULT_VOICE = "Kore";
const DEFAULT_STYLE = "Warm, calm, friendly Indian English speaking coach with natural human pacing and clear pronunciation";
const TTS_MODELS = ["gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview", "gemini-3.8-flash-lite-tts"];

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

  if (!env.GEMINI_API_KEY) {
    return json({ error: "GEMINI_API_KEY is not configured.", fallback: true }, 503);
  }

  const rawText = typeof body?.text === "string" ? body.text.trim() : "";
  if (!rawText || rawText.length > 1200) {
    return json({ error: "Text must be between 1 and 1200 characters." }, 400);
  }

  const voice = ALLOWED_VOICES.has(body?.voice) ? body.voice : DEFAULT_VOICE;
  const style = typeof body?.style === "string" && body.style.trim()
    ? body.style.trim().slice(0, 200)
    : DEFAULT_STYLE;

  const models = [];
  if (env.GEMINI_TTS_MODEL) models.push(env.GEMINI_TTS_MODEL);
  for (const m of TTS_MODELS) if (!models.includes(m)) models.push(m);

  let lastError = "Gemini TTS unavailable.";

  for (const model of models) {
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          model,
          input: [
            {
              type: "text",
              text: rawText,
              annotations: [{ type: "speech_metadata", style }],
            },
          ],
          response_format: { type: "audio" },
          generation_config: {
            speech_config: [{ language: "en-IN", voice }],
          },
          store: false,
        }),
      });

      if (!r.ok) {
        lastError = `Gemini TTS error (${r.status}) on ${model}`;
        continue;
      }

      const payload = await r.json();
      const audio =
        payload?.output_audio?.data ||
        payload?.steps?.flatMap((s) => s?.content || []).find((c) => c?.type === "audio" && c?.data)?.data ||
        null;

      if (!audio) {
        lastError = `No audio returned from ${model}.`;
        continue;
      }

      return json({ audio, mimeType: "audio/wav", voice, model });
    } catch {
      lastError = `Gemini TTS request failed on ${model}.`;
    }
  }

  return json({ error: lastError, fallback: true }, 502);
}