import {
  liveChatOnlineCount,
  subscribeLiveChat,
  type LiveChatSignal,
} from "@/lib/social/liveChatBus";

/**
 * /api/social/live-chat/stream — aliran SSE real-time untuk Live Chat global.
 * Heartbeat tiap 20 detik menjaga koneksi tetap hidup di balik Cloudflare/Nginx.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEARTBEAT_MS = 20_000;
const MAX_LIFE_MS = 10 * 60_000;

export async function GET(request: Request) {
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };

      const unsubscribe = subscribeLiveChat((signal: LiveChatSignal) => {
        if (signal.kind === "message") send("message", signal.message);
        else if (signal.kind === "delete") send("delete", { id: signal.id });
        else if (signal.kind === "reaction") send("reaction", { id: signal.id, reactions: signal.reactions });
        else if (signal.kind === "pin") send("pin", { pinned: signal.pinned });
        else if (signal.kind === "presence") send("presence", { online: signal.online });
      });

      send("ready", { online: liveChatOnlineCount() });

      const heartbeat = setInterval(() => send("ping", { t: Date.now() }), HEARTBEAT_MS);

      const finish = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* sudah tertutup */
        }
      };

      const life = setTimeout(finish, MAX_LIFE_MS);
      cleanup = () => {
        clearTimeout(life);
        finish();
      };

      request.signal.addEventListener("abort", () => cleanup());
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
