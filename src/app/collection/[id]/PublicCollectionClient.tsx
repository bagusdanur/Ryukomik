"use client";

import UserAvatar from "@/components/UserAvatar";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiCheck, FiCopy, FiFolder, FiRefreshCw } from "react-icons/fi";
import { socialRead } from "@/lib/social/client";
import { getProxiedThumbnailUrl } from "@/lib/imageProxy";

type Owner = { username?: string; avatar_url?: string | null; avatar_border?: string | null };
type Collection = {
  id: string;
  name: string;
  description?: string | null;
  cover_url?: string | null;
  cover_source?: string | null;
  visibility: string;
  items_count: number;
  profiles?: Owner | Owner[] | null;
};
type Item = { source: string; slug: string; title: string; image?: string | null; created_at: string };

export default function PublicCollectionClient({ id }: { id: string }) {
  const [collection, setCollection] = useState<Collection | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(
    async (more = false) => {
      try {
        const result = await socialRead<{
          collection: Collection;
          items: Item[];
          nextCursor: string | null;
        }>(
          `/api/social/public-collections/${encodeURIComponent(id)}${
            more && cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
          }`,
        );
        setCollection(result.collection);
        setItems((current) => (more ? [...current, ...result.items] : result.items));
        setCursor(result.nextCursor);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "Koleksi gagal dimuat.");
      }
    },
    [cursor, id],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function copy() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  if (error) {
    return <div className="rk-card-soft rounded-xl p-10 text-center text-rose-300">{error}</div>;
  }
  if (!collection) {
    return (
      <div className="rk-card-soft animate-pulse rounded-xl p-16 text-center text-white/35">
        <FiRefreshCw className="mx-auto mb-2 animate-spin" />
        Memuat koleksi...
      </div>
    );
  }

  const owner = Array.isArray(collection.profiles)
    ? collection.profiles[0] || {}
    : collection.profiles || {};
  const coverSrc = collection.cover_url
    ? getProxiedThumbnailUrl(collection.cover_url, collection.cover_source || undefined) ||
      collection.cover_url
    : "";

  return (
    <div className="space-y-5">
      <section className="rk-card-soft overflow-hidden rounded-xl">
        <div className="relative h-40 border-b border-[var(--line-soft)] bg-[var(--surface-2)]">
          {coverSrc && (
            <img
              src={coverSrc}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          )}
          <button
            type="button"
            onClick={copy}
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg bg-black/65 text-white/85 hover:text-white"
            aria-label="Salin tautan"
          >
            {copied ? <FiCheck /> : <FiCopy />}
          </button>
        </div>
        <div className="p-5">
          <div className="flex items-start gap-3">
            <UserAvatar
              src={owner.avatar_url}
              name={owner.username}
              size={44}
              border={owner.avatar_border}
            />
            <div>
              <h1 className="text-2xl font-black">{collection.name}</h1>
              {owner.username && (
                <Link
                  href={`/u/${encodeURIComponent(owner.username)}`}
                  className="text-xs font-semibold text-white/65 hover:text-white hover:underline"
                >
                  oleh @{owner.username}
                </Link>
              )}
            </div>
          </div>
          <p className="mt-3 text-sm text-white/55">
            {collection.description || "Koleksi pilihan komunitas Ryukomik."}
          </p>
          <p className="mt-3 text-xs text-white/35">
            {collection.items_count} judul ·{" "}
            {collection.visibility === "unlisted" ? "Tautan saja" : "Publik"}
          </p>
        </div>
      </section>

      {items.length === 0 ? (
        <div className="rk-card-soft rounded-xl py-12 text-center text-sm text-white/45">
          Belum ada komik di koleksi ini.
        </div>
      ) : (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {items.map((item) => {
            const thumb = item.image
              ? getProxiedThumbnailUrl(item.image, item.source) || item.image
              : "";
            return (
              <Link
                key={`${item.source}:${item.slug}`}
                href={
                  item.source === "meionovels"
                    ? `/novel/${item.slug}`
                    : `/komik/${item.source}/${item.slug}`
                }
                className="group min-w-0"
              >
                <div className="aspect-[3/4] overflow-hidden rounded-xl border border-white/10 bg-white/5">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={item.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-white/30">
                      <FiFolder />
                    </div>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-bold leading-snug">{item.title}</p>
              </Link>
            );
          })}
        </section>
      )}

      {cursor && (
        <button
          type="button"
          onClick={() => void load(true)}
          className="w-full rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] py-3 text-sm font-black hover:bg-[var(--surface-2)]"
        >
          Muat judul lain
        </button>
      )}
    </div>
  );
}
