"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { FiCheckCircle, FiImage, FiLock, FiTrash2 } from "react-icons/fi";
import UserAvatar from "@/components/UserAvatar";
import ExclusiveCommentWallpaper from "@/components/ExclusiveCommentWallpaper";
import BorderGallery, { type EquippedCosmeticsSnapshot } from "@/components/border/BorderGallery";
import ProfileTitleBadge from "@/components/rewards/ProfileTitleBadge";
import CosmeticCardSurface from "@/components/rewards/CosmeticCardSurface";
import { socialFetch } from "@/lib/social/client";
import {
  bannerPresetSvgDataUri,
  resolveBannerPreset,
  resolveExclusiveBanner,
  resolveNameColor,
  resolveVisualType,
} from "@/lib/cosmetics";

type Profile = {
  username: string;
  bio?: string | null;
  avatar_url?: string | null;
  avatar_border?: string | null;
  banner_url?: string | null;
  banner_preset?: string | null;
  name_color?: string | null;
  comment_bubble?: string | null;
  profile_title?: string | null;
  role?: string | null;
  is_premium?: boolean | null;
  premium_until?: string | null;
};

export default function SocialProfileEditor() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ownsCustomBanner, setOwnsCustomBanner] = useState(false);
  const [bannerImgError, setBannerImgError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    socialFetch<{ profile: Profile; owns_custom_banner?: boolean; is_admin?: boolean }>("/api/social/me/profile")
      .then((result) => {
        setProfile(result.profile);
        setOwnsCustomBanner(Boolean(result.owns_custom_banner || result.is_admin));
      })
      .catch((error) => {
        setIsError(true);
        setMessage(error.message);
      });
  }, []);

  if (!profile) {
    return (
      <div className="rk-card rounded-xl p-8 text-center text-sm text-[var(--muted-soft)]">
        {message || "Memuat profil…"}
      </div>
    );
  }

  const update = <K extends keyof Profile>(key: K, value: Profile[K]) =>
    setProfile((current) => (current ? { ...current, [key]: value } : current));

  const handleEquippedChange = (patch: EquippedCosmeticsSnapshot) => {
    setProfile((current) => (current ? { ...current, ...patch } : current));
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setIsError(false);
    try {
      const cleanBanner = (profile?.banner_url || "").trim() || null;
      const res = await socialFetch<{ banner_url?: string | null; banner_preset?: string | null }>(
        "/api/social/me/profile",
        {
          method: "PATCH",
          body: JSON.stringify({
            bio: profile?.bio,
            banner_url: cleanBanner,
          }),
        },
      );
      setProfile((current) =>
        current
          ? {
              ...current,
              banner_url: res.banner_url ?? cleanBanner,
              banner_preset: "banner_preset" in res ? (res.banner_preset ?? null) : current.banner_preset,
            }
          : current,
      );
      setMessage(
        cleanBanner
          ? "Bio & URL banner kustom dipasang di profil, kartu komentar, dan postingan sosial."
          : "Bio & pengaturan banner berhasil disimpan.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  const trimmedBannerUrl = (profile.banner_url || "").trim();
  const isValidHttpsBanner = trimmedBannerUrl.startsWith("https://");
  const explicitExclusive = resolveExclusiveBanner(profile.banner_preset);
  const bannerPreset = !explicitExclusive ? resolveBannerPreset(profile.banner_preset) : null;
  const showCustomBannerUrl = !explicitExclusive && !bannerPreset && isValidHttpsBanner;
  const visualType = resolveVisualType(profile);
  const effectiveExclusiveType = explicitExclusive
    ? explicitExclusive.wallpaperType
    : !bannerPreset && !showCustomBannerUrl && profile.banner_preset !== "none" && visualType !== "normal"
      ? visualType
      : null;
  const nameColor = resolveNameColor(profile.name_color);

  return (
    <div className="space-y-5 pb-10">
      {/* Pratinjau Langsung Profil & Kartu Komentar/Sosial */}
      <div className="rk-card overflow-hidden rounded-xl">
        <div
          className="relative h-28 overflow-hidden bg-[var(--surface-2)]"
          style={
            bannerPreset
              ? {
                  backgroundColor: bannerPreset.bg,
                  backgroundImage: bannerPresetSvgDataUri(bannerPreset),
                  backgroundSize: "44px 44px",
                }
              : undefined
          }
        >
          {showCustomBannerUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={trimmedBannerUrl}
              alt=""
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          )}
          {effectiveExclusiveType && <ExclusiveCommentWallpaper type={effectiveExclusiveType} />}
          <div className="absolute inset-0 bg-black/25" />
        </div>

        <div className="-mt-10 flex h-32 items-center justify-center">
          <UserAvatar
            src={profile.avatar_url}
            name={profile.username}
            size={84}
            border={profile.avatar_border}
            alt="Pratinjau avatar"
          />
        </div>

        <div className="space-y-3 px-4 pb-5 text-center">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <h2
              className="text-lg font-black text-[var(--foreground)]"
              style={nameColor ? { color: nameColor } : undefined}
            >
              {profile.username}
            </h2>
            {profile.profile_title && <ProfileTitleBadge titleId={profile.profile_title} />}
          </div>
          <p className="text-[10.5px] font-semibold uppercase tracking-widest text-[var(--muted-soft)]">
            Pratinjau profil &amp; kartu komentar / sosial
          </p>

          <div className="mx-auto max-w-md text-left">
            <CosmeticCardSurface
              as="div"
              variant="card"
              visualType={visualType}
              commentBubble={profile.comment_bubble}
              bannerUrl={isValidHttpsBanner ? trimmedBannerUrl : null}
              bannerPreset={profile.banner_preset}
              className="p-3"
            >
              <div className="relative z-[1] flex items-start gap-2.5">
                <UserAvatar
                  src={profile.avatar_url}
                  name={profile.username}
                  size={34}
                  border={profile.avatar_border}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="truncate text-[12.5px] font-black text-white"
                      style={nameColor ? { color: nameColor } : undefined}
                    >
                      {profile.username}
                    </span>
                    <span className="text-[10px] text-white/45">Baru saja</span>
                  </div>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-white/85">
                    Pratinjau tampilan kartu komentar &amp; postingan sosialmu dengan banner aktif.
                  </p>
                </div>
              </div>
            </CosmeticCardSurface>
          </div>
        </div>
      </div>

      {/* Form Bio & Banner URL Kustom (Langsung Mudah Diakses) */}
      <form id="custom-banner-form" onSubmit={save} className="rk-card space-y-4 rounded-xl p-4">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--line-soft)] pb-3">
          <div>
            <h3 className="text-[14px] font-black text-[var(--foreground)]">Bio &amp; Banner URL Sendiri</h3>
            <p className="mt-0.5 text-[11.5px] text-[var(--muted-soft)]">
              Banner URL kustom tampil di <strong className="text-[var(--foreground)]">header profil</strong>,{" "}
              <strong className="text-[var(--foreground)]">kartu komentar</strong>, dan{" "}
              <strong className="text-[var(--foreground)]">postingan timeline sosial</strong>.
            </p>
          </div>
          {ownsCustomBanner ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[10.5px] font-bold text-emerald-400">
              <FiCheckCircle size={12} /> Siap dipasang
            </span>
          ) : (
            <Link
              href="/komunitas?tab=shards&view=toko&cat=banner"
              className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[10.5px] font-bold text-amber-400 hover:border-amber-400"
            >
              <FiLock size={11} /> Beli Lisensi di Toko
            </Link>
          )}
        </div>

        <div className="space-y-2.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="custom-banner-url-input" className="flex items-center gap-1.5 text-xs font-bold text-[var(--foreground)]">
              <FiImage size={13} className="text-[var(--accent-2)]" />
              Link Gambar / GIF Banner (HTTPS)
            </label>
            {trimmedBannerUrl && (
              <button
                type="button"
                onClick={() => {
                  update("banner_url", "");
                  setBannerImgError(false);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 hover:text-rose-300"
              >
                <FiTrash2 size={11} /> Hapus URL
              </button>
            )}
          </div>

          <input
            id="custom-banner-url-input"
            type="url"
            value={profile.banner_url || ""}
            onChange={(event) => {
              const nextVal = event.target.value;
              setBannerImgError(false);
              setProfile((current) =>
                current
                  ? {
                      ...current,
                      banner_url: nextVal,
                      // Pratinjau langsung memprioritaskan URL yang baru diketik saat format HTTPS valid
                      banner_preset: nextVal.trim().startsWith("https://") ? null : current.banner_preset,
                    }
                  : current,
              );
            }}
            placeholder="https://contoh.com/banner-kamu.jpg atau .gif"
            className="rk-input w-full rounded-lg px-3 py-2.5 text-sm"
          />

          <p className="text-[11px] leading-relaxed text-[var(--muted-soft)]">
            Tempel link langsung gambar/GIF (berakhiran `.jpg`, `.png`, `.webp`, atau `.gif` dengan `https://`). Saat kamu simpan URL baru, preset banner lain akan otomatis diganti oleh banner pilihanmu.
          </p>

          {isValidHttpsBanner && (
            <div className="overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)]">
              <div className="relative h-20 w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={trimmedBannerUrl}
                  alt="Pratinjau URL banner"
                  referrerPolicy="no-referrer"
                  onLoad={() => setBannerImgError(false)}
                  onError={() => setBannerImgError(true)}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                <span className="absolute bottom-1.5 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white/90">
                  {bannerImgError ? "Gambar gagal dimuat — cek link langsung HTTPS" : "Pratinjau URL banner siap dipakai"}
                </span>
              </div>
            </div>
          )}

          {trimmedBannerUrl && !isValidHttpsBanner && (
            <p className="text-[11px] font-semibold text-amber-400">
              URL banner harus diawali dengan `https://`.
            </p>
          )}
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-[var(--muted)]">
            Bio · maksimal 280 karakter
          </span>
          <textarea
            value={profile.bio || ""}
            onChange={(event) => update("bio", event.target.value.slice(0, 280))}
            rows={3}
            className="rk-input w-full rounded-lg p-3 text-sm"
          />
          <span className="mt-1 block text-right text-[10.5px] tabular-nums text-[var(--muted-soft)]">
            {profile.bio?.length || 0}/280
          </span>
        </label>

        {message && (
          <p
            className={`rounded-lg border px-3.5 py-2.5 text-[12px] font-semibold ${
              isError
                ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
                : "border-[var(--line-strong)] bg-[var(--surface-0)] text-[var(--foreground)]"
            }`}
          >
            {message}
          </p>
        )}

        <button
          disabled={saving}
          className="rk-btn-primary w-full rounded-lg py-2.5 text-sm font-black disabled:opacity-50"
        >
          {saving ? "Menyimpan…" : "Simpan & Pasang Bio / Banner"}
        </button>
      </form>

      {/* Inventaris Kosmetik Terpadu (Frame, Warna Nama, Gelembung, Banner, Gelar) */}
      <section className="rk-card space-y-3 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-3">
          <div>
            <h3 className="text-[14px] font-black text-[var(--foreground)]">Inventaris Kosmetik</h3>
            <p className="text-[11px] text-[var(--muted-soft)]">
              Pasang atau lepas frame, warna nama, gelembung komentar, banner, dan gelar milikmu.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/komunitas?tab=shards&view=toko"
              className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2.5 py-1.5 text-[11px] font-bold text-amber-500 transition-colors hover:border-[var(--line-strong)]"
            >
              Toko Shards
            </Link>
            <Link
              href="/border"
              className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
            >
              Buka Penuh →
            </Link>
          </div>
        </div>

        <BorderGallery embedded onEquippedChange={handleEquippedChange} />
      </section>

      <div className="rk-card rounded-xl p-4 text-[12px] leading-relaxed text-[var(--muted)]">
        Nama, avatar, role, dan level mengikuti akun utama dan tersinkron otomatis. Ubah data tersebut melalui{" "}
        <Link href="/setting" className="font-bold text-[var(--accent-2)] hover:underline">
          pengaturan akun
        </Link>
        .
      </div>
    </div>
  );
}
