"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowUpRight, FiShield, FiUserX } from "react-icons/fi";
import { getSession } from "@/lib/auth/getSession";

export type SuspendedProfileInfo = {
  username: string;
  permanent: boolean;
  bannedUntil: string | null;
  bannedAt?: string | null;
  banReason?: string | null;
  viewerIsStaff?: boolean;
};

function formatWibDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

export default function SuspendedProfileCard({
  initial,
  onRestored,
}: {
  initial: SuspendedProfileInfo;
  onRestored?: () => void;
}) {
  const [info, setInfo] = useState<SuspendedProfileInfo>(initial);

  // Jika viewer login (mis. admin/staff), cek detail moderasi atau status terbaru (mis. baru di-unban).
  useEffect(() => {
    let active = true;
    (async () => {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) return;

      const res = await fetch(
        `/api/social/profile/${encodeURIComponent(initial.username)}`,
        { headers: { authorization: `Bearer ${token}` } },
      );
      if (!res.ok || !active) return;
      const json = (await res.json()) as {
        suspended?: boolean;
        viewerIsStaff?: boolean;
        profile?: {
          username?: string;
          permanent_ban?: boolean;
          banned_until?: string | null;
          banned_at?: string | null;
          ban_reason?: string | null;
        };
      };

      if (json.suspended === false) {
        onRestored?.();
        return;
      }
      if (json.suspended && json.profile) {
        setInfo({
          username: json.profile.username || initial.username,
          permanent: Boolean(json.profile.permanent_ban),
          bannedUntil: json.profile.banned_until ?? null,
          bannedAt: json.profile.banned_at ?? null,
          banReason: json.profile.ban_reason ?? null,
          viewerIsStaff: Boolean(json.viewerIsStaff),
        });
      }
    })().catch(() => undefined);

    return () => {
      active = false;
    };
  }, [initial.username, onRestored]);

  const handle = info.username.toLowerCase().replace(/\s+/g, "_");
  const untilLabel = !info.permanent ? formatWibDate(info.bannedUntil) : null;
  const bannedAtLabel = formatWibDate(info.bannedAt);

  return (
    <section
      aria-label="Akun ditangguhkan"
      className="mx-auto max-w-2xl overflow-hidden border-x border-b border-white/[0.08] bg-[var(--surface-0)] text-white sm:rounded-b-xl"
    >
      {/* Neutral muted banner (Twitter/X style — no custom wallpaper or banner) */}
      <div className="h-32 border-b border-white/[0.06] bg-[var(--surface-2)] sm:h-44" />

      {/* Overlapping blank avatar silhouette + handle only */}
      <div className="px-4 pb-5">
        <div className="-mt-11 flex items-end justify-between">
          <div
            aria-hidden="true"
            className="grid h-[84px] w-[84px] shrink-0 place-items-center rounded-full border-4 border-[var(--surface-0)] bg-[var(--surface-2)] text-white/30"
          >
            <FiUserX size={30} strokeWidth={1.9} />
          </div>
          <span className="mb-1 inline-flex items-center gap-1.5 rounded-md border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-300">
            Ditangguhkan
          </span>
        </div>

        <div className="mt-3">
          <h2 className="break-words text-lg font-black leading-tight text-white/90 sm:text-xl">
            @{handle}
          </h2>
          {info.username.toLowerCase() !== handle && (
            <p className="mt-0.5 text-xs text-white/40">{info.username}</p>
          )}
        </div>
      </div>

      {/* Iconic X / Twitter centered left-aligned suspension notice */}
      <div className="border-t border-white/[0.08] px-6 py-14 sm:py-16">
        <div className="mx-auto max-w-[380px]">
          <h1 className="text-[22px] font-black leading-tight tracking-tight text-white sm:text-[26px]">
            Akun ditangguhkan
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">
            Ryukomik menangguhkan akun yang melanggar{" "}
            <Link
              href="/aturan"
              className="font-semibold text-white underline decoration-white/35 underline-offset-4 transition hover:decoration-white"
            >
              Aturan Komunitas Ryukomik
            </Link>
            .
          </p>

          {untilLabel && (
            <p className="mt-3 rounded-lg border border-white/[0.08] bg-[var(--surface-1)] px-3 py-2 text-[12px] text-white/60">
              Penangguhan sementara berlaku hingga{" "}
              <span className="font-bold text-white/85">{untilLabel} WIB</span>.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Link
              href="/aturan"
              className="rk-btn-primary inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-bold"
            >
              Pelajari Aturan
            </Link>
            <Link
              href="/komunitas?tab=timeline"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-white/15 bg-[var(--surface-1)] px-4 text-xs font-bold text-white/80 transition hover:border-white/30 hover:text-white"
            >
              Kembali ke Komunitas
            </Link>
          </div>

          {info.viewerIsStaff && (
            <div className="mt-8 rounded-xl border border-rose-500/20 bg-rose-500/[0.04] p-3.5 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-rose-300">
                  <FiShield size={12} /> Info Moderasi
                </span>
                <span className="text-[10px] font-bold text-white/55">
                  {info.permanent ? "Permanen" : "Sementara"}
                </span>
              </div>

              <dl className="mt-2.5 space-y-1.5 text-[12px]">
                <div className="flex gap-2">
                  <dt className="shrink-0 text-white/40">Alasan:</dt>
                  <dd className="min-w-0 break-words text-white/80">
                    {info.banReason?.trim() || "Tidak disebutkan"}
                  </dd>
                </div>
                {bannedAtLabel && (
                  <div className="flex gap-2">
                    <dt className="shrink-0 text-white/40">Diblokir:</dt>
                    <dd className="text-white/65">{bannedAtLabel} WIB</dd>
                  </div>
                )}
                {untilLabel && (
                  <div className="flex gap-2">
                    <dt className="shrink-0 text-white/40">Berakhir:</dt>
                    <dd className="text-white/65">{untilLabel} WIB</dd>
                  </div>
                )}
              </dl>

              <Link
                href="/dashboard"
                className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-bold text-white/80 underline decoration-white/25 underline-offset-4 transition hover:text-white hover:decoration-white"
              >
                Kelola di Dashboard <FiArrowUpRight size={12} />
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
