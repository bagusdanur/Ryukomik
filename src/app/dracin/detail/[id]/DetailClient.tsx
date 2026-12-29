"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiArrowLeft, FiFilm, FiPlay } from "react-icons/fi";
import ShareButton from "@/components/ShareButton";
import AnimeComments from "@/components/anime/AnimeComments";
import AgeGate from "@/components/anime/AgeGate";
import {
  DEFAULT_DRACIN_SOURCE,
  dracinApiBase,
  dracinHref,
  getDracinSourceMeta,
  getDramaCatalogReturnUrl,
  isAdultDracinSource,
  type DracinSource,
} from "@/lib/dracinApi";
import { ADULT_PREF_EVENT, isAdultHidden } from "@/utils/adultFilter";

export type DracinSubtitle = {
  src: string;
  label: string;
  srclang: string;
};

export type DracinEpisodeItem = {
  n: number;
  title: string;
  synopsis?: string;
  thumbnail?: string;
  video: string;
  subtitles: DracinSubtitle[];
};

export type DracinDetailData = {
  id: string;
  slug: string;
  title: string;
  synopsis: string;
  thumbnail: string;
  status: string;
  totalEpisodes: number;
  availableEpisodes: number;
  tags: string[];
  updatedAt?: string | null;
  hasSubIndo: boolean;
  episodes: DracinEpisodeItem[];
};

