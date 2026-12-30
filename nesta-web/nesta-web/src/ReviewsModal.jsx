import React, { useState, useEffect, useMemo } from "react";
import { Star, ExternalLink, Send, X } from "lucide-react";
import { getSupabase, fetchReviews, insertReview } from "./supabase.js";

const LOCAL_REVIEWS_KEY = "nesta-reviews-local";

function loadLocalReviews() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_REVIEWS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveLocalReviews(rows) {
  try {
    localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(rows.slice(0, 50)));
  } catch { /* ignore */ }
}

function isSafeHttpsUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

function formatDate(iso) {
  if (!iso) return "Just now";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return "";
  }
}

export default function ReviewsModal({ user, onClose }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [name, setName] = useState(
    user?.user_metadata?.full_name || user?.email?.split("@")[0] || ""
  );
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [googleReviewUrl, setGoogleReviewUrl] = useState("");

  useEffect(() => {
    let active = true;
    let channel = null;

    // Resolve optional Google Review URL from env or /api/config
    const envUrl = (import.meta.env.VITE_GOOGLE_REVIEW_URL || "").trim();
    if (isSafeHttpsUrl(envUrl)) {
      setGoogleReviewUrl(envUrl);
    } else {
      fetch("/api/config")
        .then((r) => (r.ok ? r.json() : null))
        .then((cfg) => {
          if (active && cfg?.googleReviewUrl && isSafeHttpsUrl(cfg.googleReviewUrl)) {
            setGoogleReviewUrl(cfg.googleReviewUrl);
          }
        })
        .catch(() => {});
    }

    (async () => {
      const remote = await fetchReviews();
      if (!active) return;
      if (remote !== null) {
        setReviews(remote);
      } else {
        setReviews(loadLocalReviews());
      }
      setLoading(false);

      const sb = await getSupabase();
      if (!active || !sb) return;
      channel = sb
        .channel("public:app_reviews")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "app_reviews" },
          (payload) => {
            const row = payload.new;
            if (!row) return;
            setReviews((prev) => (prev.some((r) => r.id === row.id) ? prev : [row, ...prev]));
          }
        )
        .subscribe();
    })();

    return () => {
      active = false;
      if (channel) getSupabase().then((sb) => sb?.removeChannel(channel));
    };
  }, []);

  const stats = useMemo(() => {
    const total = reviews.length;
    if (!total) return { avg: 0, total: 0, counts: [0, 0, 0, 0, 0] };
    const counts = [0, 0, 0, 0, 0];
    let sum = 0;
    for (const r of reviews) {
      const s = Math.min(5, Math.max(1, Number(r.rating) || 0));
      counts[s - 1]++;
      sum += s;
    }
    return { avg: sum / total, total, counts };
  }, [reviews]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanComment = comment.trim();
    const cleanName = (name.trim() || "NESTA Learner").slice(0, 60);
    if (cleanComment.length < 3) {
      setErr("Please write a short review (at least 3 characters).");
      return;
    }
    setBusy(true);
    setErr("");
    setMsg("");

    const saved = await insertReview({
      userId: user?.id || null,
      displayName: cleanName,
      rating,
      comment: cleanComment,
    });

    if (saved) {
      setReviews((prev) => (prev.some((r) => r.id === saved.id) ? prev : [saved, ...prev]));
      setMsg("Thank you! Your review is live.");
    } else {
      const localItem = {
        id: `local-${Date.now()}`,
        display_name: cleanName,
        rating,
        comment: cleanComment,
        created_at: new Date().toISOString(),
      };
      const next = [localItem, ...reviews];
      setReviews(next);
      saveLocalReviews(next);
      setMsg("Thank you! Your review has been saved.");
    }
    setComment("");
    setRating(5);
    setBusy(false);
  };

  const activeStars = hover || rating;

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/40 sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Reviews and Ratings"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Reviews & Ratings</h2>
            <p className="text-xs text-slate-500">Live feedback from NESTA learners</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Summary */}
          <div className="flex items-center gap-5 rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
            <div className="text-center">
              <p className="text-3xl font-extrabold text-slate-900">
                {stats.total ? stats.avg.toFixed(1) : "—"}
              </p>
              <div className="mt-1 flex justify-center gap-0.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    size={13}
                    className={
                      stats.total && s <= Math.round(stats.avg)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                    }
                  />
                ))}
              </div>
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                {stats.total} {stats.total === 1 ? "review" : "reviews"}
              </p>
            </div>
            <div className="flex-1 space-y-1">
              {[5, 4, 3, 2, 1].map((s) => {
                const count = stats.counts[s - 1];
                const pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={s} className="flex items-center gap-2 text-xs text-slate-600">
                    <span className="w-3 font-semibold">{s}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-6 text-right text-[11px] text-slate-400">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Google Review CTA */}
          {googleReviewUrl && (
            <a
              href={googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-between rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-3 text-sm font-semibold text-violet-900 transition hover:bg-violet-100"
            >
              <span className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-sm">
                  <Star size={16} className="fill-amber-400 text-amber-400" />
                </span>
                <span>
                  <span className="block font-bold">Rate us on Google</span>
                  <span className="block text-xs font-normal text-violet-700">
                    Help more learners discover NESTA
                  </span>
                </span>
              </span>
              <ExternalLink size={16} className="text-violet-700" />
            </a>
          )}

          {/* Write a review form */}
          <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-bold text-slate-900">Share your experience</p>
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={rating === s}
                  aria-label={`${s} star${s > 1 ? "s" : ""}`}
                  onClick={() => setRating(s)}
                  onMouseEnter={() => setHover(s)}
                  onMouseLeave={() => setHover(0)}
                  className="p-1 transition active:scale-90"
                >
                  <Star
                    size={26}
                    className={
                      s <= activeStars
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                    }
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-semibold text-slate-500">
                {rating}/5
              </span>
            </div>

            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="Your name"
              aria-label="Your name"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-violet-500 focus:bg-white"
            />
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={600}
              rows={3}
              required
              placeholder="How is NESTA helping your spoken English?"
              aria-label="Your review"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-violet-500 focus:bg-white"
            />

            {err && <p role="alert" className="text-xs font-medium text-red-600">{err}</p>}
            {msg && <p role="status" className="text-xs font-medium text-emerald-700">{msg}</p>}

            <button
              type="submit"
              disabled={busy || comment.trim().length < 3}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-indigo-950 px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-110 active:scale-[0.98] disabled:opacity-40"
            >
              <Send size={15} />
              {busy ? "Posting…" : "Post review"}
            </button>
          </form>

          {/* Realtime list */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
              Recent reviews
            </h3>
            {loading ? (
              <p className="text-xs text-slate-500">Loading reviews…</p>
            ) : !reviews.length ? (
              <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                Be the first to review NESTA.
              </p>
            ) : (
              reviews.map((r) => (
                <article
                  key={r.id}
                  className="space-y-1.5 rounded-2xl border border-slate-200/80 bg-white p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-sm text-slate-900">{r.display_name || "Learner"}</b>
                    <span className="text-[11px] text-slate-400">{formatDate(r.created_at)}</span>
                  </div>
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={12}
                        className={
                          s <= (Number(r.rating) || 0)
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-200"
                        }
                      />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700">{r.comment}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
