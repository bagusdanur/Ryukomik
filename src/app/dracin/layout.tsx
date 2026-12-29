import type { ReactNode } from "react";
import DracinHeader from "@/components/anime/DracinHeader";

export default function DracinLayout({ children }: { children: ReactNode }) {
  return (
    <div className="rk-page">
      <DracinHeader />
      <main>{children}</main>
    </div>
  );
}
