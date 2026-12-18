import type { Metadata } from "next";
import Link from "next/link";
import { FiArrowRight, FiBook, FiMail } from "react-icons/fi";

export const metadata: Metadata = {
  title: "Tentang Ryukomik",
  description: "Tentang Ryukomik — platform baca manga, manhwa, manhua, dan komunitas pembaca bahasa Indonesia.",
};

export default function AboutPage() {
  return (
    <main className="rk-page rk-app-surface px-4 pb-24 pt-20 text-white">
      <div className="rk-card mx-auto max-w-2xl rounded-xl p-5 sm:p-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-2)]">
          Tentang Kami
        </p>
        <h1 className="mt-1.5 mb-4 flex items-center gap-2 text-2xl font-black">
          <FiBook className="text-[var(--accent-2)]" /> Tentang Ryukomik
        </h1>

        <div className="space-y-4 text-sm leading-relaxed text-white/75">
          <p>
            Ryukomik adalah platform baca manga, manhwa, dan manhua bahasa Indonesia yang dirancang ringan,
            cepat, dan nyaman di perangkat mobile maupun desktop. Selain katalog bacaan lintas sumber,
            Ryukomik juga menghadirkan ruang komunitas, sistem Rank Murim &amp; Shards, serta Ryukomik Studio
            bagi para tim scanlator independen.
          </p>

          <p>
            Ryukomik dibangun sebagai{" "}
            <strong className="text-white">Progressive Web App (PWA)</strong>{" "}
            dengan dukungan sinkronisasi akun, bookmark &amp; notifikasi rilis chapter, hingga unduhan PDF/ZIP
            untuk dibaca saat offline.
          </p>

          <div>
            <p className="mb-2 font-semibold text-white">Komitmen kami:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Menghadirkan pengalaman membaca yang bersih, tajam, dan cepat di semua layar</li>
              <li>Mendukung komunitas pembaca dan tim scanlator lokal secara transparan</li>
              <li>Menghormati hak cipta serta privasi setiap pengguna</li>
            </ul>
          </div>

          <p>
            Untuk katalog lintas sumber eksternal, Ryukomik tidak mengklaim kepemilikan atas karya yang
            bersumber dari pihak ketiga dan menyediakan jalur pelaporan hak cipta melalui halaman{" "}
            <Link href="/dmca" className="font-semibold text-[var(--accent-2)] hover:underline">
              DMCA
            </Link>
            .
          </p>

          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              href="/help"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-bold text-white transition hover:brightness-110"
            >
              Panduan Rank &amp; Shards <FiArrowRight size={13} />
            </Link>
            <Link
              href="/scanlator/panduan"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white/80 transition hover:bg-white/[0.08] hover:text-white"
            >
              Panduan Scanlator
            </Link>
          </div>

          <div className="pt-4 border-t border-white/10">
            <p className="flex items-center gap-2 font-semibold text-white">
              <FiMail className="text-[var(--accent-2)] shrink-0" /> Kontak
            </p>
            <p className="mt-1 text-white/65">
              Jika ada pertanyaan, saran, atau laporan hak cipta, silakan hubungi kami melalui email:
            </p>

            <a
              href="mailto:ryuzunime17@gmail.com"
              className="mt-2 inline-block font-bold text-[var(--accent-2)] transition-colors duration-200 hover:underline"
            >
              ryuzunime17@gmail.com
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
