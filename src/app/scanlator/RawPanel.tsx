"use client";

import { useCallback, useState } from "react";
import { FiAlertTriangle, FiChevronLeft, FiDownload, FiLoader, FiSearch } from "react-icons/fi";
import { inputClass } from "@/components/scanlator/ui";

const SOURCES = [
  { id: "asura", label: "Asura" },
  { id: "demon", label: "Demon" },
  { id: "vortex", label: "Vortex" },
  { id: "qimanga", label: "Qimanga" },
  { id: "thunder", label: "Thunder" },
  { id: "mist", label: "Mist" },
  { id: "lua", label: "Lua" },
  { id: "kagane", label: "Kagane" },
  { id: "dusk", label: "Dusk" },
  { id: "evascan", label: "EvaScan" },
  { id: "lagoon", label: "Lagoon" },
  { id: "doujiva", label: "Doujiva" },
  { id: "mgeko", label: "Mgeko" },
  { id: "mgread", label: "Mgread" },
  { id: "mangadex", label: "MangaDex" },
  { id: "omega", label: "Omega" },
];

type SearchItem = { title: string; slug: string; image: string | null; update: string | null; type: string | null };
type ChapterItem = { title: string; slug: string; date: string | null };

/**
 * Tab RAW di Studio Scanlator.
 *
 * Hanya dirender kalau akun punya izin `raw_access`; server tetap memeriksa izin
 * di setiap request, jadi menyembunyikan tab bukan satu-satunya pengaman.
 */
