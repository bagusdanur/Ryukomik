import type { Metadata } from "next";
import Link from "next/link";
import {
  FiArrowRight,
  FiAward,
  FiBookOpen,
  FiCheckCircle,
  FiDownload,
  FiGift,
  FiHeart,
  FiHelpCircle,
  FiLayers,
  FiShield,
  FiShoppingBag,
  FiTrendingUp,
  FiZap,
} from "react-icons/fi";
import { FaCrown, FaPenNib, FaTools, FaUserShield } from "react-icons/fa";
import CommunityBadges from "@/components/CommunityBadges";
import ShardIcon from "@/components/rewards/ShardIcon";
import { MURIM_RANK_TIERS, RARITY_META, type CosmeticRarity } from "@/lib/cosmetics";
import { QUEST_DEFS } from "@/lib/rewards/quests";

export const metadata: Metadata = {
  title: "Panduan Tingkatan Rank, XP & Shards",
  description:
    "Panduan lengkap Ryukomik: daftar 8 tingkatan Rank Murim, rumus Level & XP, cara mengumpulkan & memakai Shards, daftar badge akun, dan bantuan pembaca.",
  alternates: { canonical: "https://ryukomik.com/help" },
};

const NAV_SECTIONS = [
  { id: "rank", label: "Tingkatan Rank" },
  { id: "xp", label: "Level & XP" },
  { id: "shards", label: "Cara Dapat Shards" },
  { id: "toko", label: "Kegunaan Shards" },
  { id: "badge", label: "Badge Akun" },
  { id: "bantuan", label: "Bantuan & FAQ" },
] as const;

const ASCENDING_TIERS = [...MURIM_RANK_TIERS].reverse();
const DAILY_QUESTS = QUEST_DEFS.filter((q) => q.period === "daily");
const WEEKLY_QUESTS = QUEST_DEFS.filter((q) => q.period === "weekly");
const ACHIEVEMENTS = QUEST_DEFS.filter((q) => q.period === "once");

const RARITY_ORDER: { key: CosmeticRarity; desc: string }[] = [
  { key: "uncommon", desc: "Item kosmetik awal dengan harga ramah untuk pembaca baru." },
  { key: "rare", desc: "Desain warna & pola khusus yang mencolok di komentar dan profil." },
  { key: "epic", desc: "Koleksi tingkat lanjut dengan syarat level dan tampilan premium." },
  { key: "prestige", desc: "Kosmetik tertinggi untuk pembaca setia dengan aura emas khas Ryukomik." },
];

const FAQ_ITEMS = [
  {
    q: "Kenapa XP atau Shards saya tidak bertambah setelah membaca chapter?",
    a: "Pastikan kamu sudah login dengan akun Google. Chapter yang sama hanya dihitung 1 kali (chapter unik) agar adil bagi semua pembaca. Selain itu, aktivitas langsung memiliki batas harian WIB (100 Shards/hari untuk Free, 200 Shards/hari untuk VIP) — misi harian/mingguan dan absen tetap bisa diklaim terpisah.",
  },
  {
    q: "Kenapa badge Rank Murim belum muncul di komentar saya?",
    a: "Rank I (Initiate, Lv. 1–4) memang belum menampilkan badge di komentar agar tampilan tetap bersih. Badge Rank Murim otomatis muncul begitu akunmu mencapai Level 5 (Rank II · Disciple, 400 XP).",
  },
  {
    q: "Bagaimana jika gambar chapter gagal dimuat atau lambat?",
    a: "Coba muat ulang halaman, atau ganti sumber bacaan lewat tombol Sumber di bar atas. Untuk seri Project resmi Ryukomik, gambar disajikan langsung dari CDN lokal berkecepatan tinggi.",
  },
  {
    q: "Bagaimana cara download chapter PDF/ZIP dan batasnya?",
    a: "Buka halaman detail komik, lalu tekan ikon Download di samping chapter. Akun gratis mendapat kuota 5 download per hari (format PDF atau ZIP). Member VIP mendapat download tanpa batas dan fitur Batch Download hingga 5 chapter sekaligus.",
  },
  {
    q: "Apakah bookmark & riwayat baca hilang kalau ganti HP?",
    a: "Tidak, selama kamu login dengan akun Google yang sama. Bookmark, koleksi, riwayat baca, XP, level, dan Shards tersinkronisasi otomatis ke akunmu.",
  },
];

