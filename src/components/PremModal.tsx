"use client";

import { FiX, FiStar } from "react-icons/fi";

export default function PremiumModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <div className="rk-card w-full max-w-sm rounded-xl border border-[var(--line-strong)] p-5 shadow-2xl">
        <div className="flex justify-end mb-2">
          <button onClick={onClose} aria-label="Tutup" className="rounded-lg p-1 text-white/55 hover:bg-white/10 hover:text-white transition">
            <FiX size={18} />
          </button>
        </div>
        <div className="flex justify-center mb-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-cyan-200/20 bg-cyan-400/10">
            <FiStar size={28} className="text-cyan-200" />
          </div>
        </div>
        <h3 className="text-center text-lg font-black text-white mb-2">Fitur Premium</h3>
        <p className="text-center text-sm text-white/65 mb-5 leading-relaxed">
          Fitur ini tersedia khusus untuk member Premium. Upgrade sekarang dan nikmati akses penuh!
        </p>
        <a href="/premium-pay" className="rk-btn-primary mb-2 block w-full rounded-lg py-2.5 text-center text-sm font-bold">
          Upgrade Premium
        </a>
        <button onClick={onClose} className="block w-full rounded-lg py-2 text-center text-xs font-semibold text-white/55 hover:bg-white/5 hover:text-white transition">
          Nanti dulu
        </button>
      </div>
    </div>
  );
}
