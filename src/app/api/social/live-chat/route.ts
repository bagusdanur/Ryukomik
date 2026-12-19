import { assertSameOrigin, bearerToken, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import {
  cleanLiveChatBody,
  countUnreadLiveChatReplies,
  createLiveChatMessage,
  deleteLiveChatMessage,
  listLiveChatMessages,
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

    const messages = await listLiveChatMessages(60);

    return socialJson(
      {
        messages,
        online: liveChatOnlineCount(),
        viewer: { userId: viewerId, isMod },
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
    const deleted = await deleteLiveChatMessage(id, userId, canModerate);
    if (!deleted) {
      return socialJson(
        { error: "Pesan tidak ditemukan atau tidak berhak menghapus." },
        { status: 404 },
      );
    }

    publishLiveChat({ kind: "delete", id });
    return socialJson({ ok: true, id }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
