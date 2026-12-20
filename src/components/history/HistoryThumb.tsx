"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import { getProxiedThumbnailUrl } from "@/lib/imageProxy";
import { fixKomikuCoverUrl } from "@/lib/komikuCover";

const fetchedThumbCache = new Map<string, string | null>();
const pendingThumbRequests = new Map<string, Promise<string | null>>();

function buildCandidates(raw?: string | null, source?: string | null): string[] {
  if (!raw || typeof raw !== "string") return [];
  const fixed = fixKomikuCoverUrl(raw.trim());
  if (!fixed) return [];
  const proxied = getProxiedThumbnailUrl(fixed, source || undefined);
  const list =
    source === "kiryuu"
      ? [fixed, proxied]
      : proxied && proxied !== fixed
        ? [proxied, fixed]
        : [fixed];
  return Array.from(new Set(list.filter(Boolean)));
}

async function fetchFallbackThumb(source: string, slug: string): Promise<string | null> {
  const key = `${source}|${slug}`;
  if (fetchedThumbCache.has(key)) return fetchedThumbCache.get(key) ?? null;
  const inflight = pendingThumbRequests.get(key);
  if (inflight) return inflight;

  const req = fetch(
    `/api/series-thumb?source=${encodeURIComponent(source)}&slug=${encodeURIComponent(slug)}`,
  )
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as { thumbnail?: string | null };
      const thumb = json.thumbnail ? fixKomikuCoverUrl(json.thumbnail) : null;
      fetchedThumbCache.set(key, thumb);
      return thumb;
    })
    .catch(() => {
      fetchedThumbCache.set(key, null);
      return null;
    })
    .finally(() => {
      pendingThumbRequests.delete(key);
    });

  pendingThumbRequests.set(key, req);
  return req;
}

/**
 * Cover adaptif untuk riwayat baca & bookmark.
 * - Normalisasi domain lama Komiku + proxy Kiryuu/18+ otomatis
 * - `referrerPolicy="no-referrer"` agar tidak kena 403 hotlink
 * - Auto-recovery ke `/api/series-thumb` bila cover kosong atau rusak (404/403)
 * - Fallback rapi ke ikon BookOpen (tidak pernah tampil ikon broken-image browser)
 */
export default function HistoryThumb({
  thumbnail,
  title,
  source,
  slug,
  onResolvedThumb,
  className = "",
}: {
  thumbnail?: string | null;
  title?: string | null;
  source?: string | null;
  slug?: string | null;
  onResolvedThumb?: (url: string) => void;
  className?: string;
}) {
  const [recovered, setRecovered] = useState<string | null>(null);
  const recoveryTried = useRef(false);
  const resolvedSource = source || "komiku";

  const effectiveThumb = recovered || thumbnail || "";
  const candidates = useMemo(
    () => buildCandidates(effectiveThumb, resolvedSource),
    [effectiveThumb, resolvedSource],
  );
  const key = candidates.join("\n");
  const [state, setState] = useState({ key, index: 0, failed: false });
  const index = state.key === key ? state.index : 0;
  const failed = state.key === key ? state.failed : false;
  const activeSrc = candidates[index] || "";

  // Jika sejak awal tidak punya thumbnail tapi punya slug, coba tarik cover sekali.
  useEffect(() => {
    if (effectiveThumb || !slug || recoveryTried.current) return;
    recoveryTried.current = true;
    let alive = true;
    void fetchFallbackThumb(resolvedSource, slug).then((url) => {
      if (!alive || !url) return;
      setRecovered(url);
      onResolvedThumb?.(url);
    });
    return () => {
      alive = false;
    };
  }, [effectiveThumb, slug, resolvedSource, onResolvedThumb]);

  const handleError = () => {
    const nextIdx = index + 1;
    if (nextIdx < candidates.length) {
      setState({ key, index: nextIdx, failed: false });
      return;
    }

    // Semua kandidat dari URL lama gagal → coba minta cover terbaru sekali dari /api/series-thumb
    if (slug && !recoveryTried.current) {
      recoveryTried.current = true;
      void fetchFallbackThumb(resolvedSource, slug).then((url) => {
        if (url && url !== effectiveThumb) {
          setRecovered(url);
          onResolvedThumb?.(url);
        } else {
          setState({ key, index, failed: true });
        }
      });
      return;
    }

    setState({ key, index, failed: true });
  };

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/[0.04] ${className || "h-14 w-10"}`}
    >
      {activeSrc && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={activeSrc}
          alt={title ? `Cover ${title}` : "Cover komik"}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={handleError}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-white/25">
          <BookOpen size={16} />
        </div>
      )}
    </div>
  );
}
