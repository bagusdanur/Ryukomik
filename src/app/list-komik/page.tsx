import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { permanentRedirect } from "next/navigation";
import { cookies } from "next/headers";
import { buildCanonicalUrl, buildComicUrl, normalizeSource } from "@/lib/canonicalUrl";
import { DEFAULT_SOURCE, MANGA_SOURCES, PROJECT_SOURCES } from "@/config/sources";
import type { ListKomikItem } from "@/types/content";

export const revalidate = 600;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
type CatalogItem = ListKomikItem & { slug?: string };
type ListResponse = { data?: CatalogItem[]; meta?: { totalKomik?: number }; total?: number };

const value = (input: string | string[] | undefined) => (Array.isArray(input) ? input[0] : input);
const slugFromLink = (link?: string) => (link || "").split("/").filter(Boolean).at(-1) || "";

const CATALOG_SOURCES = [...MANGA_SOURCES, ...PROJECT_SOURCES];

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = await searchParams;
  const page = Math.max(1, Number(value(query.page)) || 1);
  const source = normalizeSource(value(query.source) || DEFAULT_SOURCE) || DEFAULT_SOURCE;
  const filtered = Boolean(value(query.huruf) || value(query.tipe));
  return {
    title: {
      absolute: `Daftar Komik Bahasa Indonesia${page > 1 ? ` Halaman ${page}` : ""} | Ryukomik`,
    },
    description:
      "Jelajahi daftar manga, manhwa, dan manhua bahasa Indonesia beserta status dan chapter terbarunya di Ryukomik.",
    alternates: {
      canonical: buildCanonicalUrl("/list-komik", {
        page: page > 1 ? page : undefined,
        source: source !== DEFAULT_SOURCE ? source : undefined,
      }),
    },
    robots: { index: !filtered, follow: true },
  };
}

