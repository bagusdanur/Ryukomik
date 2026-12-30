"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FiFolder,
  FiGlobe,
  FiGrid,
  FiLock,
  FiPlus,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import type { FormEvent } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { getProxiedThumbnailUrl } from "@/lib/imageProxy";
import Button from "@/components/Button";
import { getSession } from "@/lib/auth/getSession";

const COLLECTION_KEY = "comic_collections";

/** Semua operasi koleksi kini ke API kita (Postgres lokal), bukan Supabase. */
async function collectionFetch<T>(path: string, init: RequestInit = {}): Promise<T | null> {
  try {
    const { data } = await getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    const res = await fetch(path, {
      ...init,
      headers: { "content-type": "application/json", authorization: `Bearer ${token}`, ...(init.headers || {}) },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
const cloudItemCache = new Map<string, NormalizedBookmark[]>();

type BookmarkItem = {
  slug: string;
  source?: string;
  title?: string;
  image?: string;
};

type NormalizedBookmark = {
  slug: string;
  source: string;
  title: string;
  image: string;
  /** Kapan ditambahkan ke koleksi (untuk urutan). */
  addedAt?: number;
  /** Tanggal update seri terakhir (untuk urutan "komik terupdate"). */
  seriesUpdatedAt?: number;
};

type ComicCollection = {
  id: string;
  name: string;
  is_public?: boolean;
  items: NormalizedBookmark[];
  createdAt?: number;
  updatedAt?: number;
};

type CloudCollectionRow = {
  id: string;
  name: string;
  is_public?: boolean;
  created_at: string;
  updated_at: string;
};

type CloudCollectionItemRow = BookmarkItem & {
  collection_id: string;
  position?: number;
  created_at?: string;
  latest_chapter_at?: string;
};

type CollectionTabProps = {
  search?: string;
};

function makeId() {
  return `collection-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeBookmark(item: BookmarkItem): NormalizedBookmark {
  const raw = item as BookmarkItem & { created_at?: string; latest_chapter_at?: string };
  const added = raw.created_at ? Date.parse(raw.created_at) : NaN;
  const updated = raw.latest_chapter_at ? Date.parse(raw.latest_chapter_at) : NaN;
  return {
    slug: item.slug,
    source: item.source || "komiku",
    title: item.title || "Unknown",
    image: item.image || "",
    addedAt: Number.isFinite(added) ? added : undefined,
    seriesUpdatedAt: Number.isFinite(updated) ? updated : undefined,
  };
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

function normalizeCloudCollection(
  collection: CloudCollectionRow,
  itemsByCollection: Map<string, NormalizedBookmark[]>,
): ComicCollection {
  return {
    id: collection.id,
    name: collection.name,
    is_public: collection.is_public,
    items: itemsByCollection.get(collection.id) || [],
    createdAt: new Date(collection.created_at).getTime(),
    updatedAt: new Date(collection.updated_at).getTime(),
  };
}

export default function CollectionTab({ search = "" }: CollectionTabProps) {
  const { user } = useSupabaseUser();
  const [collections, setCollections] = useState<ComicCollection[]>([]);
  const [bookmarks, setBookmarks] = useState<NormalizedBookmark[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [hasLocalCollections, setHasLocalCollections] = useState(false);
  const [itemSort, setItemSort] = useState<"newest" | "updated" | "oldest">("newest");

  useEffect(() => {
    loadCollections();
    window.addEventListener("bookmark-updated", loadCollections);
    return () => window.removeEventListener("bookmark-updated", loadCollections);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function loadCloudCollectionItems(collectionId: string, force = false) {
    if (!user?.id || !collectionId) return [];

    const cached = cloudItemCache.get(collectionId);
    if (!force && cached) return cached;

    setItemsLoading(true);
    try {
      const payload = await collectionFetch<{ items?: CloudCollectionItemRow[] }>(
        `/api/collections/${encodeURIComponent(collectionId)}/items`,
      );
      const items = ((payload?.items || []) as CloudCollectionItemRow[]).map(normalizeBookmark);
      cloudItemCache.set(collectionId, items);
      setCollections((current) =>
        current.map((collection) =>
          collection.id === collectionId ? { ...collection, items } : collection,
        ),
      );
      return items;
    } finally {
      setItemsLoading(false);
    }
  }

  async function loadCollections() {
    const savedBookmarks = readJSON<BookmarkItem[]>("bookmarks", []).map(normalizeBookmark);
    const localCollections = readJSON<ComicCollection[]>(COLLECTION_KEY, []);
    setBookmarks(savedBookmarks);
    setHasLocalCollections(localCollections.length > 0);
    setLoading(true);

    if (!user?.id) {
      setCloudReady(false);
      setCollections(localCollections);
      syncActiveCollection(localCollections);
      setLoading(false);
      return;
    }

    const listPayload = await collectionFetch<{ collections?: CloudCollectionRow[] }>("/api/collections");
    const cloudCollections = listPayload?.collections ?? null;
    const error = listPayload ? null : new Error("gagal memuat koleksi");

    if (error) {
      setCloudReady(false);
      setCollections(localCollections);
      syncActiveCollection(localCollections);
      setLoading(false);
      return;
    }

    const collectionRows = (cloudCollections || []) as CloudCollectionRow[];
    const itemsByCollection = new Map<string, NormalizedBookmark[]>();
    collectionRows.forEach((collection) => {
      const cachedItems = cloudItemCache.get(collection.id);
      if (cachedItems) itemsByCollection.set(collection.id, cachedItems);
    });

    const normalized = collectionRows.map((collection) =>
      normalizeCloudCollection(collection, itemsByCollection),
    );
    const nextActiveId =
      activeId && normalized.some((item) => item.id === activeId)
        ? activeId
        : normalized[0]?.id || null;

    setCloudReady(true);
    setCollections(normalized);
    setActiveId(nextActiveId);
    setLoading(false);
    if (nextActiveId) void loadCloudCollectionItems(nextActiveId);
  }

  function syncActiveCollection(nextCollections: ComicCollection[]) {
    setActiveId((current) => {
      if (current && nextCollections.some((item) => item.id === current)) {
        return current;
      }
      return nextCollections[0]?.id || null;
    });
  }

  function saveLocalCollections(next: ComicCollection[]) {
    setCollections(next);
    localStorage.setItem(COLLECTION_KEY, JSON.stringify(next));
    syncActiveCollection(next);
  }

  async function migrateLocalCollections() {
    if (!user?.id || !cloudReady) return;
    const localCollections = readJSON<ComicCollection[]>(COLLECTION_KEY, []);
    if (localCollections.length === 0) return;

    for (const collection of localCollections) {
      const created = await collectionFetch<{ id?: string }>("/api/collections", {
        method: "POST",
        body: JSON.stringify({ name: collection.name, isPublic: collection.is_public !== false }),
      });

      if (created?.id && collection.items?.length) {
        await collectionFetch(`/api/collections/${encodeURIComponent(created.id)}/items`, {
          method: "POST",
          body: JSON.stringify({
            items: collection.items.map((item, index) => ({ ...normalizeBookmark(item), position: index })),
          }),
        });
        cloudItemCache.delete(created.id);
      }
    }

    localStorage.removeItem(COLLECTION_KEY);
    await loadCollections();
  }

  const activeCollection = useMemo(
    () => collections.find((item) => item.id === activeId) || null,
    [activeId, collections],
  );

  useEffect(() => {
    if (!cloudReady || !user?.id || !activeId) return;
    void loadCloudCollectionItems(activeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, cloudReady, user?.id]);

  const filteredCollections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return collections;

    return collections.filter((collection) => {
      const itemText = collection.items
        ?.map((item) => item.title)
        .join(" ")
        .toLowerCase();
      return collection.name.toLowerCase().includes(q) || itemText?.includes(q);
    });
  }, [collections, search]);

  const filteredItems = useMemo(() => {
    const items = activeCollection?.items || [];
    const q = search.trim().toLowerCase();
    const filtered = q ? items.filter((item) => item.title.toLowerCase().includes(q)) : items;
    // Salin dulu: array dari state tidak boleh di-sort in-place.
    const sorted = [...filtered];
    if (itemSort === "oldest") {
      sorted.sort((a, b) => (a.addedAt ?? 0) - (b.addedAt ?? 0));
    } else if (itemSort === "updated") {
      // Item tanpa tanggal update ditaruh paling bawah, bukan dibuang.
      sorted.sort((a, b) => (b.seriesUpdatedAt ?? 0) - (a.seriesUpdatedAt ?? 0));
    } else {
      sorted.sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
    }
    return sorted;
  }, [activeCollection, search, itemSort]);

  const availableBookmarks = useMemo(() => {
    const selected = new Set(
      activeCollection?.items?.map((item) => `${item.source}:${item.slug}`) || [],
    );
    return bookmarks.filter((item) => !selected.has(`${item.source}:${item.slug}`));
  }, [activeCollection, bookmarks]);

  async function createCollection(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;

    if (cloudReady && user?.id) {
      const created = await collectionFetch<{ id?: string }>("/api/collections", {
        method: "POST",
        body: JSON.stringify({ name, isPublic: true }),
      });
      setNewName("");
      if (created?.id) setActiveId(created.id);
      await loadCollections();
      return;
    }

    const now = Date.now();
    const collection = {
      id: makeId(),
      name,
      is_public: true,
      items: [],
      createdAt: now,
      updatedAt: now,
    };

    saveLocalCollections([collection, ...collections]);
    setActiveId(collection.id);
    setNewName("");
  }

  async function deleteCollection(id: string) {
    if (cloudReady && user?.id) {
      await collectionFetch(`/api/collections/${encodeURIComponent(id)}`, { method: "DELETE" });
      cloudItemCache.delete(id);
      await loadCollections();
      return;
    }

    saveLocalCollections(collections.filter((item) => item.id !== id));
  }

  async function addBookmark(item: BookmarkItem) {
    if (!activeCollection) return;
    const normalized = normalizeBookmark(item);

    if (cloudReady && user?.id) {
      await collectionFetch(`/api/collections/${encodeURIComponent(activeCollection.id)}/items`, {
        method: "POST",
        body: JSON.stringify({ item: { ...normalized, position: 0 } }),
      });
      cloudItemCache.delete(activeCollection.id);
      await loadCollections();
      await loadCloudCollectionItems(activeCollection.id, true);
      return;
    }

    const next = collections.map((collection) => {
      if (collection.id !== activeCollection.id) return collection;
      return {
        ...collection,
        items: [normalized, ...(collection.items || [])],
        updatedAt: Date.now(),
      };
    });

    saveLocalCollections(next);
  }

  async function removeItem(item: NormalizedBookmark) {
    if (!activeCollection) return;

    if (cloudReady && user?.id) {
      const params = new URLSearchParams({ slug: item.slug, source: item.source || "komiku" });
      await collectionFetch(
        `/api/collections/${encodeURIComponent(activeCollection.id)}/items?${params.toString()}`,
        { method: "DELETE" },
      );
      cloudItemCache.delete(activeCollection.id);
      await loadCollections();
      await loadCloudCollectionItems(activeCollection.id, true);
      return;
    }

    const next = collections.map((collection) => {
      if (collection.id !== activeCollection.id) return collection;
      return {
        ...collection,
        items: (collection.items || []).filter(
          (saved) =>
            saved.slug !== item.slug || (saved.source || "komiku") !== item.source,
        ),
        updatedAt: Date.now(),
      };
    });

    saveLocalCollections(next);
  }

  async function togglePublic(collection: ComicCollection) {
    const nextPublic = collection.is_public === false;

    if (cloudReady && user?.id) {
      await collectionFetch(`/api/collections/${encodeURIComponent(collection.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ isPublic: nextPublic }),
      });
      await loadCollections();
      return;
    }

    saveLocalCollections(
      collections.map((item) =>
        item.id === collection.id ? { ...item, is_public: nextPublic } : item,
      ),
    );
  }

  if (loading) {
    return (
      <div className="rk-card-soft rounded-xl py-10 text-center text-sm text-white/60">
        Memuat koleksi...
      </div>
    );
  }

  if (collections.length === 0) {
    return (
      <div className="rk-card-soft rounded-xl px-5 py-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[color:color-mix(in_srgb,var(--accent-2)_15%,transparent)] bg-[color:color-mix(in_srgb,var(--accent-2)_10%,transparent)] text-[var(--accent-2)]">
          <FiFolder size={24} />
        </div>
        <h2 className="text-center text-lg font-black">Buat koleksi pertama</h2>
        <p className="mx-auto mt-2 max-w-sm text-center text-sm leading-relaxed text-white/65">
          {cloudReady
            ? "Koleksi akan tersimpan di akun dan bisa tampil di profil publik."
            : "Login untuk menyimpan koleksi ke akun dan menampilkannya di profil publik."}
        </p>
        {hasLocalCollections && cloudReady && (
          <Button
            variant="ghost"
            onClick={migrateLocalCollections}
            className="mx-auto mt-4 flex rounded-lg px-4 py-2 text-sm font-bold"
          >
            Import Koleksi Lokal
          </Button>
        )}
        <form onSubmit={createCollection} className="mx-auto mt-6 flex max-w-sm gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nama koleksi"
            className="rk-input min-w-0 flex-1 rounded-lg px-3 py-2.5 text-sm"
          />
          <Button className="rounded-lg px-4 py-2.5 font-bold">
            <FiPlus />
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {hasLocalCollections && cloudReady && (
        <Button
          variant="ghost"
          onClick={migrateLocalCollections}
          className="w-full rounded-lg py-2 text-sm font-bold"
        >
          Import Koleksi Lokal ke Akun
        </Button>
      )}

      {!cloudReady && (
        <div className="rounded-xl border border-[color:color-mix(in_srgb,var(--accent-3)_20%,transparent)] bg-[color:color-mix(in_srgb,var(--accent-3)_10%,transparent)] px-4 py-3 text-xs text-[color:color-mix(in_srgb,var(--accent-3)_82%,white)]">
          Mode lokal aktif. Login untuk menyinkronkan koleksi ke akun kamu.
        </div>
      )}

      <form onSubmit={createCollection} className="flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Koleksi baru..."
          className="rk-input min-w-0 flex-1 rounded-lg px-3 py-2.5 text-sm"
        />
        <Button className="flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold">
          <FiPlus size={16} />
          Buat
        </Button>
      </form>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {filteredCollections.map((collection) => (
          <button
            key={collection.id}
            onClick={() => setActiveId(collection.id)}
            className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              activeId === collection.id
                ? "border-[color:color-mix(in_srgb,var(--accent-2)_25%,transparent)] bg-[color:color-mix(in_srgb,var(--accent-2)_10%,transparent)] text-[var(--accent-2)]"
                : "border-white/[0.08] bg-white/[0.04] text-white/65 hover:text-white"
            }`}
          >
            <FiFolder size={15} />
            <span>{collection.name}</span>
            <span className="text-xs text-white/50">
              {collection.items?.length || 0}
            </span>
          </button>
        ))}
      </div>

      {!activeCollection ? (
        <p className="rk-card-soft rounded-xl py-10 text-center text-white/60">
          Koleksi tidak ditemukan
        </p>
      ) : (
        <div className="rk-card-soft rounded-xl p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-black">{activeCollection.name}</h2>
              <p className="mt-0.5 text-xs text-white/60">
                {activeCollection.items?.length || 0} komik
              </p>
              <p className="mt-1 text-[11px] text-white/55">
                {activeCollection.is_public === false
                  ? "Disembunyikan dari profil publik"
                  : "Tampil di profil publik"}
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => togglePublic(activeCollection)}
                className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-bold transition ${
                  activeCollection.is_public === false
                    ? "border-[color:color-mix(in_srgb,var(--accent-3)_20%,transparent)] bg-[color:color-mix(in_srgb,var(--accent-3)_10%,transparent)] text-[color:color-mix(in_srgb,var(--accent-3)_72%,white)]"
                    : "border-[color:color-mix(in_srgb,var(--accent-2)_25%,transparent)] bg-[color:color-mix(in_srgb,var(--accent-2)_10%,transparent)] text-[var(--accent-2)]"
                }`}
                title={
                  activeCollection.is_public === false
                    ? "Koleksi privat, tidak tampil di profil publik"
                    : "Koleksi publik, tampil di profil publik"
                }
              >
                {activeCollection.is_public === false ? (
                  <>
                    <FiLock size={14} />
                    Privat
                  </>
                ) : (
                  <>
                    <FiGlobe size={14} />
                    Publik
                  </>
                )}
              </button>
              <Button
                onClick={() => setPickerOpen(true)}
                className="flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold"
              >
                <FiPlus size={14} />
                Tambah
              </Button>
              <button
                onClick={() => deleteCollection(activeCollection.id)}
                className="grid h-9 w-9 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-white/60 hover:border-[color:color-mix(in_srgb,var(--accent-3)_30%,transparent)] hover:text-[var(--accent-3)]"
                title="Hapus koleksi"
              >
                <FiTrash2 size={15} />
              </button>
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/55">
              Urutkan
            </span>
            {([
              ["newest", "Terbaru ditambahkan"],
              ["updated", "Komik terupdate"],
              ["oldest", "Terlama"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setItemSort(key)}
                className={`rounded-md border px-2.5 py-1 text-[10.5px] font-bold transition ${
                  itemSort === key
                    ? "border-[color:color-mix(in_srgb,var(--accent-2)_30%,transparent)] bg-[color:color-mix(in_srgb,var(--accent-2)_12%,transparent)] text-[var(--accent-2)]"
                    : "border-white/[0.08] bg-white/[0.04] text-white/60 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.12] py-10 text-center text-sm text-white/60">
              {itemsLoading ? "Memuat isi koleksi..." : "Belum ada komik di koleksi ini"}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {filteredItems.map((item) => (
                <div key={`${item.source}:${item.slug}`} className="group relative">
                  <button
                    onClick={() => removeItem(item)}
                    className="absolute left-1.5 top-1.5 z-10 rounded-md bg-[color:color-mix(in_srgb,var(--accent-3)_90%,black)] p-1.5 text-xs text-white"
                    title="Hapus dari koleksi"
                  >
                    <FiX />
                  </button>
                  <a
                    href={
                      item.source === "meionovels"
                        ? `/novel/${item.slug}`
                        : `/komik/${item.source || "komiku"}/${item.slug}`
                    }
                  >
                    <div className="aspect-[3/4] overflow-hidden rounded-[10px] border border-white/[0.08] bg-white/[0.04]">
                      {item.image ? (
                        <img
                          referrerPolicy="no-referrer"
                          src={getProxiedThumbnailUrl(item.image, item.source)}
                          className="h-full w-full object-cover"
                          alt={item.title}
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-white/35">
                          <FiGrid size={24} />
                        </div>
                      )}
                    </div>
                    <p className="mt-2 line-clamp-2 text-[13px] font-bold leading-snug text-white/90 group-hover:text-[var(--accent-2)]">
                      {item.title}
                    </p>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 pb-24 sm:pb-4">
          <div className="rk-card max-h-[72vh] w-full max-w-lg overflow-hidden rounded-xl border border-[var(--line-strong)] text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] p-4">
              <div>
                <h3 className="font-bold">Tambah dari Favorite</h3>
                <p className="mt-0.5 text-xs text-white/60">
                  {availableBookmarks.length} komik tersedia
                </p>
              </div>
              <button
                onClick={() => setPickerOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.06] text-white/70 hover:text-white"
              >
                <FiX />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-3">
              {availableBookmarks.length === 0 ? (
                <p className="py-8 text-center text-sm text-white/60">
                  Semua favorite sudah masuk koleksi ini
                </p>
              ) : (
                <div className="space-y-1.5">
                  {availableBookmarks.map((item) => (
                    <button
                      key={`${item.source}:${item.slug}`}
                      onClick={() => addBookmark(item)}
                      className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-white/[0.06]"
                    >
                      <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-white/[0.05]">
                        {item.image && (
                          <img
                            referrerPolicy="no-referrer"
                            src={getProxiedThumbnailUrl(item.image, item.source)}
                            className="h-full w-full object-cover"
                            alt={item.title}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-semibold">
                          {item.title}
                        </p>
                      </div>
                      <FiPlus className="shrink-0 text-[var(--accent-2)]" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
