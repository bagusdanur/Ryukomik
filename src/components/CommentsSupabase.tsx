"use client";

import UserAvatar from "@/components/UserAvatar";
import { useEffect, useState, useRef, useCallback, useMemo, memo } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { User } from "@supabase/supabase-js";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import CosmeticCardSurface from "@/components/rewards/CosmeticCardSurface";
import { announceShardGain } from "@/components/rewards/ShardsToastHost";
import { notifyRewardsUpdated } from "@/components/rewards/ShardsBadge";
import { resolveNameColor } from "@/lib/cosmetics";
import { RiImageAddLine, RiCloseLine } from "react-icons/ri";
import { uploadImageToImgbb } from "@/utils/uploadImage";
import LoginModal from "@/components/LoginModal";
import UserBadges from "@/components/UserBadges";
import { AchievementEmblemRow } from "@/components/achievements/AchievementEmblem";
import LinkifiedText from "@/components/social/LinkifiedText";
import ProfilePopover from "@/components/profile/ProfilePopover";
import Button from "@/components/Button";
import { stickers } from "@/data/stickers";
import { RiEmojiStickerLine } from "react-icons/ri";
import { loadCachedProfile } from "@/utils/profileCache";
import { getSession } from "@/lib/auth/getSession";

// ============================================
// CONSTANTS
// ============================================
const SORT_OPTIONS = [
  { key: "new", label: "Terbaru" },
] as const;

type CommentSort = (typeof SORT_OPTIONS)[number]["key"];

type Profile = {
  username?: string | null;
  avatar_url?: string | null;
  avatar_border?: string | null;
  level?: number | null;
  role?: string | null;
  is_premium?: boolean | null;
  xp?: number | null;
  total_reads?: number | null;
  banner_url?: string | null;
  banner_preset?: string | null;
  name_color?: string | null;
  comment_bubble?: string | null;
  profile_title?: string | null;
  equipped_emblems?: string[] | null;
};

type CommentRow = {
  id: string;
  content?: string | null;
  created_at?: string | null;
  is_spoiler?: boolean | null;
  image_url?: string | null;
  author_name?: string | null;
  avatar_url?: string | null;
  avatar_border?: string | null;
  user_id?: string | null;
  parent_id?: string | null;
  reply_to_id?: string | null;
  reply_to_name?: string | null;
  reply_to_user_id?: string | null;
  profiles?: Profile | null;
  replies?: CommentRow[];
  edited_at?: string | null;
  deleted_at?: string | null;
  edit_count?: number | null;
};

type CommentsSupabaseProps = {
  type?: string;
  slug: string;
  chapter?: string;
};

type UserInfoProps = {
  user: User;
  profile?: Profile | null;
};

type StickerPickerProps = {
  onSelect: (text: string) => void;
  onClose: () => void;
};

type CommentContentProps = {
  text: string;
  replyTarget?: string | null;
  knownNames?: string[];
  isSpoiler?: boolean;
  openSpoiler: boolean;
  onOpenSpoiler: () => void;
};

type CommentType = "admin" | "staff" | "premium" | "normal";

type CommentAvatarProps = {
  avatar_url?: string | null;
  avatar_border?: string | null;
  author_name?: string | null;
  type?: CommentType;
};

type CommentBadgeProps = {
  user: import("@/components/UserBadges").BadgeUser;
};

type CommentItemProps = {
  data: CommentRow;
  replying: string | null;
  setReplying: Dispatch<SetStateAction<string | null>>;
  replyContent: string;
  setReplyContent: Dispatch<SetStateAction<string>>;
  submitReply: (parentId?: string | null) => Promise<void>;
  user: User | null;
  titleRushRank?: number | null;
  xpRank?: number | null;
  isReply?: boolean;
  knownNames?: string[];
  isAdmin?: boolean;
  onChanged?: () => void;
};

const IMAGE_REGEX = /\.(jpg|jpeg|png|webp|gif)$/i;
const URL_REGEX = /^\[https?:\/\/[^\]]+\]$/;
// ============================================
// UTILITY FUNCTIONS (outside component)
// ============================================
const formatTime = (rawDate?: string | null) => {
  if (!rawDate) return "";
  let dateStr = rawDate;
  if (typeof dateStr === "string" && !dateStr.endsWith("Z") && !dateStr.includes("+")) {
    dateStr = dateStr.replace(" ", "T") + "Z";
  }
  const date = new Date(dateStr);
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return "Baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)}m lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}j lalu`;
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
};