export default async function KomikList({ searchParams }: Props) {
  const query = await searchParams;
  const rawPage = value(query.page);
  const page = Math.max(1, Number(rawPage) || 1);
  const source = normalizeSource(value(query.source) || DEFAULT_SOURCE) || DEFAULT_SOURCE;

  if (rawPage === "1") {
    permanentRedirect(
      source === DEFAULT_SOURCE ? "/list-komik" : `/list-komik?source=${encodeURIComponent(source)}`,
    );
  }

  const params = new URLSearchParams({ page: String(page) });
  const huruf = value(query.huruf);
  const tipe = value(query.tipe);
  if (huruf) params.set("huruf", huruf);
  if (tipe) params.set("tipe", tipe);

  let payload: ListResponse = {};
  try {
    const endpoint =
      source === "project"
        ? `https://ryukomik.com/api/project/pustaka?${params}`
        : `https://api.ryukomik.com/${source}/list?${params}`;
    const cookieHeader = (await cookies()).toString();
    const hideAdult = cookieHeader.includes("rk_hide_adult=1");
    const response = await fetch(
      endpoint,
      hideAdult
        ? { cache: "no-store", headers: { cookie: cookieHeader } }
        : { next: { revalidate: 600 } },
    );
    if (response.ok) payload = await response.json();
  } catch {
    /* fallback ke /pustaka di bawah */
  }

  if (!(payload.data || []).length) {
    try {
      const response = await fetch(
        `https://api.ryukomik.com/${source}/pustaka?${params}`,
        { next: { revalidate: 600 } },
      );
      if (response.ok) {
        const alt = (await response.json()) as {
          data?: Array<Record<string, unknown>>;
          total?: number;
          meta?: { totalItems?: number };
        };
        if (Array.isArray(alt.data) && alt.data.length) {
          payload = {
            data: alt.data.map((row) => ({
              slug: String(row.slug ?? ""),
              title: String(row.title ?? ""),
              image: String(row.image ?? row.thumbnail ?? ""),
              status: String(row.status ?? row.type ?? ""),
            })) as CatalogItem[],
            total: alt.meta?.totalItems ?? alt.total ?? alt.data.length,
          };
        }
      }
    } catch {
      /* biarkan kosong */
    }
  }

  const items = payload.data || [];
  const total = payload.meta?.totalKomik || payload.total || items.length;
  const pageUrl = (nextPage: number, nextSource = source) => {
    const next = new URLSearchParams();
    if (nextSource !== DEFAULT_SOURCE) next.set("source", nextSource);
    if (nextPage > 1) next.set("page", String(nextPage));
    return `/list-komik${next.size ? `?${next}` : ""}`;
  };

  return (
    <main className="rk-page rk-app-surface px-4 pb-24 pt-20 text-white">
      <div className="rk-shell">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-2)]/80">
              Katalog Komik
            </p>
            <h1 className="mt-0.5 text-2xl font-black text-white">Daftar Komik</h1>
          </div>
          <p className="text-xs font-semibold text-white/55">
            Total: <b className="text-white/90">{total}</b> · Halaman {page}
          </p>
        </div>

        {/* Source Switcher */}
        <div className="mb-5 flex flex-wrap gap-1.5">
          {CATALOG_SOURCES.map((src) => {
            const active = src.id === source;
            const label = src.id === "project" ? "Project" : `Source ${src.label}`;
            return (
              <Link
                key={src.id}
                prefetch={false}
                href={pageUrl(1, src.id)}
                className={`rounded-lg border px-3 py-2 text-[11px] font-black uppercase tracking-wider transition ${
                  active
                    ? src.id === "project"
                      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                      : "border-[var(--accent)]/60 bg-[var(--accent)]/20 text-white"
                    : "border-white/10 bg-[var(--surface-1)] text-white/60 hover:border-white/25 hover:text-white"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {items.length ? (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
            {items.map((item, index) => {
              const href = buildComicUrl(source, item.slug || slugFromLink(item.link)).replace(
                "https://ryukomik.com",
                "",
              );
              return (
                <Link key={`${href}-${index}`} prefetch={false} href={href} className="group block">
                  <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.04]">
                    <Image
                      src={item.image || "/icon.png"}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 33vw, 16vw"
                      className="object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs font-bold leading-snug text-white/90 group-hover:text-[var(--accent-2)] sm:text-sm">
                    {item.title}
                  </p>
                  {item.status && (
                    <p className="mt-0.5 truncate text-[11px] font-medium text-white/50">
                      {item.status}
                    </p>
                  )}
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rk-state rounded-xl px-5 py-10 text-center text-sm text-white/60">
            Daftar komik untuk source ini sementara belum tersedia. Coba pilih source lain di atas.
          </div>
        )}

        <nav
          aria-label="Pagination"
          className="mt-8 flex items-center justify-between border-t border-white/10 pt-6"
        >
          {page > 1 ? (
            <Link
              rel="prev"
              href={pageUrl(page - 1)}
              className="rounded-lg border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-black uppercase tracking-wider text-white/85 transition hover:bg-white/[0.1]"
            >
              ← Prev
            </Link>
          ) : (
            <span className="cursor-not-allowed rounded-lg border border-white/5 bg-white/[0.02] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white/25">
              ← Prev
            </span>
          )}

          <span className="flex h-8 min-w-[2.25rem] items-center justify-center rounded-lg bg-[var(--accent)] px-2.5 text-xs font-black text-white">
            {page}
          </span>

          {items.length > 0 ? (
            <Link
              rel="next"
              href={pageUrl(page + 1)}
              className="rounded-lg border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-black uppercase tracking-wider text-white/85 transition hover:bg-white/[0.1]"
            >
              Next →
            </Link>
          ) : (
            <span className="cursor-not-allowed rounded-lg border border-white/5 bg-white/[0.02] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white/25">
              Next →
            </span>
          )}
        </nav>
      </div>
    </main>
  );
}
