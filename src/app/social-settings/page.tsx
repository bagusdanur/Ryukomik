import Link from "next/link";
import SocialProfileEditor from "./SocialProfileEditor";

export const dynamic = "force-dynamic";

export default function SocialSettingsPage() {
  return (
    <main className="min-h-dvh bg-[var(--background)] px-4 pb-28 pt-16 text-[var(--foreground)] sm:pt-20">
      <div className="rk-shell max-w-2xl">
        <div className="mb-5">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[var(--accent-2)]">
            Profil sosial
          </p>
          <h1 className="text-2xl font-black text-[var(--foreground)]">Atur profil komunitas</h1>
          <p className="mt-1 text-sm text-[var(--muted-soft)]">
            Kelola inventaris kosmetik, bio, banner, dan tampilan profil publikmu.
          </p>
        </div>

        <SocialProfileEditor />

        <Link
          href="/social-controls"
          className="mt-2 block rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-4 py-3 text-center text-sm font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
        >
          Kelola blokir, mute, dan notifikasi
        </Link>
      </div>
    </main>
  );
}