function xpRequiredForLevel(level: number) {
  return Math.max(0, (level - 1) * 100);
}

export default function HelpPage() {
  return (
    <main className="rk-page rk-app-surface px-4 pb-28 pt-20 text-white">
      <div className="mx-auto w-full max-w-3xl">
        {/* ── HERO HEADER ── */}
        <header className="rk-card rounded-xl border-l-[3px] border-l-[var(--accent)] p-5 sm:p-6">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-2)]">
            <FiHelpCircle size={13} /> Pusat Panduan Ryukomik
          </p>
          <h1 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">
            Tingkatan Rank, Level XP &amp; Sistem Shards
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/65">
            Semua aturan resmi tentang 8 tingkatan alam Murim, cara naik level, mengumpulkan Shards,
            menukar kosmetik atau VIP Trial, sampai bantuan dasar membaca di Ryukomik.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/komunitas?tab=shards"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-bold text-white transition hover:brightness-110"
            >
              <ShardIcon size={13} /> Buka Shards &amp; Misi <FiArrowRight size={13} />
            </Link>
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white/80 transition hover:bg-white/[0.08] hover:text-white"
            >
              <FiAward size={13} /> Lihat Leaderboard
            </Link>
            <Link
              href="/scanlator/panduan"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white/80 transition hover:bg-white/[0.08] hover:text-white"
            >
              <FiLayers size={13} /> Panduan Scanlator
            </Link>
          </div>
        </header>

        {/* ── STICKY QUICK NAV ── */}
        <nav
          aria-label="Navigasi panduan"
          className="sticky top-[62px] z-20 mt-4 -mx-1 overflow-x-auto rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)]/95 px-1.5 py-1.5 backdrop-blur no-scrollbar"
        >
          <ul className="flex items-center gap-1 whitespace-nowrap">
            {NAV_SECTIONS.map((item, idx) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold text-white/65 transition hover:bg-white/[0.07] hover:text-white"
                >
                  <span className="text-[10px] text-white/45">{idx + 1}.</span>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* ── 1. TINGKATAN RANK MURIM ── */}
        <section id="rank" className="mt-8 scroll-mt-32">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/20 text-[var(--accent-2)]">
              <FiAward size={15} />
            </span>
            <div>
              <h2 className="text-lg font-black leading-tight">8 Tingkatan Rank Murim</h2>
              <p className="text-xs text-white/60">
                Rank naik otomatis mengikuti Level akunmu dan tampil sebagai badge metalik di komentar &amp; profil.
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] bg-white/[0.03] text-[10px] uppercase tracking-wider text-white/60">
                  <tr>
                    <th className="px-3.5 py-2.5 font-bold">Tingkatan</th>
                    <th className="px-3.5 py-2.5 font-bold">Tampilan Badge</th>
                    <th className="px-3.5 py-2.5 font-bold">Syarat Level</th>
                    <th className="px-3.5 py-2.5 font-bold">Total XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {ASCENDING_TIERS.map((tier, idx) => {
                    const nextTier = ASCENDING_TIERS[idx + 1];
                    const levelRange = nextTier
                      ? `Lv. ${tier.minLevel} – ${nextTier.minLevel - 1}`
                      : `Lv. ${tier.minLevel}+`;
                    const niceName = tier.label.charAt(0) + tier.label.slice(1).toLowerCase();

                    return (
                      <tr key={tier.key} className="hover:bg-white/[0.02]">
                        <td className="px-3.5 py-3">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                            {tier.rank}
                          </span>
                          <span className="font-extrabold" style={{ color: tier.text }}>
                            {niceName}
                          </span>
                        </td>
                        <td className="px-3.5 py-3">
                          {tier.showBadge ? (
                            <CommunityBadges level={tier.minLevel} />
                          ) : (
                            <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-white/55">
                              Belum tampil di komentar
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 font-bold text-white/90 tabular-nums">
                          {levelRange}
                        </td>
                        <td className="px-3.5 py-3 font-semibold text-white/65 tabular-nums">
                          {xpRequiredForLevel(tier.minLevel).toLocaleString("id-ID")} XP
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <p className="mt-2.5 text-xs text-white/60">
            Catatan: Jika kamu memasang <strong className="text-white/90">Gelar Profil</strong> dari Toko Shards, gelar tersebut tampil berdampingan dengan identitas akunmu di profil &amp; komentar.
          </p>
        </section>

        {/* ── 2. SISTEM LEVEL & XP ── */}
        <section id="xp" className="mt-9 scroll-mt-32">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/20 text-[var(--accent-2)]">
              <FiTrendingUp size={15} />
            </span>
            <div>
              <h2 className="text-lg font-black leading-tight">Cara Kerja Level &amp; XP</h2>
              <p className="text-xs text-white/60">
                Setiap <strong className="text-white">100 XP</strong> menaikkan akunmu sebesar 1 Level tanpa batas maksimal.
              </p>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="rk-card rounded-xl p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent-2)]">
                Rumus Level
              </p>
              <p className="mt-1.5 text-base font-black text-white">100 XP = +1 Level</p>
              <p className="mt-1 text-xs leading-relaxed text-white/60">
                Mulai di Level 1 (0 XP). Contoh: 400 XP = Level 5 (Rank II · Disciple).
              </p>
            </div>
            <div className="rk-card rounded-xl p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent-2)]">
                Sumber XP
              </p>
              <p className="mt-1.5 text-base font-black text-white">+5 XP / Chapter</p>
              <p className="mt-1 text-xs leading-relaxed text-white/60">
                Didapat dari membaca chapter unik (tidak dobel di chapter yang sama) serta Absen Harian.
              </p>
            </div>
            <div className="rk-card rounded-xl border border-amber-400/25 p-4">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <FaCrown size={10} /> Bonus VIP
              </p>
              <p className="mt-1.5 text-base font-black text-amber-300">XP ×1.5 &amp; Shards ×2</p>
              <p className="mt-1 text-xs leading-relaxed text-white/65">
                Member VIP naik level 50% lebih cepat dan panen Shards dua kali lipat dari aktivitas &amp; misi.
              </p>
            </div>
          </div>
        </section>

        {/* ── 3. CARA DAPAT SHARDS ── */}
        <section id="shards" className="mt-9 scroll-mt-32">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/20 text-[var(--accent-2)]">
              <ShardIcon size={15} />
            </span>
            <div>
              <h2 className="text-lg font-black leading-tight">Cara Mengumpulkan Shards</h2>
              <p className="text-xs text-white/60">
                Shards adalah mata uang komunitas Ryukomik. Semua periode harian &amp; mingguan mengikuti waktu WIB.
              </p>
            </div>
          </div>

          {/* Aktivitas Langsung */}
          <div className="rk-card rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-white">
                <FiZap size={14} className="text-[var(--accent-2)]" /> Aktivitas Langsung Harian
              </h3>
              <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10.5px] font-bold text-white/70">
                Batas harian: 100 Shards (VIP: 200)
              </span>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                { label: "Baca chapter unik", reward: "+1 Shard / ch", limit: "Maks 40 ch/hari · VIP ×2" },
                { label: "Tulis komentar", reward: "+2 Shards / kom", limit: "Maks 2 kom/hari · VIP ×2" },
                { label: "Buat post di Komunitas", reward: "+3 Shards / post", limit: "Maks 1 post/hari · VIP ×2" },
                { label: "Like post anggota lain", reward: "+1 Shard / like", limit: "Maks 3 like/hari · VIP ×2" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[var(--surface-0)] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">{row.label}</p>
                    <p className="text-[10.5px] text-white/55">{row.limit}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-[var(--accent)]/15 px-2 py-1 text-[11px] font-extrabold text-[var(--accent-2)]">
                    {row.reward}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs">
              <span className="font-bold text-amber-300">Bonus Streak Absen Harian (VIP ×2):</span>
              <span className="font-semibold text-white/85">
                Hari ke-7 <strong className="text-amber-300">+50</strong> · Hari ke-14{" "}
                <strong className="text-amber-300">+75</strong> · Hari ke-30{" "}
                <strong className="text-amber-300">+150</strong> Shards
              </span>
            </div>
          </div>

          {/* Absen, Misi & Marathon */}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rk-card rounded-xl p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-white">
                <FiCheckCircle size={14} className="text-[var(--accent-2)]" /> Misi Harian &amp; Mingguan
              </h3>
              <p className="mt-1 text-xs text-white/60">
                Klaim hadiah di menu <strong className="text-white/85">Komunitas → Shards</strong> (VIP otomatis ×2).
              </p>
              <ul className="mt-3 space-y-1.5 text-xs">
                {[...DAILY_QUESTS, ...WEEKLY_QUESTS].map((q) => (
                  <li key={q.slug} className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-1.5 last:border-0 last:pb-0">
                    <span className="text-white/80">
                      <span className="mr-1.5 rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white/60">
                        {q.period === "daily" ? "Harian" : "Mingguan"}
                      </span>
                      {q.title}
                    </span>
                    <span className="shrink-0 font-extrabold text-[var(--accent-2)]">+{q.shards}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-3">
              <div className="rk-card rounded-xl p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-black text-white">
                  <FiGift size={14} className="text-amber-300" /> Achievement Permanen
                </h3>
                <p className="mt-1 text-xs text-white/60">
                  Hadiah sekali seumur hidup saat mencapai milestone baca, streak, dan komentar.
                </p>
                <ul className="mt-2.5 space-y-1.5 text-xs">
                  {ACHIEVEMENTS.map((a) => (
                    <li key={a.slug} className="flex items-center justify-between gap-2">
                      <span className="text-white/80">{a.title}</span>
                      <span className="shrink-0 font-extrabold text-amber-300">+{a.shards}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rk-card rounded-xl p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-black text-white">
                  <FiAward size={14} className="text-amber-300" /> Hadiah Marathon Reading
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-white/65">
                  Masuk Top 3 pembaca di <Link href="/marathon" className="font-bold text-[var(--accent-2)] hover:underline">Marathon</Link> untuk mendapat:
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-white/[0.07] bg-[var(--surface-0)] p-2.5">
                    <p className="text-[10px] font-bold uppercase text-white/55">Mingguan</p>
                    <p className="mt-0.5 font-bold text-white">#1: 250 · #2: 150 · #3: 100</p>
                  </div>
                  <div className="rounded-lg border border-white/[0.07] bg-[var(--surface-0)] p-2.5">
                    <p className="text-[10px] font-bold uppercase text-white/55">Bulanan</p>
                    <p className="mt-0.5 font-bold text-white">#1: 600 · #2: 400 · #3: 250</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. KEGUNAAN SHARDS ── */}
        <section id="toko" className="mt-9 scroll-mt-32">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/20 text-[var(--accent-2)]">
              <FiShoppingBag size={15} />
            </span>
            <div>
              <h2 className="text-lg font-black leading-tight">Kegunaan Shards</h2>
              <p className="text-xs text-white/60">
                Tukar Shards hasil membaca menjadi kustomisasi profil, VIP Trial, atau dukungan ke scanlator.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rk-card rounded-xl p-4">
              <p className="flex items-center gap-1.5 text-xs font-black text-[var(--accent-2)]">
                <FiShoppingBag size={13} /> Toko Kosmetik
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-white/65">
                Beli &amp; pasang permanen 5 jenis kosmetik: <strong className="text-white/90">Frame Avatar</strong>,{" "}
                <strong className="text-white/90">Warna Nama</strong>, <strong className="text-white/90">Gelembung Komentar</strong>,{" "}
                <strong className="text-white/90">Banner Profil</strong>, dan <strong className="text-white/90">Gelar Profil</strong>.
              </p>
            </div>

            <div className="rk-card rounded-xl p-4">
              <p className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <FaCrown size={12} /> Tukar VIP Trial
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-white/65">
                Tukar <strong className="text-white">2.000 Shards</strong> untuk mengaktifkan{" "}
                <strong className="text-amber-300">VIP 3 Hari gratis</strong> (bebas iklan &amp; bonus Shards ×2). Syarat: minimal Level 5, cooldown 30 hari.
              </p>
            </div>

            <div className="rk-card rounded-xl p-4">
              <p className="flex items-center gap-1.5 text-xs font-black text-emerald-300">
                <FiHeart size={13} /> Dukung Scanlator
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-white/65">
                Kirim tip <strong className="text-white">10 / 25 / 50 Shards</strong> langsung di profil tim scanlator (min. Level 3, maks 50/hari per tim, 100/hari total). 100% masuk ke tim!
              </p>
            </div>
          </div>

          {/* Rarity guide */}
          <div className="mt-3 rk-card rounded-xl p-4">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-white/60">
              Tingkat Kelangkaan Kosmetik
            </p>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {RARITY_ORDER.map(({ key, desc }) => {
                const meta = RARITY_META[key];
                return (
                  <div
                    key={key}
                    className="flex items-start gap-2.5 rounded-lg border border-white/[0.07] bg-[var(--surface-0)] p-3"
                  >
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[9.5px] font-black tracking-wider ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                    >
                      {meta.label}
                    </span>
                    <p className="text-xs leading-snug text-white/65">{desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 5. BADGE AKUN ── */}
        <section id="badge" className="mt-9 scroll-mt-32">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/20 text-[var(--accent-2)]">
              <FiShield size={15} />
            </span>
            <div>
              <h2 className="text-lg font-black leading-tight">Arti Badge di Komentar &amp; Profil</h2>
              <p className="text-xs text-white/60">
                Penanda peran dan prestasi resmi yang tampil otomatis di sebelah nama akun.
              </p>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {[
              {
                badge: (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-zinc-950">
                    <FaCrown size={8} /> VIP
                  </span>
                ),
                desc: "Member Premium aktif. Bebas iklan, XP ×1.5, Shards ×2, dan wallpaper komentar VIP.",
              },
              {
                badge: (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-white">
                    <FaPenNib size={8} /> SCANLATOR
                  </span>
                ),
                desc: "Kreator/tim terjemahan terverifikasi yang menerbitkan seri di Ryukomik.",
              },
              {
                badge: (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-3)] px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-white">
                    <FaUserShield size={8} /> ADMIN
                  </span>
                ),
                desc: "Pengelola utama situs dan moderasi komunitas Ryukomik.",
              },
              {
                badge: (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-950">
                    <FaTools size={8} /> STAFF
                  </span>
                ),
                desc: "Tim moderator dan peninjau konten resmi Ryukomik.",
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-3.5"
              >
                <div className="pt-0.5 shrink-0">{item.badge}</div>
                <p className="text-xs leading-relaxed text-white/65">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── 6. BANTUAN & FAQ ── */}
        <section id="bantuan" className="mt-9 scroll-mt-32">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/20 text-[var(--accent-2)]">
              <FiBookOpen size={15} />
            </span>
            <div>
              <h2 className="text-lg font-black leading-tight">Bantuan Pembaca &amp; FAQ</h2>
              <p className="text-xs text-white/60">
                Jawaban cepat untuk kendala membaca, download PDF/ZIP, dan sinkronisasi akun.
              </p>
            </div>
          </div>

          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            <div className="rk-card rounded-xl p-4">
              <p className="flex items-center gap-1.5 text-xs font-black text-white">
                <FiBookOpen size={13} className="text-[var(--accent-2)]" /> Tips Membaca
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-white/65">
                <li>Ketuk tengah layar saat membaca untuk memunculkan/menyembunyikan bar navigasi.</li>
                <li>Gunakan tombol <strong>Bookmark</strong> &amp; ikon lonceng untuk notifikasi rilis chapter baru.</li>
              </ul>
            </div>
            <div className="rk-card rounded-xl p-4">
              <p className="flex items-center gap-1.5 text-xs font-black text-white">
                <FiDownload size={13} className="text-[var(--accent-2)]" /> Download &amp; Offline
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-white/65">
                <li>Unduh chapter sebagai <strong>PDF</strong> atau <strong>ZIP</strong> dari daftar chapter.</li>
                <li>Free: 5 download/hari · VIP: Unlimited &amp; Batch 5 chapter sekaligus.</li>
              </ul>
            </div>
          </div>

          <div className="space-y-2">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.q}
                className="group rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-4 py-3"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-bold text-white/90">
                  <span>{item.q}</span>
                  <FiArrowRight
                    size={13}
                    className="shrink-0 text-white/55 transition-transform group-open:rotate-90"
                  />
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-white/65">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
