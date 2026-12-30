import { createClient } from "@supabase/supabase-js";

let clientPromise = null;
let cachedClient = null;

async function resolveConfig() {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();
  if (envUrl && envKey) return { supabaseUrl: envUrl, supabaseAnonKey: envKey };
  try {
    const r = await fetch("/api/config", { signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      const cfg = await r.json();
      if (cfg?.supabaseUrl && cfg?.supabaseAnonKey) return cfg;
    }
  } catch { /* fallback to local-only mode */ }
  return null;
}

export function getSupabaseSync() {
  return cachedClient;
}

export async function getSupabase() {
  if (cachedClient) return cachedClient;
  if (!clientPromise) {
    clientPromise = resolveConfig().then((cfg) => {
      if (!cfg) return null;
      cachedClient = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      return cachedClient;
    });
  }
  return clientPromise;
}

export function isEmbeddedFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function signInWithGoogle() {
  const sb = await getSupabase();
  if (!sb) return { error: { message: "Supabase is not configured yet." } };
  const inIframe = isEmbeddedFrame();
  return sb.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/`,
      skipBrowserRedirect: inIframe,
    },
  });
}

export async function sendMagicLink(email) {
  const sb = await getSupabase();
  if (!sb) return { error: { message: "Supabase is not configured yet." } };
  return sb.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${window.location.origin}/` },
  });
}

export async function signOutUser() {
  const sb = await getSupabase();
  if (sb) await sb.auth.signOut();
}

export async function fetchProfile(userId) {
  const sb = await getSupabase();
  if (!sb || !userId) return null;
  const { data, error } = await sb
    .from("profiles")
    .select("lang, track, weak")
    .eq("id", userId)
    .maybeSingle();
  if (error) return null;
  return data;
}

export async function upsertProfile(userId, profile) {
  const sb = await getSupabase();
  if (!sb || !userId) return;
  await sb.from("profiles").upsert({
    id: userId,
    lang: profile.lang || "",
    track: profile.track || "",
    weak: profile.weak || {},
    updated_at: new Date().toISOString(),
  });
}

export async function fetchDiaryEntries(userId) {
  const sb = await getSupabase();
  if (!sb || !userId) return null;
  const { data, error } = await sb
    .from("diary_entries")
    .select("id, date_label, raw, polished, demo, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error || !data) return null;
  return data.map((row) => ({
    id: row.id,
    date: row.date_label,
    raw: row.raw,
    polished: row.polished,
    demo: row.demo,
  }));
}

export async function insertDiaryEntry(userId, entry) {
  const sb = await getSupabase();
  if (!sb || !userId) return null;
  const { data, error } = await sb
    .from("diary_entries")
    .insert({
      user_id: userId,
      date_label: entry.date,
      raw: entry.raw,
      polished: entry.polished,
      demo: Boolean(entry.demo),
    })
    .select("id, date_label, raw, polished, demo")
    .single();
  if (error || !data) return null;
  return {
    id: data.id,
    date: data.date_label,
    raw: data.raw,
    polished: data.polished,
    demo: data.demo,
  };
}

export async function fetchReviews(limit = 30) {
  const sb = await getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from("app_reviews")
    .select("id, display_name, rating, comment, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return null;
  return data;
}

export async function insertReview({ userId, displayName, rating, comment }) {
  const sb = await getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from("app_reviews")
    .insert({
      user_id: userId || null,
      display_name: String(displayName || "NESTA Learner").trim().slice(0, 60),
      rating: Math.min(5, Math.max(1, Number(rating) || 5)),
      comment: String(comment || "").trim().slice(0, 600),
    })
    .select("id, display_name, rating, comment, created_at")
    .single();
  if (error || !data) return null;
  return data;
}