const validateImageUrl = (url: string) => {
  if (!url.trim()) return "Link tidak boleh kosong";
  if (!url.startsWith("http") || !IMAGE_REGEX.test(url)) return "Link tidak valid";
  return null;
};

// ============================================
// MEMOIZED SUB-COMPONENTS
// ============================================

const RulesBox = memo(() => (
  <div className="mt-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] p-3.5">
    <h3 className="flex items-center gap-2 text-sm font-black text-[var(--accent-2)]">
      <span>⚠️</span> Rules Komentar
    </h3>
    <p className="mt-1.5 border-l-2 border-rose-400 pl-2.5 text-xs text-white/60">
      Dilarang toxic, rasis, spoiler tanpa tag, atau politik. Pelanggar bisa terkena BAN permanen.
    </p>
  </div>
));
RulesBox.displayName = "RulesBox";

const UserInfo = memo(({ user, profile }: UserInfoProps) => {
  const displayName = profile?.username || user.user_metadata.full_name || user.user_metadata.name || "Member";
  const avatarUrl = profile?.avatar_url || user.user_metadata.avatar_url;

  return (
  <div className="mb-3 flex items-center gap-2.5">
    <UserAvatar
      src={avatarUrl}
      name={displayName}
      size={32}
      border={profile?.avatar_border}
      ring="rgba(255,255,255,0.12)"
    />
    <span className="min-w-0 max-w-[12rem] truncate text-xs font-bold text-white/85">
      {displayName}
    </span>
  </div>
  );
});
UserInfo.displayName = "UserInfo";

const StickerPicker = memo(({ onSelect, onClose }: StickerPickerProps) => {
  const [stickerTab, setStickerTab] = useState("sticker");
  const [imageUrl, setImageUrl] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleAddLink = useCallback(() => {
    setErrorMsg("");
    const error = validateImageUrl(imageUrl);
    if (error) return setErrorMsg(error);
    onSelect(` [${imageUrl}] `);
    setImageUrl("");
    onClose();
  }, [imageUrl, onSelect, onClose]);

  return (
    <div className="rk-card absolute bottom-12 left-0 z-50 w-[min(16rem,calc(100vw-4rem))] rounded-lg p-2.5 shadow-xl">
      <div className="mb-2 flex rounded-md bg-black/25 p-1">
        {["sticker", "link"].map((tab) => (
          <button
            key={tab}
            onClick={() => { setStickerTab(tab); setErrorMsg(""); }}
            className={`flex-1 text-xs py-1 rounded transition-colors duration-200 ${
              stickerTab === tab ? "bg-[var(--accent)]/25 text-[var(--accent-2)]" : "text-gray-400 hover:text-gray-200"
            }`}
          >
            {tab === "sticker" ? "Sticker" : "Link"}
          </button>
        ))}
      </div>

      {stickerTab === "sticker" && (
        <div className="grid grid-cols-4 gap-2 max-h-48 overflow-auto p-1">
          {stickers?.map((url, i) => (
            <img
              key={i}
              src={url}
              alt="stiker"
              loading="lazy"
              className="w-full h-14 object-cover rounded cursor-pointer"
              onClick={() => { onSelect(` [${url}] `); onClose(); }}
            />
          ))}
        </div>
      )}

      {stickerTab === "link" && (
        <div className="flex flex-col items-center gap-2">
          {imageUrl && (
            <img src={imageUrl} className="w-24 h-24 object-cover rounded border" alt="preview" />
          )}
          <input
            type="text"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://gambar.jpg"
            className="rk-input w-full rounded-xl p-2 text-xs"
          />
          {errorMsg && <p className="text-red-400 text-[10px]">{errorMsg}</p>}
          <Button
            onClick={handleAddLink}
            className="w-full rounded-xl p-1.5 text-xs font-bold"
          >
            Tambah
          </Button>
        </div>
      )}
    </div>
  );
});
StickerPicker.displayName = "StickerPicker";

