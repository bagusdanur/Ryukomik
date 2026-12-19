"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  FiArrowUpRight,
  FiBookOpen,
  FiCompass,
  FiHash,
  FiTrendingUp,
  FiUsers,
} from "react-icons/fi";
import { socialRead } from "@/lib/social/client";

type Person = {
  id: string;
  username: string;
  avatar_url?: string | null;
  level?: number;
  followers: number;
};

type Trend = {
  id: string;
  content: string;
  likes_count: number;
  replies_count: number;
  username: string;
};

type Discovery = {
  people: Person[];
  trending: Trend[];
  stats?: { members: number; posts: number };
};

export default function SocialDiscoveryRail() {
  const [data, setData] = useState<Discovery | null>(null);

  useEffect(() => {
    socialRead<Discovery>("/api/social/discovery")
      .then(setData)
      .catch(() => undefined);
  }, []);

  return (
    <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
      <section className="rk-social-panel overflow-hidden">
        <div className="rk-social-panel-head">
          <div>
            <p className="rk-social-eyebrow">
              <FiTrendingUp /> Sedang ramai
            </p>
            <h2 className="rk-social-title">Pilihan komunitas</h2>
          </div>
          <FiCompass className="text-[var(--accent-2)]" />
        </div>
        <div className="divide-y divide-white/10">
          {(data?.trending || []).map((p, i) => (
            <Link
              key={p.id}
              href={`/post/${p.id}`}
              className="group block px-4 py-3.5 hover:bg-white/[0.04]"
            >
              <div className="flex gap-3">
                <span className="pt-0.5 text-lg font-black text-white/15">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-white/80 group-hover:text-white">
                    {p.content === "[sticker]" ? "Membagikan sticker" : p.content}
                  </p>
                  <p className="mt-1 text-[10px] text-white/35">
                    @{p.username} · {p.likes_count} suka · {p.replies_count} balasan
                  </p>
                </div>
              </div>
            </Link>
          ))}
          {!data &&
            [0, 1, 2].map((i) => (
              <div key={i} className="mx-4 my-3 h-11 animate-pulse rounded-lg bg-white/5" />
            ))}
        </div>
      </section>

      <section className="rk-social-panel p-4">
        <p className="rk-social-eyebrow">
          <FiUsers /> Temukan pembaca
        </p>
        <div className="mt-4 space-y-3.5">
          {(data?.people || []).map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <Link
                href={`/u/${encodeURIComponent(p.username)}`}
                className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/10 bg-[var(--surface-2)] text-sm font-black"
              >
                {p.avatar_url ? (
                  <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  p.username[0]?.toUpperCase()
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/u/${encodeURIComponent(p.username)}`}
                  className="block truncate text-sm font-black hover:text-[var(--accent-2)]"
                >
                  @{p.username}
                </Link>
                <p className="truncate text-[10px] text-white/35">
                  Level {p.level || 1} · {p.followers} pengikut
                </p>
              </div>
              <Link
                href={`/u/${encodeURIComponent(p.username)}`}
                className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/45 hover:text-[var(--accent-2)]"
              >
                <FiArrowUpRight />
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="rk-social-panel border-l-[3px] border-l-[var(--accent)] p-4">
        <div className="flex items-center gap-2 text-[var(--accent-2)]">
          <FiBookOpen />
          <span className="text-xs font-black">Ryukomik Community</span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-white/55">
          Bagikan rekomendasi, koleksi, dan obrolan manga dengan pembaca lain.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
            <strong className="block text-lg">{data?.stats?.members || 0}</strong>
            <span className="text-[9px] uppercase tracking-wider text-white/35">Pembaca</span>
          </div>
          <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
            <strong className="block text-lg">{data?.stats?.posts || 0}</strong>
            <span className="text-[9px] uppercase tracking-wider text-white/35">Posting</span>
          </div>
        </div>
        <Link
          href="/social-collections"
          className="mt-3 flex items-center justify-between rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5 text-xs font-bold text-white/75 hover:text-white"
        >
          <span className="flex items-center gap-2">
            <FiHash /> Jelajahi koleksi
          </span>
          <FiArrowUpRight />
        </Link>
      </section>
    </aside>
  );
}
