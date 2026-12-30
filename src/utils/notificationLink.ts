import type { NotificationItem } from "@/types/content";

const SOURCES = [
  "project",
  "kiryuu",
  "rosyscans",
  "komikstation",
  "komikid",
  "komiku",
  "josei",
  "ikiru",
  "luvyaa",
  "sekte",
  "doujindesu",
  "meionovels",
] as const;

type LinkNotification = Pick<NotificationItem, "type" | "slug" | "target_id" | "actor_name">;

export function getNotificationLink(notification: LinkNotification) {
  if (notification.type === "title_rush_weekly") return "/game";
  if (notification.type === "marathon_win") return "/marathon";
  if (notification.type === "vip_trial") return "/komunitas?tab=shards";
  if (notification.type === "shards_tip") return "/scanlator";
  if (notification.type === "announcement") {
    return notification.slug?.startsWith("/") && !notification.slug.startsWith("//")
      ? notification.slug
      : "/notifications?tab=info";
  }
  if (notification.type === "premium_reward") {
    if (notification.target_id === "vip-trial" || notification.actor_name?.toLowerCase().includes("vip trial")) {
      return "/komunitas?tab=shards";
    }
    if (notification.actor_name?.toLowerCase().includes("marathon") || notification.slug === "/marathon") {
      return "/marathon";
    }
    return "/premium-pay";
  }
  if (notification.type === "premium_activated") return "/premium-pay";
  if (notification.type === "scanlator_approved") return "/scanlator";
  if (notification.type === "scanlator_rejected") return "/scanlator/daftar";
  if (notification.type === "scanlator_update") {
    return notification.slug?.startsWith("/") && !notification.slug.startsWith("//")
      ? notification.slug
      : "/scanlator";
  }
  if (notification.type === "new_follower") {
    const profile = notification.actor_name || notification.target_id;
    return profile ? `/u/${encodeURIComponent(profile)}` : "/connections";
  }
  if ((notification.type === "social_reply" || notification.type === "social_like") && notification.target_id) {
    // Balasan komentar anime/donghua menyimpan `<anime|donghua>:<episode-slug>:<reply-id>`
    // di slug, supaya notifikasi mengarah ke halaman episode dan balasannya tetap disorot.
    if (
      notification.type === "social_reply" &&
      (notification.slug?.startsWith("anime:") || notification.slug?.startsWith("donghua:"))
    ) {
      const [kind, episodeSlug, replyId] = notification.slug.split(":");
      if (episodeSlug) {
        const basePath = kind === "donghua" ? "/donghua/episode" : "/anime/episode";
        return `${basePath}/${encodeURIComponent(episodeSlug)}${replyId ? `?reply=${encodeURIComponent(replyId)}` : ""}`;
      }
    }
    const base = `/post/${encodeURIComponent(notification.target_id)}`;
    // social_reply stores the new reply's own id in `slug` so the recipient
    // lands on the thread with that specific reply highlighted.
    return notification.type === "social_reply" && notification.slug
      ? `${base}?reply=${encodeURIComponent(notification.slug)}`
      : base;
  }

  let rawSlug = String(notification.slug || "").trim();
  if (!rawSlug) return "/notifications";
  if (rawSlug.startsWith("/")) return rawSlug;

  let source = "josei";
  for (const candidate of SOURCES) {
    const prefix = `${candidate}-`;
    if (rawSlug.startsWith(prefix)) {
      source = candidate;
      rawSlug = rawSlug.slice(prefix.length);
      break;
    }
  }

  // Legacy project comments used `ikiru-project-<slug>`, while current
  // project comments use `project-project-<slug>`.
  if (rawSlug.startsWith("project-")) {
    source = "project";
    rawSlug = rawSlug.slice("project-".length);
  }

  const isChapter =
    rawSlug.includes("/chapter-") ||
    rawSlug.includes("-chapter-") ||
    rawSlug.includes("volume") ||
    (source === "meionovels" && rawSlug.includes("/"));
  if (source === "meionovels") return isChapter ? `/novel/chapter/${rawSlug}` : `/novel/${rawSlug}`;
  return isChapter ? `/chapter/${source}/${rawSlug}` : `/komik/${source}/${rawSlug}`;
}
