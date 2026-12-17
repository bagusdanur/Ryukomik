"use client";

import { useState } from "react";
import { socialFetch } from "@/lib/social/client";

export default function FollowButton({ targetUserId, initialFollowing = false }: { targetUserId: string; initialFollowing?: boolean }) {
  const [following, setFollowing] = useState(initialFollowing);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function toggle() {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      await socialFetch("/api/social/follow", { method: following ? "DELETE" : "POST", body: JSON.stringify({ targetUserId }) });
      setFollowing(!following);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengikuti user.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div>
      <button
        type="button"
        disabled={loading}
        onClick={toggle}
        className={`mt-4 rounded-xl px-5 py-2 text-sm font-black transition disabled:opacity-50 ${
          following
            ? "border border-[var(--line-strong)] bg-[var(--surface-2)] text-white/85 hover:text-white"
            : "bg-[var(--accent)] text-white hover:brightness-110"
        }`}
      >
        {loading ? "Memproses..." : following ? "Mengikuti" : "Ikuti"}
      </button>
      {error && <p className="mt-1.5 text-xs text-rose-300">{error}</p>}
    </div>
  );
}