const CommentContent = memo(({ text, replyTarget: replyTargetProp, knownNames, isSpoiler, openSpoiler, onOpenSpoiler }: CommentContentProps) => {
  const { replyTarget, bodyText } = useMemo(() => {
    const raw = text || "";
    // Sumber utama: reply_to_name dari server (kolom komentar).
    const exactTarget = replyTargetProp?.trim();
    if (exactTarget) {
      const exactPrefix = `@${exactTarget} `;
      if (raw.startsWith(exactPrefix)) {
        return { replyTarget: exactTarget, bodyText: raw.slice(exactPrefix.length) };
      }
    }
    // Fallback untuk komentar lama: cari nama penulis yang dikenal persis
    // di awal konten (mendukung spasi & unicode karena dicocokkan utuh).
    const candidate = [...(knownNames || [])]
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)
      .find((name) => raw.startsWith(`@${name} `));
    if (candidate) {
      return { replyTarget: candidate, bodyText: raw.slice(candidate.length + 2) };
    }
    // Fallback terakhir: mention satu token.
    const match = raw.match(/^\s*@([^\s]+)\s+/);
    if (match) {
      return { replyTarget: match[1], bodyText: raw.slice(match[0].length) };
    }
    return { replyTarget: null as string | null, bodyText: raw };
  }, [text, replyTargetProp, knownNames]);

  const parsed = useMemo(() => {
    if (!bodyText) return { texts: [], images: [] };
    const parts = bodyText.split(/(\[https?:\/\/[^\]]+\])/g);
    const texts: string[] = [];
    const images: string[] = [];
    parts.forEach((part) => {
      if (URL_REGEX.test(part)) {
        const url = part.slice(1, -1);
        if (IMAGE_REGEX.test(url)) images.push(url);
        else texts.push(part);
      } else {
        texts.push(part);
      }
    });
    return { texts, images };
  }, [bodyText]);

  if (isSpoiler && !openSpoiler) {
    return (
      <div
        onClick={onOpenSpoiler}
        className="cursor-pointer rounded-md border border-orange-500/25 bg-black/50 p-2.5 text-center transition-colors duration-200 hover:bg-black/75 group"
      >
        <span className="text-orange-500 text-[10px] font-black uppercase tracking-widest block">
          ⚠️ Konten Spoiler
        </span>
        <span className="text-[8px] text-gray-500 transition-colors duration-200 group-hover:text-white">
          Klik untuk melihat
        </span>
      </div>
    );
  }

  return (
    <div className={isSpoiler ? "text-orange-200 bg-orange-500/5 p-2 rounded-lg border border-orange-500/10" : ""}>
      {replyTarget && (
        <p className="mb-1.5 text-[11px] leading-relaxed text-white/45">
          Membalas{" "}
          <a
            href={`/u/${encodeURIComponent(replyTarget)}`}
            className="font-black text-[var(--accent-2)] hover:brightness-110"
          >
            @{replyTarget}
          </a>
        </p>
      )}
      {parsed.texts.join(" ").trim() && (
        <LinkifiedText
          text={parsed.texts.join(" ")}
          className="mb-2 whitespace-pre-wrap break-words"
        />
      )}
      {parsed.images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {parsed.images.map((url, i) => (
            <img
              key={i}
              src={url}
              alt="img"
              loading="lazy"
              onClick={() => window.open(url, "_blank")}
              className="w-24 h-auto rounded-lg border border-white/10 cursor-pointer"
            />
          ))}
        </div>
      )}
    </div>
  );
});
CommentContent.displayName = "CommentContent";

const CommentAvatar = memo(
  ({ avatar_url, avatar_border, author_name, type = "normal" }: CommentAvatarProps) => (
    <UserAvatar
      src={avatar_url}
      name={author_name}
      size={40}
      shape="circle"
      border={avatar_border}
      ring={type === "normal" ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.2)"}
    />
  ),
);
CommentAvatar.displayName = "CommentAvatar";

