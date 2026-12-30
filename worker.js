import * as assist from "./nesta-web/nesta-web/functions/api/assist.js";
import * as config from "./nesta-web/nesta-web/functions/api/config.js";
import * as interview from "./nesta-web/nesta-web/functions/api/interview.js";
import * as tts from "./nesta-web/nesta-web/functions/api/tts.js";
import * as tutor from "./nesta-web/nesta-web/functions/api/tutor.js";
import * as vision from "./nesta-web/nesta-web/functions/api/vision.js";

const routes = { assist, config, interview, tts, tutor, vision };

const json = (data, status = 404) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/api\/([a-z0-9_-]+)\/?$/i);

    if (match) {
      const mod = routes[match[1].toLowerCase()];
      if (!mod) return json({ error: "Not found" }, 404);

      const method = request.method.toUpperCase();
      const handler =
        mod["onRequest" + method[0] + method.slice(1).toLowerCase()] || mod.onRequest;
      if (!handler) return json({ error: "Method not allowed" }, 405);

      return handler({
        request,
        env,
        params: {},
        data: {},
        functionPath: url.pathname,
        waitUntil: (promise) => ctx.waitUntil(promise),
        next: () => env.ASSETS.fetch(request),
      });
    }

    return env.ASSETS.fetch(request);
  },
};