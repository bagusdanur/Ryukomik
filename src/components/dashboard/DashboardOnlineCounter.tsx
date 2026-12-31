"use client";

import { useEffect, useState } from "react";
import { FiActivity } from "react-icons/fi";
import { DashBadge, DashStat } from "./ui";

export default function DashboardOnlineCounter() {
  const [count, setCount] = useState<number | null>(() =>
    typeof window !== "undefined" && typeof window.__rkOnlineCount === "number"
      ? window.__rkOnlineCount
      : null,
  );

  useEffect(() => {
    const handleOnlineCount = (event: Event) => {
      const detail = (event as CustomEvent<{ count?: number }>).detail;
      setCount(detail?.count ?? 0);
    };

    window.addEventListener("rk-online-count-change", handleOnlineCount);
    return () => {
      window.removeEventListener("rk-online-count-change", handleOnlineCount);
    };
  }, []);

  if (count === null) return null;

  return (
    <DashStat
      label="Pengunjung Online"
      value={count.toLocaleString("id-ID")}
      detail="Realtime sesi aktif"
      tone="ok"
      icon={<FiActivity size={15} />}
      badge={
        <DashBadge tone="ok">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Live
        </DashBadge>
      }
    />
  );
}
