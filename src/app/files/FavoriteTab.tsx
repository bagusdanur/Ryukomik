"use client";

import { useEffect, useMemo, useState } from "react";
import { FiTrash2 } from "react-icons/fi";
import HistoryThumb from "@/components/history/HistoryThumb";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { useHistoryStore } from "@/store/historyStore";
import {
  BOOKMARK_STATUS_META,
  BOOKMARK_STATUS_ORDER,
  nextBookmarkStatus,
  normalizeBookmarkStatus,
  removeBookmarkLocal,
  scheduleBookmarkSync,
  setBookmarkStatusLocal,
  type BookmarkStatus,
  type LocalBookmark,
} from "@/utils/bookmarkSync";

type FavoriteTabProps = {
  search?: string;
};

type StatusFilter = "all" | BookmarkStatus;

/** Meta update per seri, disimpan 12 jam supaya tidak memanggil backend terus. */
type SeriesUpdate = { at: string | null; chapter: number | null; fetchedAt: number };

const META_KEY = "rk_fav_updates_v1";
const META_TTL_MS = 12 * 60 * 60 * 1000;
const CHECK_PER_VISIT = 120;

function readMeta(): Record<string, SeriesUpdate> {
  try {
    const raw = JSON.parse(localStorage.getItem(META_KEY) || "{}");
    return raw && typeof raw === "object" ? (raw as Record<string, SeriesUpdate>) : {};
  } catch {
    return {};
  }
}

function writeMeta(meta: Record<string, SeriesUpdate>) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // storage penuh: sorting tetap jalan dengan data yang ada
  }
}

function chapterNumber(value: unknown): number | null {
  const match = String(value ?? "").match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}