export default function DracinDetailClient({
  id,
  source = DEFAULT_DRACIN_SOURCE,
}: {
  id: string;
  source?: DracinSource;
}) {
  const router = useRouter();
  const [data, setData] = useState<DracinDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [hideAdult, setHideAdult] = useState(false);
  const [catalogBackHref, setCatalogBackHref] = useState(() =>
    dracinHref("/dracin/terbaru", source),
  );

  const isAdult = isAdultDracinSource(source);
  const sourceMeta = getDracinSourceMeta(source);

  useEffect(() => {
    setCatalogBackHref(getDramaCatalogReturnUrl(source));
  }, [source]);

  useEffect(() => {
    const syncAdult = () => {
      const hidden = isAdultHidden();
      setHideAdult(hidden);
      if (hidden && isAdult) {
        router.replace("/dracin/terbaru");
      }
    };
    syncAdult();
    window.addEventListener(ADULT_PREF_EVENT, syncAdult);
    return () => window.removeEventListener(ADULT_PREF_EVENT, syncAdult);
  }, [isAdult, router]);

  useEffect(() => {
    const cleanId = String(id || "").replace(/\D/g, "");
    if (!cleanId) {
      setError(true);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(false);

    fetch(`${dracinApiBase(source)}/detail/${cleanId}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((json: { data?: DracinDetailData }) => {
        if (!alive) return;
        if (json?.data) setData(json.data);
        else setError(true);
      })
      .catch(() => {
        if (alive) setError(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [id, source]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1180px] px-4 py-10 md:px-6">
        <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-white/[0.04]" />
          ))}
        </div>
      </div>
    );
  }

  if (hideAdult && isAdult) return null;

  if (error || !data) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-20 text-center text-white">
        <p className="text-base font-black">Drama AI tidak ditemukan</p>
        <p className="mt-1 text-xs text-white/50">
          Server sumber mungkin sedang sibuk atau judul tidak tersedia.
        </p>
        <Link
          href={catalogBackHref}
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#10b981] px-4 py-2 text-xs font-black text-black"
        >
          <FiArrowLeft size={14} /> Kembali ke Katalog Drama AI
        </Link>
      </div>
    );
  }

  const firstEp = data.episodes[0]?.n ?? 1;

  return (
    <div className="mx-auto w-full max-w-[1180px] pb-28 text-white">
      {isAdult && !hideAdult && (
        <AgeGate denyHref="/dracin/terbaru" denyLabel="Tidak, Kembali ke Drama AI" />
      )}
      {/* Hero Banner */}
      <section className="relative overflow-hidden border-b border-white/[0.07]">
        {data.thumbnail && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={data.thumbnail}
              alt=""
              aria-hidden="true"
              className="h-full w-full scale-110 object-cover opacity-20 blur-2xl"
            referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[var(--background)]/60 via-[var(--background)]/85 to-[var(--background)]" />
          </div>
        )}

        <div className="relative px-4 pb-6 pt-5 md:px-6 md:pb-8 md:pt-8">
          <Link
            href={catalogBackHref}
            className="mb-4 inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-white/70 transition hover:border-white/25 hover:text-white"
          >
            <FiArrowLeft size={12} /> Katalog Drama AI
          </Link>

          <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
            {/* Poster */}
            <div className="mx-auto w-36 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-black/50 shadow-2xl sm:mx-0 sm:w-44 md:w-48">
              <div style={{ aspectRatio: "2/3" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={data.thumbnail}
                  alt={data.title}
                  className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
                />
              </div>
            </div>

            {/* Info */}
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                    isAdult ? "bg-[#ff5078] text-white" : "bg-[#10b981] text-black"
                  }`}
                >
                  Drama AI · {sourceMeta.label}
                  {isAdult ? " (18+)" : ""}
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                    data.hasSubIndo
                      ? "border-[#10b981]/40 bg-[#10b981]/15 text-[#6ee7b7]"
                      : "border-white/15 bg-white/5 text-white/65"
                  }`}
                >
                  {data.hasSubIndo ? "Subtitle Indonesia" : "Audio Mandarin / Multi Sub"}
                </span>
                <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-white/70">
                  {data.availableEpisodes} Episode Tersedia
                </span>
              </div>

              <h1 className="mt-2.5 text-xl font-black leading-tight tracking-tight sm:text-2xl md:text-3xl">
                {data.title}
              </h1>

              {data.synopsis && (
                <p className="mt-2.5 line-clamp-4 text-xs leading-relaxed text-white/70 sm:text-[13px]">
                  {data.synopsis}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                {data.episodes.length > 0 && (
                  <Link
                    href={dracinHref(`/dracin/episode/${data.id}/${firstEp}`, source)}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#10b981] px-5 text-xs font-black text-black shadow-lg shadow-emerald-500/20 transition hover:brightness-110 active:scale-95"
                  >
                    <FiPlay size={14} className="fill-black" />
                    Tonton Episode {firstEp}
                  </Link>
                )}

                <ShareButton
                  title={`${data.title} - Drama AI Sub Indo di Ryukomik`}
                  text={`Nonton Drama AI ${data.title} gratis di Ryukomik!`}
                  path={dracinHref(`/dracin/detail/${data.id}`, source)}
                  variant="pill"
                  label="Bagikan"
                  className="!h-10 !rounded-xl !px-4 !text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-column desktop workspace */}
      <div className="mt-6 grid grid-cols-1 gap-6 px-4 md:grid-cols-12 md:px-6">
        {/* Left: Full synopsis & meta */}
        <aside className="space-y-4 md:col-span-4">
          <div className="rk-card rounded-2xl p-4">
            <h2 className="text-xs font-black uppercase tracking-[.15em] text-[#6ee7b7]">
              Sinopsis &amp; Info
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-white/75">
              {data.synopsis || "Belum ada sinopsis untuk drama ini."}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-[11px]">
              <div>
                <span className="block text-white/40">Status</span>
                <span className="font-bold text-white">{data.status}</span>
              </div>
              <div>
                <span className="block text-white/40">Episode</span>
                <span className="font-bold text-white">
                  {data.availableEpisodes} / {data.totalEpisodes} EP
                </span>
              </div>
              <div>
                <span className="block text-white/40">Subtitle</span>
                <span className="font-bold text-[#6ee7b7]">
                  {data.hasSubIndo ? "Sub Indo" : "Cek CC di Player"}
                </span>
              </div>
              <div>
                <span className="block text-white/40">Player</span>
                <span className="font-bold text-white">HD Direct Web</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Right: Episode list + Comments */}
        <div className="space-y-6 md:col-span-8">
          <section className="rk-card rounded-2xl p-4 sm:p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FiFilm className="text-[#10b981]" size={15} />
                <h2 className="text-sm font-black sm:text-base">
                  Daftar Episode ({data.episodes.length})
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-white/45">Gratis tanpa koin</span>
            </div>

            {data.episodes.length === 0 ? (
              <p className="py-6 text-center text-xs text-white/45">
                Belum ada episode yang dapat diputar untuk judul ini.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {data.episodes.map((ep) => (
                  <Link
                    key={ep.n}
                    href={dracinHref(`/dracin/episode/${data.id}/${ep.n}`, source)}
                    className="group flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] p-2.5 transition hover:border-[#10b981]/50 hover:bg-[#10b981]/10"
                  >
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-black/50">
                      {ep.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ep.thumbnail}
                          alt={`Episode ${ep.n}`}
                          loading="lazy"
                          className="h-full w-full object-cover opacity-80 transition group-hover:scale-105"
                        referrerPolicy="no-referrer"
                        />
                      ) : null}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-xs font-black text-white">
                        {ep.n}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-black uppercase tracking-wider text-[#6ee7b7]">
                        Episode {ep.n}
                      </p>
                      <p className="mt-0.5 truncate text-xs font-bold text-white/90 group-hover:text-white">
                        {ep.title || `Episode ${ep.n}`}
                      </p>
                    </div>
                    <FiPlay
                      size={13}
                      className="shrink-0 text-white/35 transition group-hover:text-[#10b981]"
                    />
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rk-card rounded-2xl p-4 sm:p-5">
            <AnimeComments slug={`dracin-${source === "default" ? "" : `${source}-`}${data.id}`} title={data.title} />
          </section>
        </div>
      </div>
    </div>
  );
}
