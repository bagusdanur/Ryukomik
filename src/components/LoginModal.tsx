"use client";
import Link from "next/link";
import { FcGoogle } from "react-icons/fc";
import { FiBookmark, FiCheckCircle, FiX } from "react-icons/fi";
import MarqueeCoverGrid from "@/components/MarqueeCoverGrid";

type LoginModalProps = {
  close: () => void;
};

export default function LoginModal({ close }: LoginModalProps) {
  const login = () => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/api/auth/google/start?next=${next}`;
  };

  return (
    <>
      {/* BACKDROP WITH MARQUEE */}
      <div
        className="fixed inset-0 z-40 overflow-hidden bg-[#07090e]/85 backdrop-blur-sm"
        onClick={close}
      >
        <MarqueeCoverGrid
          opacity={0.16}
          tiltAngle={-8}
          scale={1.12}
          overlayGradient="radial-gradient(circle at center, rgba(7, 9, 14, 0.6) 20%, rgba(7, 9, 14, 0.92) 90%), linear-gradient(to bottom, rgba(7, 9, 14, 0.8) 0%, transparent 40%, rgba(7, 9, 14, 0.95) 100%)"
        />
      </div>

      {/* MODAL */}
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 
        rk-card text-white w-[92%] max-w-[380px]
        rounded-xl z-50 bg-[var(--surface-1)] border border-[var(--line-strong)] shadow-2xl shadow-black/80"
      >
        {/* HEADER */}
        <div className="relative px-5 pt-5 pb-4 border-b border-white/10">
          <button
            type="button"
            onClick={close}
            aria-label="Tutup modal login"
            className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-lg text-white/55 transition hover:bg-white/10 hover:text-white"
          >
            <FiX size={17} />
          </button>
          <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--accent-2)]/25 bg-[var(--accent)]/15 text-[var(--accent-2)]">
            <FiBookmark size={18} />
          </div>
          <h2 className="text-center text-lg font-black">
            Masuk ke Ryukomik
          </h2>
          <p className="text-xs text-white/60 text-center mt-1">
            Satu klik dengan akun Google kamu
          </p>
        </div>

        {/* CONTENT */}
        <div className="p-5 space-y-4">
          <ul className="space-y-2 rounded-lg border border-white/[0.08] bg-[var(--surface-0)] p-3.5 text-xs text-white/75">
            <li className="flex items-center gap-2">
              <FiCheckCircle size={13} className="shrink-0 text-[var(--accent-2)]" />
              <span>Simpan bookmark &amp; riwayat baca lintas perangkat</span>
            </li>
            <li className="flex items-center gap-2">
              <FiCheckCircle size={13} className="shrink-0 text-[var(--accent-2)]" />
              <span>Kumpulkan Shards, streak harian &amp; naik level</span>
            </li>
            <li className="flex items-center gap-2">
              <FiCheckCircle size={13} className="shrink-0 text-[var(--accent-2)]" />
              <span>Ikut komentar, komunitas &amp; notifikasi rilis chapter</span>
            </li>
          </ul>

          <button
            type="button"
            onClick={login}
            className="w-full flex items-center justify-center gap-3
            bg-white text-black py-3 rounded-lg
            hover:bg-gray-100 active:scale-[0.99] transition cursor-pointer"
          >
            <FcGoogle size={21} />
            <span className="font-bold text-sm">Lanjutkan dengan Google</span>
          </button>
        </div>

        {/* FOOTER */}
        <div className="px-5 pb-4 text-center text-[11px] text-white/55">
          Dengan masuk, kamu menyetujui{" "}
          <Link href="/privacy-policy" onClick={close} className="underline hover:text-white">
            Kebijakan Privasi
          </Link>
        </div>
      </div>
    </>
  );
}
