"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import UserAvatar from "@/components/UserAvatar";
import ExclusiveCommentWallpaper from "@/components/ExclusiveCommentWallpaper";
import BorderGallery, { type EquippedCosmeticsSnapshot } from "@/components/border/BorderGallery";
import ProfileTitleBadge from "@/components/rewards/ProfileTitleBadge";
import CommentBubbleDecor from "@/components/rewards/CommentBubbleDecor";
import { socialFetch } from "@/lib/social/client";
import {
  bannerPresetSvgDataUri,
  resolveBannerPreset,
  resolveCommentBubble,
  resolveExclusiveBanner,
  resolveNameColor,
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
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    socialFetch<{ profile: Profile }>("/api/social/me/profile")
      .then((result) => {
        setProfile(result.profile);
      })
      .catch((error) => {
        setIsError(true);
        setMessage(error.message);
      });
  }, []);

  if (!profile) {
    return (
      <div className="rk-card rounded-2xl p-8 text-center text-sm text-[var(--muted-soft)]">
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
      await socialFetch("/api/social/me/profile", {
        method: "PATCH",
        body: JSON.stringify({
          bio: profile?.bio,
          banner_url: profile?.banner_url,
        }),
      });
      setMessage("Bio & banner profil berhasil disimpan.");
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  const explicitExclusive = resolveExclusiveBanner(profile.banner_preset);
  const bannerPreset = !explicitExclusive ? resolveBannerPreset(profile.banner_preset) : null;
  const showCustomBannerUrl = !explicitExclusive && !bannerPreset && Boolean(profile.banner_url);
  const defaultRoleWallpaper =
    profile.role === "admin" ? "admin" : profile.role === "staff" ? "staff" : profile.is_premium ? "premium" : null;
  const effectiveExclusiveType = explicitExclusive
    ? explicitExclusive.wallpaperType
    : !bannerPreset && !showCustomBannerUrl && profile.banner_preset !== "none"
      ? defaultRoleWallpaper
      : null;
  const nameColor = resolveNameColor(profile.name_color);
  const activeBubble = resolveCommentBubble(profile.comment_bubble);

  return (
    <div className="space-y-5 pb-10">
      {/* Pratinjau Langsung Profil & Kosmetik Aktif */}
      <div className="rk-card overflow-hidden rounded-2xl">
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
          {showCustomBannerUrl && profile.banner_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.banner_url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
          )}
          {effectiveExclusiveType && <ExclusiveCommentWallpaper type={effectiveExclusiveType} />}
          <div className="absolute inset-0 bg-black/20" />
        </div>

        <div className="-mt-10 flex h-36 items-center justify-center">
          <UserAvatar
            src={profile.avatar_url}
            name={profile.username}
            size={84}
            border={profile.avatar_border}
            alt="Pratinjau avatar"
          />
        </div>

        <div className="space-y-2 px-4 pb-5 text-center">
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
            Pratinjau langsung profil &amp; kosmetik
          </p>

          {activeBubble && (
            <div className="mx-auto mt-2 max-w-sm">
              <div
                className="relative overflow-hidden rounded-xl border px-3.5 py-2.5 text-left text-[12px] text-[var(--foreground)]"
                style={{
                  backgroundColor: activeBubble.bg,
                  borderColor: activeBubble.border,
                  borderLeftWidth: 3,
                  borderLeftColor: activeBubble.accentLeft,
                }}
              >
                {defaultRoleWallpaper && (
                  <ExclusiveCommentWallpaper
                    type={defaultRoleWallpaper}
                    overlayColor={activeBubble.gifOverlay}
                  />
                )}
                <CommentBubbleDecor bubble={activeBubble} roundedClass="rounded-xl" compact />
                <p className="relative z-[1]">Pratinjau card gelembung komentarmu saat aktif.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="rk-card rounded-2xl p-4 text-[12.5px] leading-relaxed text-[var(--muted)]">
        Nama, avatar, role, dan level mengikuti akun utama dan tersinkron otomatis. Ubah data tersebut melalui{" "}
        <Link href="/setting" className="font-bold text-[var(--accent-2)] hover:underline">
          pengaturan akun
        </Link>
        .
      </div>

      {/* Inventaris Kosmetik Terpadu (Frame, Warna Nama, Gelembung, Banner, Gelar) */}
      <section className="rk-card space-y-3 rounded-2xl p-4">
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

      {/* Form Bio & Banner Kustom */}
      <form onSubmit={save} className="rk-card space-y-4 rounded-2xl p-4">
        <h3 className="text-[14px] font-black text-[var(--foreground)]">Bio &amp; Banner Kustom</h3>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-[var(--muted)]">
            Bio · maksimal 280 karakter
          </span>
          <textarea
            value={profile.bio || ""}
            onChange={(event) => update("bio", event.target.value.slice(0, 280))}
            rows={4}
            className="rk-input w-full rounded-xl p-3 text-sm"
          />
          <span className="mt-1 block text-right text-[10.5px] tabular-nums text-[var(--muted-soft)]">
            {profile.bio?.length || 0}/280
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-[var(--muted)]">
            URL banner kustom HTTPS{" "}
            <span className="font-normal text-[var(--muted-soft)]">
              (butuh Lisensi Banner Kustom di Toko Shards; kosongkan untuk memakai Banner Preset)
            </span>
          </span>
          <input
            type="url"
            value={profile.banner_url || ""}
            onChange={(event) => update("banner_url", event.target.value)}
            placeholder="https://..."
            className="rk-input w-full rounded-xl px-3 py-2.5 text-sm"
          />
        </label>

        {message && (
          <p
            className={`rounded-xl border px-3.5 py-2.5 text-[12px] font-semibold ${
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
          className="rk-btn-primary w-full rounded-xl py-3 text-sm font-black disabled:opacity-50"
        >
          {saving ? "Menyimpan…" : "Simpan bio & banner"}
        </button>
      </form>
    </div>
  );
}
