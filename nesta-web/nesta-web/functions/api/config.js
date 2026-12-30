const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export async function onRequestGet({ env }) {
  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || "").trim();
  const supabaseAnonKey = (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || "").trim();
  const vapidPublicKey = (env.VITE_VAPID_PUBLIC_KEY || env.VAPID_PUBLIC_KEY || "").trim();
  const rawReviewUrl = (env.GOOGLE_REVIEW_URL || env.VITE_GOOGLE_REVIEW_URL || "").trim();

  let validUrl = false;
  try {
    const u = new URL(supabaseUrl);
    validUrl = u.protocol === "https:" || u.protocol === "http:";
  } catch {
    validUrl = false;
  }

  let googleReviewUrl = "";
  try {
    const ru = new URL(rawReviewUrl);
    if (ru.protocol === "https:") googleReviewUrl = rawReviewUrl;
  } catch {
    googleReviewUrl = "";
  }

  return json({
    supabaseUrl: validUrl && supabaseAnonKey.length > 10 ? supabaseUrl : "",
    supabaseAnonKey: validUrl && supabaseAnonKey.length > 10 ? supabaseAnonKey : "",
    vapidPublicKey,
    googleReviewUrl,
  });
}