function relativeUpdate(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (!Number.isFinite(diff) || diff < 0) return "baru update";
  if (diff < 3600) return `update ${Math.max(1, Math.floor(diff / 60))} menit lalu`;
  if (diff < 86400) return `update ${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 604800) return `update ${Math.floor(diff / 86400)} hari lalu`;
  return `update ${new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}`;
}

export default function FavoriteTab({ search = "" }: FavoriteTabProps) {
  const [data, setData] = useState<LocalBookmark[]>([]);
  const [meta, setMeta] = useState<Record<string, SeriesUpdate>>({});
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [confirmItem, setConfirmItem] = useState<LocalBookmark | null>(null);
  const history = useHistoryStore((state) => state.history);
  const { user } = useSupabaseUser();

  const normalizeBookmark = (item: LocalBookmark): LocalBookmark =>
    item.source ? item : { ...item, source: "komiku" };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = JSON.parse(localStorage.getItem("bookmarks") ?? "[]");
    const normalized = Array.isArray(saved) ? saved.map(normalizeBookmark) : [];
    const id = requestAnimationFrame(() => {
      setData(normalized);
      setMeta(readMeta());
    });
    localStorage.setItem("bookmarks", JSON.stringify(normalized));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (data.length === 0) return;

    const missing = data
      .map((item) => ({ key: `${item.source || "komiku"}:${item.slug}` }))
      .filter(({ key }) => {
        const cached = meta[key];
        return !cached || Date.now() - cached.fetchedAt > META_TTL_MS;
      })
      .slice(0, CHECK_PER_VISIT);

    if (missing.length === 0) return;

    let cancelled = false;
    (async () => {
      try {
        const query = encodeURIComponent(missing.map((entry) => entry.key).join(","));
        const res = await fetch(`/api/series-meta?items=${query}`);
        if (!res.ok) return;
        const json = (await res.json()) as {
          items?: Record<string, { at: string | null; chapter: number | null }>;
        };
        const next: Record<string, SeriesUpdate> = { ...readMeta() };
        const fetchedAt = Date.now();
        for (const [key, value] of Object.entries(json.items || {})) {
          next[key] = { at: value.at ?? null, chapter: value.chapter ?? null, fetchedAt };
        }
        for (const { key } of missing) {
          if (!next[key]) next[key] = { at: null, chapter: null, fetchedAt };
        }
        if (cancelled) return;
        writeMeta(next);
        setMeta(next);
      } catch {
        // biarkan; dicoba lagi pada kunjungan berikutnya
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [data, meta]);

  const confirmRemove = () => {
    if (!confirmItem) return;
    const updated = removeBookmarkLocal(confirmItem.slug, confirmItem.source);
    setData(updated);
    if (user) scheduleBookmarkSync(user.id);
    setConfirmItem(null);
  };

  const handleCycleStatus = (item: LocalBookmark) => {
    const next = nextBookmarkStatus(item.status);
    const updated = setBookmarkStatusLocal(item.slug, item.source, next);
    setData(updated);
  };

  const counts = useMemo(() => {
    const c = { all: data.length, reading: 0, plan: 0, completed: 0 };
    for (const item of data) {
      c[normalizeBookmarkStatus(item.status)] += 1;
    }
    return c;
  }, [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const bySearch = q
      ? data.filter((item) => (item.title ?? "").toLowerCase().includes(q))
      : [...data];

    const list =
      statusFilter === "all"
        ? bySearch
        : bySearch.filter((item) => normalizeBookmarkStatus(item.status) === statusFilter);

    return list
      .map((item, index) => ({
        item,
        index,
        at: meta[`${item.source || "komiku"}:${item.slug}`]?.at
          ? Date.parse(meta[`${item.source || "komiku"}:${item.slug}`].at!)
          : null,
      }))
      .sort((a, b) => {
        if (a.at && b.at) return b.at - a.at;
        if (a.at) return -1;
        if (b.at) return 1;
        return a.index - b.index;
      })
      .map((entry) => entry.item);
  }, [data, search, meta, statusFilter]);

  if (data.length === 0) {
    return <p className="rk-card-soft rounded-xl py-10 text-center text-white/60">Tidak ada bookmark</p>;
  }

  return (
    <div className="space-y-3">
      {/* Filter Status Baca */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { key: "all" as const, label: "Semua", count: counts.all },
            ...BOOKMARK_STATUS_ORDER.map((st) => ({
              key: st,
              label: BOOKMARK_STATUS_META[st].short,
              count: counts[st],
            })),
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              <span className="tabular-nums text-[9.5px] opacity-75">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="rk-card-soft rounded-xl py-10 text-center text-sm text-white/60">
          Tidak ada bookmark pada filter ini.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {filtered.map((item) => {
            const update = meta[`${item.source || "komiku"}:${item.slug}`];
            const latest = update?.chapter ?? null;
            const readEntry = history.find(
              (entry) =>
                entry.comicSlug === item.slug &&
                (entry.source || "komiku") === (item.source || "komiku"),
            );
            const lastRead = chapterNumber(readEntry?.lastChapter ?? readEntry?.lastChapterSlug);
            const hasNewChapter = latest !== null && (lastRead === null || latest > lastRead);
            const newCount =
              latest !== null && lastRead !== null && latest > lastRead
                ? Math.max(1, Math.floor(latest - lastRead))
                : null;
            const st = normalizeBookmarkStatus(item.status);
            const stMeta = BOOKMARK_STATUS_META[st];

            return (
              <div key={`${item.source || "komiku"}:${item.slug}`} className="group relative flex flex-col">
                <button
                  type="button"
                  onClick={() => setConfirmItem(item)}
                  aria-label={`Hapus ${item.title || "bookmark"}`}
                  title="Hapus bookmark"
                  className="absolute left-1.5 top-1.5 z-10 grid h-7 w-7 place-items-center rounded-md border border-rose-500/40 bg-black/75 text-rose-300 transition hover:bg-rose-500 hover:text-white"
                >
                  <FiTrash2 size={12} />
                </button>

                {hasNewChapter ? (
                  <span className="absolute right-1.5 top-1.5 z-10 rounded-md bg-emerald-400 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-black">
                    {newCount !== null ? `+${newCount} Ch` : "New Ch"}
                  </span>
                ) : update?.at && Date.now() - Date.parse(update.at) < 7 * 24 * 60 * 60 * 1000 ? (
                  <span className="absolute right-1.5 top-1.5 z-10 rounded-md bg-cyan-500 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-black">
                    Update
                  </span>
                ) : null}

                <a
                  href={
                    item.source === "meionovels"
                      ? `/novel/${item.slug}`
                      : `/komik/${item.source || "komiku"}/${item.slug}`
                  }
                >
                  <HistoryThumb
                    thumbnail={item.image}
                    title={item.title ?? "Bookmark"}
                    source={item.source || "komiku"}
                    slug={item.slug}
                    onResolvedThumb={(url) => {
                      const src = item.source || "komiku";
                      setData((prev) => {
                        const next = prev.map((b) =>
                          b.slug === item.slug && (b.source || "komiku") === src
                            ? { ...b, image: url }
                            : b,
                        );
                        try {
                          localStorage.setItem("bookmarks", JSON.stringify(next));
                        } catch {
                          /* abaikan */
                        }
                        return next;
                      });
                    }}
                    className="aspect-[3/4] w-full rounded-xl"
                  />
                  <p className="mt-2 line-clamp-2 text-[12.5px] font-bold leading-snug text-white/90 transition-colors duration-200 group-hover:text-[var(--accent-2)]">
                    {item.title}
                  </p>
                  {update?.at ? (
                    <p className="mt-0.5 text-[10px] font-semibold text-white/45">
                      {relativeUpdate(update.at)}
                    </p>
                  ) : null}
                </a>

                <button
                  type="button"
                  onClick={() => handleCycleStatus(item)}
                  title="Ketuk untuk ganti status baca"
                  className={`mt-1.5 inline-flex w-fit items-center rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold transition hover:opacity-85 ${stMeta.badgeClass}`}
                >
                  {stMeta.short}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {confirmItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmItem(null)}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-4 shadow-2xl"
          >
            <h2 className="text-[15px] font-black text-white">Hapus bookmark?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              &ldquo;{confirmItem.title || confirmItem.slug}&rdquo; akan dihapus dari daftar bookmark kamu.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="min-h-[36px] rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-xs font-bold text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmRemove}
                className="min-h-[36px] rounded-lg bg-rose-500 text-xs font-bold text-white hover:bg-rose-400"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
