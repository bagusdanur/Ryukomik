import "server-only";

import webPush from "web-push";
import { socialQuery } from "@/lib/social/db";
import { deletePushSubscriptionById } from "@/lib/social/pushStore";
import { SITE_URL } from "@/lib/canonicalUrl";

type PushTargetRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

export type AnnouncementPushResult = {
  total: number;
  sent: number;
  gone: number;
  failed: number;
  skipped?: boolean;
};

/**
 * Broadcast Web Push dari pengumuman admin sesuai target audience.
 * Endpoint yang sudah tidak aktif (404/410) otomatis dibersihkan.
 */
export async function sendAnnouncementWebPush(input: {
  id: string;
  title: string;
  message: string;
  link?: string | null;
  audience: "all" | "free" | "premium";
}): Promise<AnnouncementPushResult> {
  const publicKey = process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    return { total: 0, sent: 0, gone: 0, failed: 0, skipped: true };
  }

  webPush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:contact@ryukomik.com",
    publicKey,
    privateKey,
  );

  let sql = "select ps.id::text as id, ps.endpoint, ps.p256dh, ps.auth from push_subscriptions ps";
  if (input.audience === "premium") {
    sql +=
      " join social_profiles sp on sp.user_id = ps.user_id where coalesce(sp.is_premium, false) = true and (sp.premium_until is null or sp.premium_until > now())";
  } else if (input.audience === "free") {
    sql +=
      " left join social_profiles sp on sp.user_id = ps.user_id where not (coalesce(sp.is_premium, false) = true and (sp.premium_until is null or sp.premium_until > now()))";
  }
  sql += " order by ps.id asc";

  const { rows } = await socialQuery<PushTargetRow>(sql);
  if (!rows.length) {
    return { total: 0, sent: 0, gone: 0, failed: 0 };
  }

  const baseUrl = SITE_URL || "https://v1.ryukomik.com";
  const targetUrl = input.link && input.link.startsWith("/") && !input.link.startsWith("//")
    ? `${baseUrl}${input.link}`
    : `${baseUrl}/notifications?tab=info`;

  const payload = JSON.stringify({
    title: input.title.slice(0, 120),
    body: input.message.replace(/\s+/g, " ").trim().slice(0, 220),
    url: targetUrl,
    tag: `announcement-${input.id}`,
  });

  const concurrency = 12;
  let sent = 0;
  let gone = 0;
  let failed = 0;
  let cursor = 0;

  async function worker() {
    while (cursor < rows.length) {
      const sub = rows[cursor++];
      try {
        const res = await webPush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
          { TTL: 86400, urgency: "high" },
        );
        if (res.statusCode >= 200 && res.statusCode < 300) sent += 1;
        else failed += 1;
      } catch (cause) {
        const code = (cause as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          gone += 1;
          await deletePushSubscriptionById(sub.id).catch(() => {});
        } else {
          failed += 1;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, rows.length) }, worker));
  return { total: rows.length, sent, gone, failed };
}
