"use client";

import { useContext, useMemo } from "react";
import { AuthContext } from "@/components/auth/AuthProvider";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";

export default function ArenaClient() {
  const { user: localUser } = useContext(AuthContext);
  const { user: supaUser } = useSupabaseUser();
  const user = localUser || supaUser;

  const iframeSrc = useMemo(() => {
    const meta =
      user && "user_metadata" in user && user.user_metadata && typeof user.user_metadata === "object"
        ? (user.user_metadata as Record<string, unknown>)
        : null;
    const rawName =
      (user && "username" in user && typeof user.username === "string" ? user.username : null) ||
      (typeof meta?.username === "string" ? meta.username : null) ||
      (typeof meta?.full_name === "string" ? meta.full_name : null) ||
      "";
    const clean = rawName.replace(/[^\w\s.\-]/g, "").trim().slice(0, 18);
    return clean
      ? `/games/arena/index.html?player=${encodeURIComponent(clean)}`
      : "/games/arena/index.html";
  }, [user]);

  return (
    <main className="fixed inset-0 z-[60] h-[100dvh] w-full overflow-hidden bg-black">
      <iframe
        src={iframeSrc}
        title="Ryukomik Arena — Fighting VS AI"
        className="block h-full w-full border-0 bg-black"
        allow="fullscreen; autoplay; gamepad; vibration"
        allowFullScreen
      />
    </main>
  );
}
