import NotificationsClient from "./NotificationsClient";

export const dynamic = "force-dynamic";

export default function NotificationsPage() {
  return (
    <main className="rk-page px-3 pb-24 pt-20 text-[var(--foreground)] sm:px-4">
      <div className="rk-shell max-w-2xl">
        <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[var(--accent-2)]">
          Notifikasi &amp; Info
        </p>
        <h1 className="mb-4 mt-0.5 text-2xl font-black text-[var(--foreground)]">Notifikasi</h1>
        <NotificationsClient />
      </div>
    </main>
  );
}