/** Accent bar kiri — netral, biar gak rebutan warna sama GIF background */
const AccentBar = memo(({ type }: { type: CommentType }) => (
  <div
    className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-full ${
      type === "normal" ? "bg-white/[0.12]" : "bg-white/25"
    }`}
  />
));
AccentBar.displayName = "AccentBar";

const CommentBadge = memo(({ user }: CommentBadgeProps) => {
  return <UserBadges user={user} />;
});
CommentBadge.displayName = "CommentBadge";

const getProfileHref = (username?: string | null) =>
  username ? `/u/${encodeURIComponent(username)}` : null;

// ============================================
// COMMENT ITEM (Memoized)
// ============================================
const CommentItem = memo(({
  data,
  replying,
  setReplying,
  replyContent,
  setReplyContent,
  submitReply,
  user,
  titleRushRank,
  xpRank,
  isReply = false,
  knownNames: knownNamesProp,
  isAdmin = false,
  onChanged,
}: CommentItemProps) => {
  const [showReplies, setShowReplies] = useState(false);
  const [openSpoiler, setOpenSpoiler] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(data.content || "");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const profile = data.profiles || { level: 1, role: "user", is_premium: false, xp: 0 };
  const displayName = profile.username || data.author_name;
  const avatarUrl = profile.avatar_url || data.avatar_url;
  const profileHref = getProfileHref(profile.username);
  const type: CommentType =
    profile.role === "admin"
      ? "admin"
      : profile.role === "staff"
      ? "staff"
      : profile.is_premium
      ? "premium"
      : "normal";
  const xpPercentage = (profile.xp ?? 0) % 100;
  const replyItems = data.replies || [];
  const hasReplies = replyItems.length > 0;
  const isReplying = replying === data.id;
  const knownNames =
    knownNamesProp && knownNamesProp.length > 0
      ? Array.from(new Set([...knownNamesProp, displayName || ""]))
      : [
          displayName || "",
          ...replyItems.map((r) => r.profiles?.username || r.author_name || ""),
        ].filter(Boolean);

  const handleReplyToggle = useCallback(() => {
    setReplying(isReplying ? null : data.id);
  }, [isReplying, data.id, setReplying]);

  const handleSubmitReply = useCallback(() => {
    submitReply(data.id);
  }, [submitReply, data.id]);

  const isDeleted = Boolean(data.deleted_at) || data.content === "[dihapus]";
  const isOwner = Boolean(user?.id && data.user_id && user.id === data.user_id);
  const ageMs = data.created_at ? Date.now() - Date.parse(data.created_at) : Number.POSITIVE_INFINITY;
  const withinEditWindow = ageMs <= 15 * 60 * 1000 && (data.edit_count ?? 0) < 3;
  // Admin hanya boleh menghapus, bukan mengedit komentar orang lain.
  const canEdit = !isDeleted && isOwner && withinEditWindow;
  const canDelete = !isDeleted && (isAdmin || isOwner);

  const authHeaders = async () => {
    const { data: sessionData } = await getSession();
    const token = sessionData.session?.access_token;
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    } as Record<string, string>;
  };

  const saveEdit = async () => {
    if (savingEdit) return;
    const text = editText.trim();
    if (!text) return alert("Komentar tidak boleh kosong.");
    setSavingEdit(true);
    try {
      const res = await fetch("/api/comments", {
        method: "PATCH",
        headers: await authHeaders(),
        body: JSON.stringify({ id: data.id, content: text }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      setEditing(false);
      onChanged?.();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Gagal menyimpan perubahan.");
    } finally {
      setSavingEdit(false);
    }
  };

  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteComment = async () => {
    if (deleting) return;
    setConfirmDelete(false);
    setDeleting(true);
    try {
      const res = await fetch("/api/comments", {
        method: "DELETE",
        headers: await authHeaders(),
        body: JSON.stringify({ id: data.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      onChanged?.();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Gagal menghapus komentar.");
    } finally {
      setDeleting(false);
    }
  };

  const customNameColor = resolveNameColor(profile?.name_color);

  return (
    <div className={isReply ? "ml-7 border-l border-[var(--line-soft)] pl-3 md:ml-11 md:pl-3.5" : ""}>
      <CosmeticCardSurface
        as="div"
        variant="card"
        visualType={type}
        commentBubble={profile?.comment_bubble}
        bannerUrl={profile?.banner_url}
        bannerPreset={profile?.banner_preset}
        className="p-3.5"
      >
        <div className="relative z-[1] flex gap-3">
          {profileHref ? (
            <ProfilePopover profile={profile} href={profileHref}>
              <CommentAvatar avatar_url={avatarUrl} avatar_border={profile?.avatar_border} author_name={displayName} type={type} />
            </ProfilePopover>
          ) : (
            <CommentAvatar avatar_url={avatarUrl} avatar_border={profile?.avatar_border} author_name={displayName} type={type} />
          )}

          <div className="flex-1 min-w-0">
            <div className="mb-0.5 flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                {profileHref ? (
                  <ProfilePopover profile={profile} href={profileHref}>
                    <span
                      className="max-w-[9rem] truncate text-[13px] font-black text-white transition-colors duration-200 hover:text-[var(--accent-2)] sm:max-w-[14rem]"
                      style={customNameColor ? { color: customNameColor } : undefined}
                    >
                      {displayName}
                    </span>
                  </ProfilePopover>
                ) : (
                  <span
                    className="max-w-[9rem] truncate text-[13px] font-black text-white sm:max-w-[14rem]"
                    style={customNameColor ? { color: customNameColor } : undefined}
                  >
                    {displayName}
                  </span>
                )}
                <CommentBadge
                  user={{ ...profile, title_rush_rank: titleRushRank, xp_rank: xpRank }}
                />
              </div>
              <div className="flex flex-shrink-0 flex-col items-end gap-1">
                <span className="text-[10px] font-bold leading-none text-[var(--accent-2)]">
                  Lv.{profile.level}
                </span>
                <div className="h-[3px] w-9 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${xpPercentage}%` }}
                  />
                </div>
              </div>
            </div>

            <AchievementEmblemRow emblems={profile?.equipped_emblems} size={20} className="mb-0.5 mt-0.5" />

            <span className="block text-[10.5px] font-medium text-white/40">
              {formatTime(data.created_at)}
              {data.edited_at ? " · diedit" : ""}
            </span>

            <div className="mt-1.5 text-[13.5px] leading-relaxed text-white/85">
              {editing ? (
                <div>
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="rk-input w-full rounded-lg p-2.5 text-xs"
                    rows={3}
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      onClick={() => {
                        setEditing(false);
                        setEditText(data.content || "");
                      }}
                      className="rounded-md px-2.5 py-1 text-[11px] font-semibold text-white/50 hover:text-white"
                    >
                      Batal
                    </button>
                    <Button
                      onClick={saveEdit}
                      disabled={savingEdit}
                      className="rounded-md px-3.5 py-1 text-[11px] font-bold"
                    >
                      {savingEdit ? "Menyimpan..." : "Simpan"}
                    </Button>
                  </div>
                </div>
              ) : isDeleted ? (
                <p className="italic text-white/40">Komentar telah dihapus.</p>
              ) : (
                <>
                  <CommentContent
                    text={data.content || ""}
                    replyTarget={data.reply_to_name}
                    knownNames={knownNames}
                    isSpoiler={Boolean(data.is_spoiler)}
                    openSpoiler={openSpoiler}
                    onOpenSpoiler={() => setOpenSpoiler(true)}
                  />
                  {data.image_url && (
                    <a
                      href={data.image_url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="mt-2 block w-fit"
                    >
                      <img
                        src={data.image_url}
                        alt="Lampiran komentar"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="max-h-60 rounded-lg border border-white/10 object-contain"
                      />
                    </a>
                  )}
                </>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3.5">
              {/* Balasan juga bisa dibalas: server menempelkannya ke komentar
                  utama + mention @nama, jadi thread tetap 2 tingkat. */}
              <button
                onClick={handleReplyToggle}
                className="text-[11px] font-bold text-white/45 transition-colors duration-150 hover:text-[var(--accent-2)]"
              >
                Balas
              </button>
              {hasReplies && (
                <button
                  onClick={() => setShowReplies(!showReplies)}
                  className="text-[11px] font-bold text-[var(--accent-2)] transition-colors duration-150 hover:brightness-110"
                >
                  {showReplies ? "Sembunyikan balasan" : `${data.replies?.length ?? 0} balasan`}
                </button>
              )}
              {canEdit && !editing && (
                <button
                  onClick={() => setEditing(true)}
                  className="text-[11px] font-semibold text-white/40 transition-colors duration-150 hover:text-white"
                >
                  Edit
                </button>
              )}
              {canDelete && (
                confirmDelete ? (
                  <span className="inline-flex items-center gap-1.5">
                    <button
                      onClick={deleteComment}
                      disabled={deleting}
                      className="rounded bg-rose-500/85 px-2 py-0.5 text-[10.5px] font-bold text-white disabled:opacity-50"
                    >
                      {deleting ? "..." : "Ya, hapus"}
                    </button>
                    <button
                      onClick={() => setConfirmDelete(false)}
                      className="text-[10.5px] font-semibold text-white/50 hover:text-white"
                    >
                      Batal
                    </button>
                  </span>
                ) : (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    disabled={deleting}
                    className="text-[11px] font-semibold text-rose-400/75 transition-colors duration-150 hover:text-rose-300 disabled:opacity-50"
                  >
                    Hapus
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </CosmeticCardSurface>

      {isReplying && (
        <div className="mt-2 ml-4">
          <p className="mb-1.5 text-[11px] font-medium text-white/50">
            Membalas <span className="font-bold text-[var(--accent-2)]">@{displayName}</span>
          </p>
          <textarea
            value={replyContent}
            onChange={(e) => setReplyContent(e.target.value)}
            placeholder={`Balas @${displayName}...`}
            rows={2}
            className="rk-input w-full rounded-lg p-2.5 text-xs"
          />
          <div className="mt-1.5 flex justify-end gap-2">
            <button
              onClick={() => setReplying(null)}
              className="rounded-md px-2.5 py-1 text-[11px] font-semibold text-white/50 hover:text-white transition-colors duration-200"
            >
              Batal
            </button>
            <Button
              onClick={handleSubmitReply}
              className="rounded-md px-3.5 py-1 text-[11px] font-bold"
            >
              Kirim
            </Button>
          </div>
        </div>
      )}

      {showReplies && hasReplies && (
        <div className="mt-2 space-y-2">
          {replyItems.map((r) => (
            <CommentItem
              key={r.id}
              data={r}
              isReply={true}
              knownNames={knownNames}
              user={user}
              titleRushRank={titleRushRank}
              xpRank={xpRank}
              replying={replying}
              setReplying={setReplying}
              replyContent={replyContent}
              setReplyContent={setReplyContent}
              submitReply={submitReply}
              isAdmin={isAdmin}
              onChanged={onChanged}
            />
          ))}
        </div>
      )}
    </div>
  );
});
CommentItem.displayName = "CommentItem";

const PremiumPromoComment = memo(() => {
  return (
    <CosmeticCardSurface
      as="div"
      variant="card"
      visualType="premium"
      className="mb-5 border-[var(--accent)]/35 p-3.5"
    >
      <div className="relative z-[1] flex gap-3">
        <div className="flex shrink-0 flex-col items-center">
          <CommentAvatar avatar_url="/icon.png" author_name="Ryukomik" type="premium" />
          <span className="mt-1 text-[9px] font-black text-[var(--accent-2)]">OFFICIAL</span>
          <div className="mt-1 h-[3px] w-10 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-full bg-[var(--accent)]" />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-[13px] font-black text-white">Ryukomik</span>
            <CommentBadge user={{ role: null, is_premium: true }} />
            <span className="rounded border border-[var(--accent-2)]/30 bg-[var(--accent-2)]/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--accent-2)]">
              Disematkan
            </span>
          </div>

          <p className="mt-1.5 text-[13px] leading-relaxed text-white/80">
            Mau baca lebih nyaman tanpa iklan? Aktifkan Ryukomik Premium dan bantu kami terus update setiap hari.
          </p>

          <a
            href="https://ryukomik.com/premium-pay"
            className="rk-btn-primary mt-2.5 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold"
          >
            Lihat Premium →
          </a>
        </div>
      </div>
    </CosmeticCardSurface>
  );
});
PremiumPromoComment.displayName = "PremiumPromoComment";

// ============================================
// MAIN COMPONENT
// ============================================
export default function CommentsSupabase({ type = "komik", slug, chapter }: CommentsSupabaseProps) {
  // ---- State ----
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [authorName, setAuthorName] = useState("");
  const [sort, setSort] = useState<CommentSort>("new");
  const [loading, setLoading] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [replying, setReplying] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const { user } = useSupabaseUser();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [sending, setSending] = useState(false);
  const [showSticker, setShowSticker] = useState(false);
  const [titleRushRanks, setTitleRushRanks] = useState<Map<string, number>>(new Map());
  const [xpRanks, setXpRanks] = useState<Map<string, number>>(new Map());
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const compoundSlug = useMemo(() => `${slug}`, [slug]);

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      if (!user?.id) {
        setProfile(null);
        return;
      }

      const data = await loadCachedProfile(user.id);
      if (mounted) setProfile(data || null);
    }

    loadProfile();

    return () => {
      mounted = false;
    };
  }, [user?.id]);

  // ---- Build comment map for O(1) lookup ----
  const commentMap = useMemo(() => {
    const map = new Map<string, CommentRow>();
    const traverse = (list: CommentRow[]) => {
      list.forEach((c) => {
        map.set(c.id, c);
        if (c.replies?.length) traverse(c.replies);
      });
    };
    traverse(comments);
    return map;
  }, [comments]);

  // ---- Load Comments ----
  const loadComments = useCallback(async (fresh = false) => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("type", type);
    params.set("sort", sort);
    params.set("slug", compoundSlug);
    if (chapter) params.set("chapter", chapter);
    if (fresh) params.set("v", String(Date.now()));

    try {
      // Selalu minta versi segar: respons API punya s-maxage 30 menit di CDN,
      // jadi tanpa `v` komentar baru bisa tidak muncul saat refresh.
      params.set("v", String(Date.now()));
      const res = await fetch(`/api/comments?${params.toString()}`, { cache: "no-store" });
      const raw = (await res.json()) as unknown;
      const data = Array.isArray(raw) ? (raw as CommentRow[]) : [];

      const root = data.filter((c) => !c.parent_id);
      const replies = data.filter((c) => c.parent_id);

      root.forEach((c) => {
        c.replies = replies.filter((r) => r.parent_id === c.id);
      });

      setComments(root);
    } catch (err) {
      console.error("Load Error:", err);
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [type, compoundSlug, chapter, sort]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  useEffect(() => {
    let mounted = true;

    async function loadBadges() {
      const res = await fetch("/api/comment-badges");
      const data = (await res.json()) as {
        titleRushWinners?: Array<{ user_id: string; rank: number }>;
        xpLeaders?: Array<{ id: string }>;
      };

      if (!mounted) return;
      setTitleRushRanks(
        new Map((data.titleRushWinners || []).map((winner) => [winner.user_id, winner.rank])),
      );
      setXpRanks(
        new Map((data.xpLeaders || []).map((leader, index) => [leader.id, index + 1])),
      );
    }

    loadBadges();

    return () => {
      mounted = false;
    };
  }, []);

  // ---- Insert to textarea ----
  const insertToTextarea = useCallback((text: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newText = content.substring(0, start) + text + content.substring(end);
    setContent(newText);
    requestAnimationFrame(() => {
      textarea.focus();
      const pos = start + text.length;
      textarea.setSelectionRange(pos, pos);
    });
  }, [content]);

  // ---- Submit Handler ----
  const handleSubmit = useCallback(async (parentId: string | null = null) => {
    if (sending) return;
    if (!user) { setShowLogin(true); return; }

    const isReply = !!parentId;
    const text = isReply ? replyContent : content;
    // Balasan tetap wajib teks; komentar utama boleh gambar saja.
    if (!text.trim() && !(imageUrl && !isReply)) return alert("Komentar kosong!");

    setSending(true);

    const payload = {
      type,
      slug: compoundSlug,
      chapter: String(chapter || ""),
      content: text,
      is_spoiler: isSpoiler,
      author_name: profile?.username || user?.user_metadata?.full_name || user?.user_metadata?.name || "Member",
      user_id: user?.id || null,
      avatar_url: profile?.avatar_url || user?.user_metadata?.avatar_url || null,
      parent_id: parentId,
      imageUrl: !isReply && imageUrl ? imageUrl : undefined,
    };

    try {
      // Server derives the author from this token; user_id in the body is now
      // ignored so nobody can post as another user.
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const resJson = (await res.json().catch(() => null)) as {
          shards_awarded?: number;
          shards_balance?: number;
        } | null;
        if (resJson?.shards_awarded && resJson.shards_awarded > 0) {
          announceShardGain({ shards: resJson.shards_awarded, title: "Komentar" });
          notifyRewardsUpdated(resJson.shards_balance);
        }
        setIsSpoiler(false);
        if (isReply) {
          setReplyContent("");
          setReplying(null);
        } else {
          setContent("");
          setAuthorName("");
          setImageUrl(null);
        }
        loadComments(true);
      }
    } catch (err) {
      console.error("Submit Error:", err);
    } finally {
      setSending(false);
    }
  }, [sending, user, profile, replyContent, content, imageUrl, isSpoiler, type, compoundSlug, chapter, commentMap, loadComments]);

  // ---- Memoized values ----
  const isLoggedIn = !!user;
  const canSubmit = !sending && !imageUploading && (content.trim().length > 0 || !!imageUrl);

  // ---- Sticker handlers ----
  const toggleSticker = useCallback(() => setShowSticker((p) => !p), []);
  const closeSticker = useCallback(() => setShowSticker(false), []);

  // ---- Render ----
  return (
    <div className="mx-auto w-auto text-white md:mx-20">
      <RulesBox />

      {/* INPUT BOX */}
      <div className="my-4 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] p-3.5 sm:p-4">
        {!isLoggedIn && (
          <input
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Nama (opsional)"
            className="rk-input mb-2.5 w-full rounded-lg p-2.5 text-sm"
          />
        )}

        {isLoggedIn && <UserInfo user={user} profile={profile} />}

        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={3}
          placeholder="Tulis pendapatmu tentang chapter ini..."
          className="rk-input w-full resize-none rounded-lg p-3 text-sm"
        />

        {(imageUrl || imageError) && (
          <div className="mt-2.5 flex items-start gap-3 rounded-lg border border-white/10 bg-white/5 p-2">
            {imageUrl ? (
              <div className="relative">
                <img
                  src={imageUrl}
                  alt="Pratinjau lampiran"
                  className="max-h-32 rounded-md object-contain"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl(null)}
                  className="absolute -right-2 -top-2 rounded-full bg-black/80 p-1 text-white/80 hover:text-white"
                  aria-label="Hapus gambar"
                >
                  <RiCloseLine size={14} />
                </button>
              </div>
            ) : (
              <p className="text-xs text-rose-300">{imageError}</p>
            )}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="relative flex items-center gap-1">
            <Button
              type="button"
              onClick={toggleSticker}
              className="rounded-lg px-2 py-1.5 text-lg"
            >
              <RiEmojiStickerLine className="text-lg" />
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!isLoggedIn) return setShowLogin(true);
                imageInputRef.current?.click();
              }}
              disabled={imageUploading}
              className="rounded-lg px-2 py-1.5 text-lg"
              title="Lampirkan gambar"
            >
              <RiImageAddLine className={imageUploading ? "animate-pulse text-lg" : "text-lg"} />
            </Button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                setImageError(null);
                setImageUploading(true);
                try {
                  const { data: sessionData } = await getSession();
                  const token = sessionData.session?.access_token;
                  if (!token) throw new Error("Login diperlukan.");
                  setImageUrl(await uploadImageToImgbb(file, { token }));
                } catch (error) {
                  setImageUrl(null);
                  setImageError(error instanceof Error ? error.message : "Upload gambar gagal.");
                } finally {
                  setImageUploading(false);
                }
              }}
            />
            {showSticker && (
              <StickerPicker onSelect={insertToTextarea} onClose={closeSticker} />
            )}
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isSpoiler}
              onChange={(e) => setIsSpoiler(e.target.checked)}
              className="w-4 h-4 accent-orange-500 rounded"
            />
            <span className={`text-[10px] font-black uppercase ${isSpoiler ? "text-orange-400" : "text-gray-500"}`}>
              Spoiler?
            </span>
          </label>

          <div className="flex gap-2">
            {!isLoggedIn && (
              <button
                onClick={() => setShowLogin(true)}
                className="px-4 py-2 text-xs font-bold text-gray-400 hover:text-white transition-colors duration-200"
              >
                Login
              </button>
            )}
            <button
              onClick={() => { if (!isLoggedIn) return setShowLogin(true); handleSubmit(null); }}
              disabled={sending || !canSubmit}
              className={`rounded-lg px-5 py-2 text-xs font-bold ${
                sending || !canSubmit
                  ? "cursor-not-allowed bg-white/10 text-white/35"
                  : "rk-btn-primary text-white"
              }`}
            >
              {sending ? "Mengirim..." : "Kirim"}
            </button>
          </div>
        </div>
      </div>

      <PremiumPromoComment />

      {/* FILTER & COUNT */}
      <div className="mb-4 flex items-center justify-between">
        <h4 className="text-base font-black">{comments.length} Komentar</h4>
        <div className="flex gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] p-0.5">
          {SORT_OPTIONS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setSort(key)}
              className={`rounded-md px-3 py-1 text-[11px] font-bold transition-colors duration-150 ${
                sort === key
                  ? "bg-[var(--accent)] text-white"
                  : "text-white/50 hover:text-white/85"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* LIST COMMENTS */}
      <div className="mb-20 space-y-2.5">
        {loading && (
          <div className="text-center py-10 text-gray-500 text-sm">
            Menyelam ke database...
          </div>
        )}
        {!loading && comments.length === 0 && (
          <div className="text-center py-10 text-gray-600 italic">
            Belum ada komentar. Jadilah yang pertama!
          </div>
        )}

        {comments.map((c) => (
          <CommentItem
            key={c.id}
            data={c}
            replying={replying}
            setReplying={setReplying}
            replyContent={replyContent}
            setReplyContent={setReplyContent}
            submitReply={handleSubmit}
            user={user}
            titleRushRank={titleRushRanks.get(c.user_id || "")}
            xpRank={xpRanks.get(c.user_id || "")}
            isAdmin={profile?.role === "admin"}
            onChanged={() => void loadComments(true)}
          />
        ))}
      </div>

      {showLogin && <LoginModal close={() => setShowLogin(false)} />}
    </div>
  );
}