export default function RawPanel({ getToken }: { getToken: () => Promise<string> }) {
  const [source, setSource] = useState("asura");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchItem[]>([]);
  const [series, setSeries] = useState<{ slug: string; title: string } | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [lockedCount, setLockedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyChapter, setBusyChapter] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ stage: string; done: number; total: number; message?: string } | null>(null);

  const authHeader = useCallback(async () => ({ Authorization: `Bearer ${await getToken()}` }), [getToken]);

  const search = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const q = query.trim();
    if (q.length < 2) {
      setError("Kata kunci minimal 2 huruf.");
      return;
    }
    setLoading(true); setError(""); setNotice(""); setSeries(null); setChapters([]);
    try {
      const response = await fetch(`/api/scanlator/raw/search?source=${source}&q=${encodeURIComponent(q)}`, {
        headers: await authHeader(),
        cache: "no-store",
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.error || "Pencarian gagal.");
      setResults(json.results || []);
      if (!json.results?.length) setNotice("Tidak ada hasil di sumber ini. Coba kata kunci lain atau sumber lain.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pencarian gagal.");
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const openSeries = async (item: SearchItem) => {
    setLoading(true); setError(""); setNotice("");
    try {
      const response = await fetch(
        `/api/scanlator/raw/series?source=${source}&slug=${encodeURIComponent(item.slug)}`,
        { headers: await authHeader(), cache: "no-store" },
      );
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.error || "Gagal membuka seri.");
      setSeries({ slug: json.slug, title: json.title });
      setChapters(json.chapters || []);
      setLockedCount(Number(json.lockedCount) || 0);
      if (!json.chapters?.length) setNotice("Seri ini belum punya chapter gratis di sumber.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuka seri.");
    } finally {
      setLoading(false);
    }
  };

  const download = async (chapter: ChapterItem) => {
    setBusyChapter(chapter.slug); setError(""); setNotice("");
    setProgress({ stage: "fetch", done: 0, total: 0 });

    const jobId = (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`)
      .replace(/[^a-z0-9-]/gi, "")
      .slice(0, 36);

    let timer = 0;
    const stopPolling = () => {
      if (timer) window.clearInterval(timer);
      timer = 0;
    };

    try {
      const response = await fetch("/api/scanlator/raw/token", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ source, slug: series?.slug, chapter: chapter.slug, jobId }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.error || "Gagal menyiapkan unduhan.");

      // Unduhan berjalan di tab ini lewat URL bertanda tangan; progres dipantau terpisah.
      const link = document.createElement("a");
      link.href = json.url;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setNotice(`Memproses ${chapter.title || chapter.slug}. File tersimpan otomatis setelah siap.`);

      timer = window.setInterval(async () => {
        try {
          const res = await fetch(`/api/scanlator/raw/progress?job=${jobId}`, {
            headers: await authHeader(),
            cache: "no-store",
          });
          if (!res.ok) return;
          const payload = await res.json().catch(() => null);
          const current = payload?.progress;
          if (!current) return;
          setProgress(current);

          if (current.stage === "done" || current.stage === "error") {
            stopPolling();
            if (current.stage === "error") {
              setError(current.message || "Gagal memproses chapter.");
            } else {
              setNotice("Selesai — file ZIP sudah tersimpan.");
            }
            setBusyChapter(null);
            window.setTimeout(() => setProgress(null), 1500);
          }
        } catch {
          /* biarkan, coba lagi di tick berikutnya */
        }
      }, 800);

      window.setTimeout(() => {
        stopPolling();
        setBusyChapter(null);
        setProgress((value) => (value && value.stage !== "done" ? null : value));
      }, 240_000);
    } catch (err) {
      stopPolling();
      setProgress(null);
      setError(err instanceof Error ? err.message : "Gagal mengunduh.");
      setBusyChapter(null);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-3.5">
        <p className="text-[13px] font-bold text-[var(--foreground)]">Unduh RAW (ZIP)</p>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--muted)]">
          Pilih sumber, cari judul, lalu unduh chapter sebagai ZIP. File langsung tersimpan ke perangkat —
          tidak mengurangi kuota storage server.
        </p>
      </div>

      {/* Pemilih sumber cepat — satu ketuk di mobile */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {SOURCES.map((item) => {
          const active = source === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSource(item.id)}
              className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[12px] font-semibold transition-colors ${
                active
                  ? "border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--foreground)]"
                  : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={search} className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-soft)]" size={14} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul seri RAW…"
            className={`${inputClass} pl-9`}
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[42px] shrink-0 rounded-[10px] bg-[var(--accent)] px-4 text-[12px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "…" : "Cari"}
        </button>
      </form>

      {error && (
        <p className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-[12px] text-rose-300">
          <FiAlertTriangle size={14} className="mt-0.5 shrink-0" /> {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-[12px] text-emerald-400">
          {notice}
        </p>
      )}

      {series ? (
        <div className="overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)]">
          <div className="flex items-center gap-2 border-b border-[var(--line-soft)] px-3 py-2.5">
            <button
              type="button"
              onClick={() => { setSeries(null); setChapters([]); setLockedCount(0); }}
              aria-label="Kembali ke hasil pencarian"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
            >
              <FiChevronLeft size={16} />
            </button>
            <p className="min-w-0 flex-1 truncate text-[13px] font-bold text-[var(--foreground)]">{series.title}</p>
            <span className="shrink-0 text-[11px] text-[var(--muted-soft)] tabular-nums">{chapters.length} ch</span>
          </div>
          {lockedCount > 0 && (
            <p className="border-b border-[var(--line-soft)] bg-amber-500/10 px-3.5 py-2 text-[11px] leading-relaxed text-amber-300">
              {lockedCount} chapter berbayar di sumber ini tidak ditampilkan — hanya chapter gratis yang bisa diunduh.
            </p>
          )}
          <div className="max-h-[440px] divide-y divide-[var(--line-soft)] overflow-y-auto">
            {chapters.map((chapter) => (
              <div key={chapter.slug} className="flex items-center gap-3 px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-[var(--foreground)]">{chapter.title || chapter.slug}</p>
                  {chapter.date && <p className="mt-0.5 text-[11px] text-[var(--muted-soft)]">{chapter.date}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => void download(chapter)}
                  disabled={busyChapter === chapter.slug}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 text-[11.5px] font-bold text-[var(--accent-2)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface-3)] disabled:opacity-50"
                >
                  <FiDownload size={12} /> {busyChapter === chapter.slug ? "…" : "ZIP"}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : results.length > 0 ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {results.map((item) => (
            <button
              key={item.slug}
              type="button"
              onClick={() => void openSeries(item)}
              className="flex items-center gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-2.5 text-left transition-colors hover:border-[var(--line-strong)]"
            >
              {item.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.image} alt="" loading="lazy" className="h-14 w-10 shrink-0 rounded-lg border border-[var(--line-soft)] object-cover" />
              ) : (
                <div className="h-14 w-10 shrink-0 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-bold text-[var(--foreground)]">{item.title}</p>
                <p className="mt-0.5 truncate text-[11px] text-[var(--muted-soft)]">
                  {[item.type, item.update].filter(Boolean).join(" · ") || "—"}
                </p>
              </div>
            </button>
          ))}
        </div>
      ) : null}

      {progress && progress.stage !== "done" && progress.stage !== "error" && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 px-5">
          <div className="w-full max-w-xs rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-5 text-center">
            <FiLoader className="mx-auto animate-spin text-[var(--accent-2)]" size={20} />
            <p className="mt-3 text-[13px] font-bold text-[var(--foreground)]">
              {progress.stage === "fetch"
                ? "Mengunduh gambar"
                : progress.stage === "convert"
                  ? "Menggabung jadi strip"
                  : "Membungkus ZIP"}
            </p>
            <p className="mt-1 text-[11.5px] text-[var(--muted)] tabular-nums">
              {progress.total > 0 ? `${progress.done} dari ${progress.total}` : "Menyiapkan…"}
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface-3)]">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all"
                style={{
                  width: progress.total > 0 ? `${Math.min(100, Math.round((progress.done / progress.total) * 100))}%` : "35%",
                }}
              />
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-[var(--muted-soft)]">
              Jangan tutup halaman ini. Chapter besar bisa memakan 30–60 detik.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
