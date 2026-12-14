import { Suspense } from "react";
import FilesClient from "@/app/files/FilesClient";

export const dynamic = "force-static";

export default function KomunitasPage() {
  return (
    <Suspense
      fallback={
        <div className="mt-20 text-center text-white/60">Memuat komunitas...</div>
      }
    >
      <FilesClient />
    </Suspense>
  );
}
