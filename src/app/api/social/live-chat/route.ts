import { assertSameOrigin, bearerToken, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import {
  cleanLiveChatBody,
  countUnreadLiveChatReplies,
  createLiveChatMessage,
  deleteLiveChatMessage,
  getLiveChatMute,
  getPinnedLiveChatMessage,
  listLiveChatMessages,
  setLiveChatMute,
  setLiveChatPin,
  toggleLiveChatReaction,
  validateLiveChatMedia,
} from "@/lib/social/liveChat";
import {
  checkLiveChatCooldown,
  liveChatOnlineCount,
  publishLiveChat,
} from "@/lib/social/liveChatBus";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { getCachedRole, getVerifiedUserId } from "@/lib/serverRoleCache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get("unreadOnly") === "1";

    let viewerId: string | null = null;
    let isMod = false;
    let viewerUsername: string | null = null;
    let mutedUntil: string | null = null;
    const token = bearerToken(request);
    if (token) {
      try {
        viewerId = await getVerifiedUserId(token);
        const role = await getCachedRole(viewerId);
        isMod = Boolean(role.isAdmin || role.isStaff);
      } catch {
        viewerId = null;
        isMod = false;
      }
    }

    if (unreadOnly) {
      if (!viewerId) {
        return socialJson(
          { unreadReplies: 0, latestSeq: 0 },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
      const sinceSeq = Number(url.searchParams.get("sinceSeq") || "0");
      const summary = await countUnreadLiveChatReplies(viewerId, sinceSeq);
      return socialJson(summary, { headers: { "Cache-Control": "no-store" } });
    }

    const [messages, pinned] = await Promise.all([
      listLiveChatMessages(60),
      getPinnedLiveChatMessage(),
    ]);

    if (viewerId) {
      const [mute, prof] = await Promise.all([
        getLiveChatMute(viewerId),
        socialQuery<{ username: string | null }>(
          "select username from social_profiles where user_id = $1 limit 1",
          [viewerId],
        ),
      ]);
      mutedUntil = mute?.mutedUntil ?? null;
      viewerUsername = prof.rows[0]?.username ?? null;
    }

    return socialJson(
      {
        messages,
        pinned,
        online: liveChatOnlineCount(),
        viewer: { userId: viewerId, username: viewerUsername, isMod, mutedUntil },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return socialError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    await ensureSocialProfile(userId);

    const mute = await getLiveChatMute(userId);
    if (mute) {
      const untilText = new Date(mute.mutedUntil).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta",
      });
      return socialJson(
        { error: `Kamu sedang di-mute di Live Chat sampai ${untilText} WIB.` },
        { status: 403 },
      );
    }

    if (!socialLimit(request, userId, 25)) {
      return socialJson({ error: "Terlalu cepat, tunggu sebentar ya." }, { status: 429 });
    }

    const waitMs = checkLiveChatCooldown(userId, 2_000);
    if (waitMs > 0) {
      return socialJson(
        { error: `Tunggu ${Math.ceil(waitMs / 1000)} detik sebelum kirim lagi.` },
        { status: 429 },
      );
    }

    const payload = (await request.json().catch(() => ({}))) as {
      body?: unknown;
      mediaUrl?: unknown;
      mediaType?: unknown;
      replyToId?: unknown;
    };
    const text = cleanLiveChatBody(payload.body);
    const media = validateLiveChatMedia(payload.mediaUrl, payload.mediaType);
    if (media.error) {
      return socialJson({ error: media.error }, { status: 400 });
    }
    if (!text && !media.mediaUrl) {
      return socialJson({ error: "Pesan tidak boleh kosong." }, { status: 400 });
    }

    const replyToId =
      typeof payload.replyToId === "string" && UUID.test(payload.replyToId.trim())
        ? payload.replyToId.trim()
        : null;

    const message = await createLiveChatMessage({
      userId,
      body: text,
      mediaUrl: media.mediaUrl,
      mediaType: media.mediaType,
      replyToId,
    });
    publishLiveChat({ kind: "message", message });

    return socialJson({ message }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      messageId?: string | null;
      emoji?: string;
      targetUserId?: string;
      minutes?: number;
      reason?: string;
    };

    if (body.action === "react") {
      if (!socialLimit(request, userId, 45)) {
        return socialJson({ error: "Terlalu cepat." }, { status: 429 });
      }
      const messageId = typeof body.messageId === "string" ? body.messageId.trim() : "";
      const emoji = typeof body.emoji === "string" ? body.emoji.trim() : "";
      if (!UUID.test(messageId) || !emoji) {
        return socialJson({ error: "Reaksi tidak valid." }, { status: 400 });
      }
      const reactions = await toggleLiveChatReaction(messageId, userId, emoji);
      if (!reactions) {
        return socialJson({ error: "Pesan atau emoji tidak valid." }, { status: 400 });
      }
      publishLiveChat({ kind: "reaction", id: messageId, reactions });
      return socialJson({ ok: true, id: messageId, reactions }, { headers: { "Cache-Control": "no-store" } });
    }

    const role = await getCachedRole(userId);
    const isMod = Boolean(role.isAdmin || role.isStaff);
    if (!isMod) {
      return socialJson({ error: "Khusus Admin atau Moderator." }, { status: 403 });
    }

    if (body.action === "pin") {
      const rawId = typeof body.messageId === "string" ? body.messageId.trim() : null;
      if (rawId && !UUID.test(rawId)) {
        return socialJson({ error: "ID pesan tidak valid." }, { status: 400 });
      }
      const pinned = await setLiveChatPin(rawId);
      publishLiveChat({ kind: "pin", pinned });
      return socialJson({ ok: true, pinned }, { headers: { "Cache-Control": "no-store" } });
    }

    if (body.action === "mute") {
      const targetUserId = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
      if (!UUID.test(targetUserId) || targetUserId === userId) {
        return socialJson({ error: "Target user tidak valid." }, { status: 400 });
      }
      const targetRole = await getCachedRole(targetUserId);
      if (targetRole.isAdmin) {
        return socialJson({ error: "Tidak dapat mute Admin." }, { status: 403 });
      }
      const minutes = Number(body.minutes ?? 10);
      const res = await setLiveChatMute(targetUserId, minutes, userId, body.reason);
      return socialJson({ ok: true, ...res }, { headers: { "Cache-Control": "no-store" } });
    }

    return socialJson({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    const url = new URL(request.url);
    const id = url.searchParams.get("id")?.trim() || "";
    if (!UUID.test(id)) {
      return socialJson({ error: "ID pesan tidak valid." }, { status: 400 });
    }

    const role = await getCachedRole(userId);
    const canModerate = Boolean(role.isAdmin || role.isStaff);
    const { deleted, wasPinned } = await deleteLiveChatMessage(id, userId, canModerate);
    if (!deleted) {
      return socialJson(
        { error: "Pesan tidak ditemukan atau tidak berhak menghapus." },
        { status: 404 },
      );
    }

    publishLiveChat({ kind: "delete", id });
    if (wasPinned) {
      publishLiveChat({ kind: "pin", pinned: null });
    }
    return socialJson({ ok: true, id }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
