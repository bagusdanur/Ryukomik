import type { NotificationItem } from "@/types/content";

export type NotificationDescriptor = {
  category: "info" | "notif";
  badge: string;
  title: string;
  body: string;
  tone: "accent" | "amber" | "sky" | "neutral";
  isAnnouncement: boolean;
  ctaLabel?: string;
};

type PresentableNotification = Pick<
  NotificationItem,
  "type" | "actor_name" | "notification_title" | "notification_message" | "chapter" | "slug" | "target_id"
>;

export function isInfoNotification(item: Pick<NotificationItem, "type">): boolean {
  return item.type === "announcement";
}

export function describeNotification(item: PresentableNotification): NotificationDescriptor {
  const actor = item.actor_name || "Seseorang";

  switch (item.type) {
    case "announcement":
      return {
        category: "info",
        badge: "INFO",
        title: item.notification_title?.trim() || "Pengumuman Ryukomik",
        body: item.notification_message?.trim() || "Ada pembaruan terbaru dari tim Ryukomik.",
        tone: "accent",
        isAnnouncement: true,
        ctaLabel: "Baca info",
      };

    case "vip_trial":
      return {
        category: "notif",
        badge: "VIP TRIAL",
        title: "VIP Trial Aktif",
        body: "Penukaran Shards berhasil — bebas iklan & Shards ×2 aktif selama 3 hari.",
        tone: "amber",
        isAnnouncement: false,
        ctaLabel: "Cek Shards",
      };

    case "shards_tip": {
      const amt = item.chapter ? `+${item.chapter} Shards` : "dukungan Shards";
      return {
        category: "notif",
        badge: "SHARDS",
        title: `${actor} mengirim ${amt}`,
        body: "Dukungan Shards dari pembaca sudah masuk ke dompet akunmu.",
        tone: "amber",
        isAnnouncement: false,
        ctaLabel: "Buka Studio",
      };
    }

    case "premium_activated":
      return {
        category: "notif",
        badge: "VIP",
        title: "VIP Akunmu Aktif",
        body: "Semua fitur VIP/Premium sudah terbuka dan dapat langsung digunakan.",
        tone: "amber",
        isAnnouncement: false,
        ctaLabel: "Cek VIP",
      };

    case "premium_reward": {
      if (item.target_id === "vip-trial" || actor.toLowerCase().includes("vip trial")) {
        return {
          category: "notif",
          badge: "VIP TRIAL",
          title: "VIP Trial Aktif",
          body: "Penukaran Shards berhasil — bebas iklan & Shards ×2 aktif selama 3 hari.",
          tone: "amber",
          isAnnouncement: false,
          ctaLabel: "Cek Shards",
        };
      }
      if (actor.toLowerCase().includes("marathon") || item.slug === "/marathon") {
        const rankText = item.chapter ? ` Juara #${item.chapter}` : "";
        return {
          category: "notif",
          badge: "MARATHON",
          title: `Hadiah Marathon${rankText}`,
          body: "Tambahan masa aktif VIP & bonus Shards Marathon sudah masuk ke akunmu.",
          tone: "amber",
          isAnnouncement: false,
          ctaLabel: "Lihat Marathon",
        };
      }
      return {
        category: "notif",
        badge: "VIP",
        title: "Hadiah VIP Aktif",
        body: `${actor} — tambahan masa aktif VIP sudah masuk ke akun kamu.`,
        tone: "amber",
        isAnnouncement: false,
        ctaLabel: "Cek VIP",
      };
    }

    case "marathon_win": {
      const rank = Number(item.chapter);
      const periode = item.slug === "monthly" ? "bulanan" : "mingguan";
      return {
        category: "notif",
        badge: "MARATHON",
        title:
          Number.isFinite(rank) && rank > 0
            ? `Juara #${rank} Marathon ${periode}`
            : `Juara Marathon ${periode}`,
        body: "Selamat! Hadiah VIP & bonus Shards sedang diproses ke akunmu.",
        tone: "amber",
        isAnnouncement: false,
        ctaLabel: "Lihat Marathon",
      };
    }

    case "scanlator_approved":
      return {
        category: "notif",
        badge: "SCANLATOR",
        title: "Pengajuan Scanlator Disetujui",
        body: "Studio Scanlator sudah terbuka — kamu bisa mulai unggah project.",
        tone: "sky",
        isAnnouncement: false,
        ctaLabel: "Buka Studio",
      };

    case "scanlator_rejected":
      return {
        category: "notif",
        badge: "SCANLATOR",
        title: "Pengajuan Scanlator Ditolak",
        body: "Lihat catatan penolakan untuk memperbaiki pengajuanmu.",
        tone: "neutral",
        isAnnouncement: false,
      };

    case "scanlator_update":
      return {
        category: "notif",
        badge: "SCANLATOR",
        title: item.target_id || "Pembaruan Scanlator",
        body: item.chapter || "Ada chapter atau info baru dari tim scanlator yang kamu ikuti.",
        tone: "sky",
        isAnnouncement: false,
      };

    case "new_follower":
      return {
        category: "notif",
        badge: "KOMUNITAS",
        title: `${actor} mulai mengikuti kamu`,
        body: "Lihat profil pengguna di komunitas Ryukomik.",
        tone: "neutral",
        isAnnouncement: false,
      };

    case "social_like":
      return {
        category: "notif",
        badge: "KOMUNITAS",
        title: `${actor} menyukai postinganmu`,
        body: "Ketuk untuk melihat postingan.",
        tone: "neutral",
        isAnnouncement: false,
      };

    case "social_reply":
      return {
        category: "notif",
        badge: "KOMUNITAS",
        title: `${actor} membalas postinganmu`,
        body: "Ketuk untuk membaca balasan.",
        tone: "neutral",
        isAnnouncement: false,
      };

    case "social_mention":
      return {
        category: "notif",
        badge: "KOMUNITAS",
        title: `${actor} menyebut kamu`,
        body: "Ketuk untuk melihat percakapan.",
        tone: "neutral",
        isAnnouncement: false,
      };

    case "social_collection":
      return {
        category: "notif",
        badge: "KOMUNITAS",
        title: `${actor} membagikan koleksi kepadamu`,
        body: "Ketuk untuk melihat koleksi.",
        tone: "neutral",
        isAnnouncement: false,
      };

    default:
      return {
        category: "notif",
        badge: "KOMENTAR",
        title: `${actor} membalas komentar kamu`,
        body: "Ketuk untuk langsung menuju kolom komentar.",
        tone: "neutral",
        isAnnouncement: false,
      };
  }
}

export function getNotificationLabel(item: PresentableNotification) {
  if (item.type === "announcement") {
    return [item.notification_title, item.notification_message].filter(Boolean).join(" — ") || "Pengumuman baru dari Ryukomik";
  }
  return describeNotification(item).title;
}
