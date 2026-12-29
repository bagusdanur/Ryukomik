"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FiArrowLeft,
  FiChevronLeft,
  FiChevronRight,
  FiFilm,
  FiPlay,
  FiSkipForward,
} from "react-icons/fi";
import ShareButton from "@/components/ShareButton";
import AnimeComments from "@/components/anime/AnimeComments";
import AgeGate from "@/components/anime/AgeGate";
import type { DracinDetailData } from "@/app/dracin/detail/[id]/DetailClient";
import {
  DEFAULT_DRACIN_SOURCE,
  dracinApiBase,
  dracinHref,
  isAdultDracinSource,
  type DracinSource,
} from "@/lib/dracinApi";
import { ADULT_PREF_EVENT, isAdultHidden } from "@/utils/adultFilter";

const SPEEDS = [1, 1.25, 1.5, 2] as const;

export default function DracinEpisodeClient({
  id,
  epNum,
  source = DEFAULT_DRACIN_SOURCE,
}: {
  id: string;
  epNum: number;
  source?: DracinSource;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [data, setData] = useState<DracinDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [hideAdult, setHideAdult] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [selectedSub, setSelectedSub] = useState<string>("auto");
  const [subBlobUrl, setSubBlobUrl] = useState<string | null>(null);
  const [subActiveLang, setSubActiveLang] = useState<string | null>(null);
  const [videoError, setVideoError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);

  const isAdult = isAdultDracinSource(source);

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

  const currentIdx = useMemo(() => {
    if (!data?.episodes?.length) return -1;
    const exact = data.episodes.findIndex((e) => e.n === epNum);
    return exact >= 0 ? exact : 0;
  }, [data, epNum]);

  const currentEp = currentIdx >= 0 && data ? data.episodes[currentIdx] : null;
  const prevEp = currentIdx > 0 && data ? data.episodes[currentIdx - 1] : null;
  const nextEp =
    currentIdx >= 0 && data && currentIdx + 1 < data.episodes.length
      ? data.episodes[currentIdx + 1]
      : null;

  // Reset countdown & error saat episode berubah
  useEffect(() => {
    setCountdown(null);
    setVideoError(false);
  }, [id, epNum]);

  // Terapkan kecepatan playback ke elemen video
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed, currentEp?.video]);

  // Ambil file WebVTT dari proxy CORS kita lalu konversi ke Blob URL same-origin.
  // Dengan cara ini <video> TIDAK perlu crossOrigin="anonymous" (karena CDN video
  // media.huangguodrama.ai tidak mengirim header ACAO pada respons 206 Range),
  // sehingga video MP4 langsung jalan lancar DAN subtitle <track> tetap tampil!
  useEffect(() => {
    if (!currentEp?.subtitles?.length || selectedSub === "off") {
      setSubBlobUrl(null);
      setSubActiveLang(null);
      return;
    }

    let target =
      selectedSub === "auto"
        ? currentEp.subtitles.find((s) => s.srclang === "id") ||
          currentEp.subtitles.find((s) => s.srclang === "en") ||
          currentEp.subtitles[0]
        : currentEp.subtitles.find((s) => s.srclang === selectedSub);

    if (!target?.src) {
      setSubBlobUrl(null);
      setSubActiveLang(null);
      return;
    }

    let alive = true;
    let createdUrl: string | null = null;

    fetch(target.src)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((vttText) => {
        if (!alive || !vttText.trim()) return;
        const blob = new Blob([vttText], { type: "text/vtt;charset=utf-8" });
        createdUrl = URL.createObjectURL(blob);
        setSubBlobUrl(createdUrl);
        setSubActiveLang(target!.srclang);
      })
      .catch(() => {
        if (alive) {
          setSubBlobUrl(null);
          setSubActiveLang(null);
        }
      });

    return () => {
      alive = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [selectedSub, currentEp]);

  // Pastikan track Blob URL langsung tampil (mode = "showing") saat dimuat
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const syncTrack = () => {
      for (let i = 0; i < v.textTracks.length; i++) {
        v.textTracks[i].mode = subBlobUrl ? "showing" : "disabled";
      }
    };
    syncTrack();
    v.addEventListener("loadedmetadata", syncTrack);
    return () => v.removeEventListener("loadedmetadata", syncTrack);
  }, [subBlobUrl]);

  // Countdown Auto-Next Episode
  useEffect(() => {
    if (countdown === null || !nextEp || !data) return;
    if (countdown <= 0) {
      router.push(dracinHref(`/dracin/episode/${data.id}/${nextEp.n}`, source));
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown, nextEp, data, router, source]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1180px] px-4 py-8 md:px-6">
        <div className="mx-auto h-[62vh] max-w-[1040px] animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
      </div>
    );
  }

  if (hideAdult && isAdult) return null;

  if (error || !data || !currentEp) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-20 text-center text-white">
        <p className="text-base font-black">Episode tidak ditemukan</p>
        <Link
          href={dracinHref(`/dracin/detail/${id}`, source)}
          className="rk-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold"
        >
          <FiArrowLeft size={14} /> Kembali ke Detail Drama AI
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] pb-28 text-white">
      {isAdult && !hideAdult && (
        <AgeGate denyHref="/dracin/terbaru" denyLabel="Tidak, Kembali ke Drama AI" />
      )}
      {/* Breadcrumb bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 md:px-6">
        <Link
          href={dracinHref(`/dracin/detail/${data.id}`, source)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-bold text-white/75 transition hover:border-white/25 hover:text-white"
        >
          <FiArrowLeft size={12} />
          <span className="max-w-[200px] truncate sm:max-w-sm">{data.title}</span>
        </Link>

        <span className="rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)] px-2.5 py-1 text-[11px] font-semibold text-white/80">
          Episode {currentEp.n} / {data.episodes.length}
        </span>
      </div>

      {/* Theater Stage (ramah drama vertikal 9:16 maupun 16:9) */}
      <div className="mx-auto mt-3 max-w-[1040px] px-0 sm:px-4 md:px-6">
        <div className="relative overflow-hidden border-y border-white/10 bg-black sm:rounded-2xl sm:border">
          <video
            key={`${currentEp.video}#${retryTick}`}
            ref={videoRef}
            src={currentEp.video}
            poster={currentEp.thumbnail || data.thumbnail}
            controls
            playsInline
            preload="metadata"
            onLoadedData={() => setVideoError(false)}
            onError={() => setVideoError(true)}
            onEnded={() => {
              if (autoNext && nextEp) setCountdown(3);
            }}
            className="mx-auto max-h-[76vh] min-h-[280px] w-full bg-black object-contain"
          >
            {subBlobUrl && subActiveLang && (
              <track
                key={subBlobUrl}
                kind="subtitles"
                src={subBlobUrl}
                srcLang={subActiveLang}
                label={
                  currentEp.subtitles.find((s) => s.srclang === subActiveLang)?.label ||
                  subActiveLang
                }
                default
              />
            )}
          </video>

          {videoError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/85 px-4 text-center">
              <p className="text-sm font-black text-white">Gagal memuat video episode ini</p>
              <p className="mt-1 text-xs text-white/55">
                Koneksi ke server video terputus atau diblokir jaringan sementara.
              </p>
              <button
                type="button"
                onClick={() => {
                  setVideoError(false);
                  setRetryTick((t) => t + 1);
                }}
                className="rk-btn-primary mt-4 rounded-lg px-4 py-2 text-xs font-bold"
              >
                Muat Ulang Video
              </button>
            </div>
          )}

          {/* Auto-Next Countdown Overlay */}
          {countdown !== null && nextEp && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 px-4 text-center backdrop-blur-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
                Episode Berikutnya
              </p>
              <p className="mt-1 text-base font-bold text-white">
                Episode {nextEp.n}: {nextEp.title}
              </p>
              <p className="mt-1 text-xs text-white/60">
                Memutar otomatis dalam <strong className="text-white">{countdown}</strong> detik...
              </p>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => router.push(dracinHref(`/dracin/episode/${data.id}/${nextEp.n}`, source))}
                  className="rk-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold"
                >
                  <FiPlay size={13} className="fill-current" /> Putar Sekarang
                </button>
                <button
                  type="button"
                  onClick={() => setCountdown(null)}
                  className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-white"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Workspace 2 kolom di desktop */}
      <div className="mt-4 grid grid-cols-1 gap-5 px-4 md:grid-cols-12 md:px-6">
        {/* Kiri: Kontrol Player, Subtitle, Navigasi & Komentar */}
        <div className="space-y-4 md:col-span-8">
          <div className="rk-card space-y-4 rounded-2xl p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-base font-black leading-snug sm:text-lg">
                  {data.title} — Episode {currentEp.n}
                </h1>
                {currentEp.title && currentEp.title !== `Episode ${currentEp.n}` && (
                  <p className="mt-0.5 text-xs text-white/60">{currentEp.title}</p>
                )}
              </div>

              <ShareButton
                title={`${data.title} Episode ${currentEp.n} - Ryukomik`}
                text={`Nonton ${data.title} Episode ${currentEp.n} gratis di Ryukomik!`}
                path={dracinHref(`/dracin/episode/${data.id}/${currentEp.n}`, source)}
                variant="pill"
                label="Bagikan"
                className="!rounded-xl !px-3 !py-1.5 !text-xs"
              />
            </div>

            {/* Prev / Next Navigation */}
            <div className="grid grid-cols-2 gap-2">
              {prevEp ? (
                <Link
                  href={dracinHref(`/dracin/episode/${data.id}/${prevEp.n}`, source)}
                  className="rk-btn-ghost flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
                >
                  <FiChevronLeft size={15} /> EP {prevEp.n}
                </Link>
              ) : (
                <span className="flex h-10 items-center justify-center rounded-xl border border-white/5 bg-white/[0.02] text-xs font-semibold text-white/30">
                  Episode Awal
                </span>
              )}

              {nextEp ? (
                <Link
                  href={dracinHref(`/dracin/episode/${data.id}/${nextEp.n}`, source)}
                  className="rk-btn-primary flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-bold"
                >
                  EP {nextEp.n} <FiChevronRight size={15} />
                </Link>
              ) : (
                <span className="flex h-10 items-center justify-center rounded-xl border border-white/5 bg-white/[0.02] text-xs font-semibold text-white/30">
                  Episode Terakhir
                </span>
              )}
            </div>

            {/* Controls: Auto-next, Speed, Subtitle CC */}
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line-soft)] pt-3">
              <button
                type="button"
                onClick={() => setAutoNext((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                  autoNext
                    ? "border-transparent bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "border-[var(--line-soft)] bg-transparent text-white/60"
                }`}
              >
                <FiSkipForward size={12} />
                Auto-Next {autoNext ? "ON" : "OFF"}
              </button>

              <div className="flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-0.5">
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`rounded-md px-2 py-1 text-[10.5px] font-semibold transition ${
                      speed === s
                        ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              {currentEp.subtitles.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10.5px] font-semibold text-white/45">CC:</span>
                  {currentEp.subtitles.map((sub) => {
                    const isSelected =
                      selectedSub === sub.srclang ||
                      (selectedSub === "auto" &&
                        ((sub.srclang === "id" && currentEp.subtitles.some((x) => x.srclang === "id")) ||
                          (sub.srclang === "en" &&
                            !currentEp.subtitles.some((x) => x.srclang === "id"))));
                    return (
                      <button
                        key={sub.srclang}
                        type="button"
                        onClick={() => setSelectedSub(sub.srclang)}
                        className={`rounded-md border px-2 py-1 text-[10.5px] font-semibold transition ${
                          isSelected
                            ? "border-transparent bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "border-[var(--line-soft)] bg-transparent text-white/60 hover:text-white"
                        }`}
                      >
                        {sub.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSelectedSub("off")}
                    className={`rounded-md border px-2 py-1 text-[10.5px] font-semibold transition ${
                      selectedSub === "off"
                        ? "border-white/30 bg-white/15 text-white"
                        : "border-[var(--line-soft)] bg-transparent text-white/50 hover:text-white"
                    }`}
                  >
                    Mati
                  </button>
                </div>
              )}
            </div>

            {currentEp.synopsis && (
              <p className="border-t border-white/10 pt-3 text-xs leading-relaxed text-white/65">
                {currentEp.synopsis}
              </p>
            )}
          </div>

          {/* Comments */}
          <div className="rk-card rounded-2xl p-4 sm:p-5">
            <AnimeComments
              slug={`dracin-${source === "default" ? "" : `${source}-`}${data.id}-ep-${currentEp.n}`}
              title={`${data.title} EP ${currentEp.n}`}
            />
          </div>
        </div>

        {/* Kanan: Daftar Episode cepat (sticky di desktop) */}
        <aside className="md:col-span-4">
          <div className="rk-card rounded-2xl p-4 md:sticky md:top-20">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiFilm size={14} className="text-white/60" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                  Pilih Episode ({data.episodes.length})
                </h2>
              </div>
              <Link
                href={dracinHref(`/dracin/detail/${data.id}`, source)}
                className="text-[11px] font-semibold text-white/65 hover:text-white"
              >
                Detail
              </Link>
            </div>

            <div className="grid max-h-[56vh] grid-cols-4 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-6 md:grid-cols-4">
              {data.episodes.map((ep) => {
                const isCurrent = ep.n === currentEp.n;
                return (
                  <Link
                    key={ep.n}
                    href={dracinHref(`/dracin/episode/${data.id}/${ep.n}`, source)}
                    className={`flex h-9 items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition ${
                      isCurrent
                        ? "border-transparent bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--line-soft)] bg-[var(--surface-0)] text-white/75 hover:border-[var(--line-strong)] hover:text-white"
                    }`}
                  >
                    {ep.n}
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
