import { GoogleGenAI } from "@google/genai";

const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);
const DEFAULT_VOICE = "Kore";
const DEFAULT_STYLE = "Warm, calm, friendly Indian English speaking coach with natural human pacing and clear pronunciation";
const CACHE_LIMIT = 80;
const audioCache = new Map();

// Audio TTS requires v1beta (SDK 3.x defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
  }

  const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!rawText || rawText.length > 1200) {
    return res.status(400).json({ error: "Text must be between 1 and 1200 characters." });
  }

  const voice = ALLOWED_VOICES.has(req.body?.voice) ? req.body.voice : DEFAULT_VOICE;
  const style = typeof req.body?.style === "string" && req.body.style.trim()
    ? req.body.style.trim().slice(0, 200)
    : DEFAULT_STYLE;

  const cacheKey = `${voice}|${rawText}`;
  const cached = audioCache.get(cacheKey);
  if (cached) {
    return res.json({ audio: cached, mimeType: "audio/wav", voice, cached: true });
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: rawText,
          annotations: [
            {
              type: "speech_metadata",
              style,
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: "en-IN",
            voice,
          },
        ],
      },
      store: false,
    });

    const data = interaction?.output_audio?.data;
    if (!data) {
      return res.status(502).json({ error: "No audio returned by Gemini TTS." });
    }

    if (audioCache.size >= CACHE_LIMIT) {
      const oldest = audioCache.keys().next().value;
      if (oldest) audioCache.delete(oldest);
    }
    audioCache.set(cacheKey, data);

    return res.json({ audio: data, mimeType: "audio/wav", voice });
  } catch (err) {
    const status = err?.status || err?.statusCode || 502;
    const rawMsg = typeof err?.message === "string" ? err.message : "";
    const isOpaqueMeta = rawMsg.includes("httpMeta") || !rawMsg;
    const cleanMsg = isOpaqueMeta
      ? status === 400 || status === 401 || status === 403
        ? "Gemini TTS rejected the request (check GEMINI_API_KEY)."
        : "Gemini TTS request failed."
      : rawMsg;
    const isAuthOrConfig = status === 400 || status === 401 || status === 403;
    return res.status(isAuthOrConfig ? 503 : 502).json({
      error: cleanMsg,
      fallback: true,
    });
  }
}
