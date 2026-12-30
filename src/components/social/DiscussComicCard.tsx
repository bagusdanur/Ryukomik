"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { FiArrowRight, FiMessageCircle, FiSend, FiX } from "react-icons/fi";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { socialFetch } from "@/lib/social/client";
import { SITE_URL } from "@/lib/canonicalUrl";
import AdultCoverGuard from "@/components/adult/AdultCoverGuard";

type Props = {
  title: string;
  source: string;
  slug: string;
  thumbnail?: string | null;
  /** Komik bertanda 18+ → postingan diskusi ikut diblur. */
  isAdult?: boolean;
};

export default function DiscussComicCard({ title, source, slug, thumbnail, isAdult = false }: Props) {
  const { user, loading: userLoading } = useSupabaseUser();
  const [open, setOpen] = useState(false);
  const [opinion, setOpinion] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [createdId, setCreatedId] = useState<string | null>(null);
  const comicUrl = `${SITE_URL}/komik/${encodeURIComponent(source)}/${encodeURIComponent(slug)}`;
  const mediaUrl = thumbnail?.startsWith("https://") ? thumbnail : null;
  const content = useMemo(() => {
    const intro = `Lagi baca ${title}`;
    const body = opinion.trim();
    return `${intro}${body ? `\n\n${body}` : ""}\n\n${comicUrl}`.slice(0, 500);
  }, [comicUrl, opinion, title]);

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!user || sending) return;
    setSending(true);
    setError("");
    try {
      const result = await socialFetch<{ post: { id: string } }>("/api/social/posts", {
        method: "POST",
        body: JSON.stringify({ content, image_url: mediaUrl, visibility: "public", is_sensitive: isAdult }),
      });
      setCreatedId(result.post.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Diskusi gagal diterbitkan.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <section className="rk-shell mt-5 px-3 sm:mt-6 sm:px-4">
        <div className="rk-card rounded-xl border-l-[3px] border-l-[var(--accent)] p-3.5 sm:p-4">
          <div className="flex items-center gap-3.5">
            {thumbnail && (
              <div className="hidden h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] sm:block">
                <AdultCoverGuard adult={isAdult} revealKey={`discuss-${source}-${slug}`}>
                  <img src={thumbnail} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                </AdultCoverGuard>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--accent-2)]">Komunitas</p>
              <h2 className="mt-0.5 text-[14.5px] font-bold text-[var(--foreground)] sm:text-[15.5px]">
                Bahas komik ini di komunitas
              </h2>
              <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-[var(--muted)]">
                Bagikan teori, ulasan, atau rekomendasimu tentang {title} ke pembaca lain.
              </p>
            </div>
            <button
              type="button"
              disabled={userLoading}
              onClick={() => setOpen(true)}
              className="rk-btn-primary inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-[12px] font-bold transition hover:opacity-90 disabled:opacity-50"
            >
              <FiMessageCircle size={14} /> Bahas <FiArrowRight size={13} className="hidden sm:block" />
            </button>
          </div>
        </div>
      </section>

      {open && (
        <div className="fixed inset-0 z-[90] grid place-items-end bg-black/75 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-4">
          <button type="button" aria-label="Tutup" onClick={() => setOpen(false)} className="absolute inset-0" />
          <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-t-xl border border-[var(--line-strong)] bg-[var(--surface-1)] shadow-2xl sm:rounded-xl">
            <div className="flex items-center justify-between border-b border-[var(--line-soft)] px-4 py-3">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-[var(--accent-2)]">Posting ke Komunitas</p>
                <h2 className="mt-0.5 truncate text-[14px] font-bold text-[var(--foreground)]">Bahas {title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--line-soft)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
              >
                <FiX size={15} />
              </button>
            </div>

            {createdId ? (
              <div className="p-5 text-center">
                <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-[color:color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_14%,transparent)] text-[var(--accent-2)]">
                  <FiMessageCircle size={18} />
                </div>
                <h3 className="mt-3 text-[15px] font-bold text-[var(--foreground)]">Diskusi berhasil diterbitkan</h3>
                <p className="mt-1 text-[12.5px] text-[var(--muted)]">Postinganmu sekarang tampil di timeline komunitas.</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="min-h-[38px] rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] text-[12px] font-bold text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                  >
                    Tetap di sini
                  </button>
                  <Link
                    href={`/post/${createdId}`}
                    className="rk-btn-primary inline-flex min-h-[38px] items-center justify-center rounded-xl text-[12px] font-bold hover:opacity-90"
                  >
                    Lihat postingan
                  </Link>
                </div>
              </div>
            ) : user ? (
              <form onSubmit={publish} className="p-4">
                <div className="flex gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
                  {thumbnail && (
                    <img
                      src={thumbnail}
                      alt=""
                      className={`h-20 w-14 shrink-0 rounded-lg object-cover ${isAdult ? "blur-md brightness-[.5]" : ""}`}
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-[13px] font-bold text-[var(--foreground)]">{title}</p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[var(--accent-2)]">{source}</p>
                  </div>
                </div>
                <textarea
                  value={opinion}
                  onChange={(event) => setOpinion(event.target.value.slice(0, 360))}
                  disabled={sending}
                  rows={5}
                  autoFocus
                  placeholder="Tulis pendapat, teori, atau alasan kamu merekomendasikan komik ini…"
                  className="rk-input mt-3 w-full resize-none rounded-xl p-3.5 text-[13px]"
                />
                <div className="mt-1 flex justify-between text-[10.5px] text-[var(--muted-soft)]">
                  <span>Judul dan tautan komik ditambahkan otomatis</span>
                  <span className="tabular-nums">{opinion.length}/360</span>
                </div>
                {isAdult && (
                  <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-[11px] leading-relaxed text-rose-300">
                    Komik ini bertanda <b>18+</b> — gambar diskusi otomatis diblur untuk pembaca yang mengaktifkan filter 18+.
                  </p>
                )}
                {error && (
                  <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-[12px] text-rose-300">
                    {error}
                  </p>
                )}
                <button
                  disabled={sending}
                  className="rk-btn-primary mt-4 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl text-[13px] font-bold transition hover:opacity-90 disabled:opacity-50"
                >
                  <FiSend size={13} />
                  {sending ? "Menerbitkan…" : "Terbitkan diskusi"}
                </button>
              </form>
            ) : (
              <div className="p-5 text-center">
                <h3 className="text-[15px] font-bold text-[var(--foreground)]">Masuk untuk ikut berdiskusi</h3>
                <p className="mt-1.5 text-[12.5px] text-[var(--muted)]">
                  Gunakan akun Ryukomik kamu untuk membuat postingan komunitas.
                </p>
                <Link
                  href="/setting"
                  className="rk-btn-primary mt-4 inline-flex min-h-[40px] w-full items-center justify-center rounded-xl text-[13px] font-bold hover:opacity-90"
                >
                  Masuk ke akun
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
