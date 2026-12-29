"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FiBell, FiCheckCircle, FiEye, FiGift, FiHome, FiImage, FiLoader, FiPauseCircle, FiPlayCircle, FiSend, FiTrash2, FiUpload, FiX } from "react-icons/fi";
import CustomSelect from "@/components/ui/CustomSelect";

type Announcement = {
  id: string;
  title: string;
  message: string;
  link?: string | null;
  image_url?: string | null;
  show_home_banner?: boolean;
  reward_shards?: number;
  audience: "all" | "free" | "premium";
  is_active: boolean;
  published_at: string;
  expires_at?: string | null;
  created_at: string;
  read_count: number;
  claim_count?: number;
};

type Props = { getAdminToken: () => Promise<string | null> };

export default function AnnouncementsTab({ getAdminToken }: Props) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [showHomeBanner, setShowHomeBanner] = useState(false);
  const [rewardShards, setRewardShards] = useState("");
  const [audience, setAudience] = useState<"all" | "free" | "premium">("all");
  const [expiresAt, setExpiresAt] = useState("");
  const [sendPush, setSendPush] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const adminFetch = useCallback(async (init?: RequestInit) => {
    const token = await getAdminToken();
    if (!token) throw new Error("Sesi admin tidak tersedia.");
    return fetch("/api/admin/announcements", {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...init?.headers },
    });
  }, [getAdminToken]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await adminFetch();
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Gagal memuat pengumuman.");
      setItems(json.items || []);
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Gagal memuat pengumuman.", isError: true });
    } finally {
      setLoading(false);
    }
  }, [adminFetch]);

  useEffect(() => { void load(); }, [load]);

  async function uploadImageFile(file: File, targetId?: string) {
    setUploadingImage(true);
    setNotice(null);
    try {
      const token = await getAdminToken();
      if (!token) throw new Error("Sesi admin tidak tersedia.");
      const form = new FormData();
      form.append("image", file);
      const res = await fetch("/api/images/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error || "Gagal mengunggah gambar.");
      if (targetId) {
        const patchRes = await adminFetch({
          method: "PATCH",
          body: JSON.stringify({ id: targetId, imageUrl: json.url }),
        });
        const patchJson = await patchRes.json();
        if (!patchRes.ok) throw new Error(patchJson.error || "Gagal memperbarui gambar pengumuman.");
        setItems((current) =>
          current.map((entry) => (entry.id === targetId ? { ...entry, image_url: json.url } : entry)),
        );
        setNotice({ text: "Gambar pengumuman berhasil diperbarui." });
      } else {
        setImageUrl(json.url);
      }
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Gagal mengunggah gambar.", isError: true });
    } finally {
      setUploadingImage(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setNotice(null);
    try {
      const response = await adminFetch({
        method: "POST",
        body: JSON.stringify({
          title,
          message,
          link: link || null,
          imageUrl: imageUrl.trim() || null,
          showHomeBanner,
          rewardShards: rewardShards ? Math.max(0, Math.min(5000, Math.floor(Number(rewardShards) || 0))) : 0,
          audience,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
          sendPush,
        }),
      });
      const json = (await response.json()) as {
        error?: string;
        push?: { total: number; sent: number; gone: number; failed: number; skipped?: boolean } | null;
      };
      if (!response.ok) throw new Error(json.error || "Gagal mengirim pengumuman.");
      setTitle("");
      setMessage("");
      setLink("");
      setImageUrl("");
      setShowHomeBanner(false);
      setRewardShards("");
      setExpiresAt("");
      setAudience("all");
      setSendPush(false);
      const pushSummary = json.push
        ? json.push.skipped
          ? " (Web Push dilewati karena VAPID belum diset)"
          : ` + Web Push terkirim ke ${json.push.sent}/${json.push.total} perangkat.`
        : ".";
      setNotice({ text: `Pengumuman sudah tampil di Tab Info notifikasi pengguna${pushSummary}` });
      await load();
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Gagal mengirim pengumuman.", isError: true });
    } finally {
      setSending(false);
    }
  }

  async function toggleHome(item: Announcement) {
    setBusyId(item.id);
    setNotice(null);
    try {
      const next = !item.show_home_banner;
      const response = await adminFetch({
        method: "PATCH",
        body: JSON.stringify({ id: item.id, showHomeBanner: next }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Gagal mengubah tampilan beranda.");
      setItems((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, show_home_banner: next } : entry)),
      );
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Gagal mengubah tampilan beranda.", isError: true });
    } finally {
      setBusyId(null);
    }
  }

  async function toggle(item: Announcement) {
    setBusyId(item.id);
    setNotice(null);
    try {
      const response = await adminFetch({
        method: "PATCH",
        body: JSON.stringify({ id: item.id, isActive: !item.is_active }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Gagal mengubah pengumuman.");
      setItems((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, is_active: !item.is_active } : entry)),
      );
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Gagal mengubah pengumuman.", isError: true });
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item: Announcement) {
    setBusyId(item.id);
    setNotice(null);
    try {
      const response = await adminFetch({ method: "DELETE", body: JSON.stringify({ id: item.id }) });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Gagal menghapus pengumuman.");
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setConfirmDeleteId(null);
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Gagal menghapus pengumuman.", isError: true });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[var(--accent-2)]">Broadcast &amp; Info</p>
        <h1 className="mt-1 text-2xl font-black text-[var(--foreground)]">Pengumuman pengguna</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Pengumuman otomatis muncul di <strong>Tab Info</strong> lonceng notifikasi dan halaman <code>/notifications?tab=info</code> seluruh pengguna sesuai target.
        </p>
      </header>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.isError
              ? "border-rose-500/35 bg-rose-500/10 text-rose-300"
              : "border-[color:color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--foreground)]"
          }`}
        >
          {notice.text}
        </div>
      )}

      <form onSubmit={submit} className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <FiBell className="text-[var(--accent-2)]" />
          <h2 className="font-bold text-[var(--foreground)]">Buat pengumuman baru</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-bold text-[var(--muted)]">Judul</span>
            <input
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rk-input w-full rounded-xl px-4 py-3"
              placeholder="Contoh: Ryukomik Kembali Online & Kompensasi VIP"
            />
          </label>

          <label className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-bold text-[var(--muted)]">Isi pengumuman</span>
            <textarea
              required
              maxLength={500}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="rk-input w-full resize-y rounded-xl px-4 py-3"
              placeholder="Tulis informasi lengkap yang akan dibaca pengguna di Tab Info…"
            />
            <span className="mt-1 block text-right text-[10px] text-[var(--muted-soft)]">{message.length}/500</span>
          </label>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-[var(--muted)]">Target penerima</span>
            <CustomSelect
              value={audience}
              onChange={(val) => setAudience(val as typeof audience)}
              ariaLabel="Target penerima pengumuman"
              options={[
                { value: "all", label: "Semua pengguna", dotColor: "#38bdf8" },
                { value: "free", label: "Pengguna gratis", dotColor: "#94a3b8" },
                { value: "premium", label: "Pengguna VIP / Premium", dotColor: "#fbbf24" },
              ]}
            />
          </div>

          <label>
            <span className="mb-1.5 block text-xs font-bold text-[var(--muted)]">Kedaluwarsa (opsional)</span>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="rk-input w-full rounded-xl px-4 py-3"
            />
          </label>

          <label>
            <span className="mb-1.5 block text-xs font-bold text-[var(--muted)]">Link internal (opsional)</span>
            <input
              maxLength={500}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              pattern="/.*"
              className="rk-input w-full rounded-xl px-4 py-3"
              placeholder="/komunitas?tab=shards atau /rewards"
            />
          </label>

          <label>
            <span className="mb-1.5 block text-xs font-bold text-[var(--muted)]">Hadiah Shards per akun (opsional)</span>
            <input
              type="number"
              min={0}
              max={5000}
              value={rewardShards}
              onChange={(e) => setRewardShards(e.target.value)}
              className="rk-input w-full rounded-xl px-4 py-3"
              placeholder="0 (misal 150 untuk Hadiah Natal)"
            />
          </label>

          <div className="sm:col-span-2 space-y-2">
            <span className="block text-xs font-bold text-[var(--muted)]">Gambar / Kartu Pengumuman (opsional)</span>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                maxLength={1000}
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="rk-input flex-1 rounded-xl px-4 py-3 text-sm"
                placeholder="Tempel URL gambar (https://... atau /images/...) atau klik Upload"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void uploadImageFile(f);
                }}
              />
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-0)] px-4 py-3 text-xs font-bold text-[var(--foreground)] transition hover:border-[var(--accent)] disabled:opacity-50"
              >
                {uploadingImage ? <FiLoader className="animate-spin" size={14} /> : <FiUpload size={14} />}
                {uploadingImage ? "Mengunggah…" : "Upload Gambar"}
              </button>
            </div>
            {imageUrl.trim() && (
              <div className="relative inline-block overflow-hidden rounded-xl border border-[var(--line-soft)] bg-black/70 p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl.trim()}
                  alt="Preview gambar pengumuman"
                  className="max-h-48 w-auto rounded-lg object-contain"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl("")}
                  aria-label="Hapus gambar"
                  className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/80 text-white hover:bg-rose-600"
                >
                  <FiX size={13} />
                </button>
              </div>
            )}
          </div>

          <label className="sm:col-span-2 flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
            <input
              type="checkbox"
              checked={showHomeBanner}
              onChange={(e) => setShowHomeBanner(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
            />
            <span className="min-w-0">
              <span className="block text-[12.5px] font-bold text-[var(--foreground)]">
                Tampilkan juga sebagai Kartu Pengumuman di Beranda
              </span>
              <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                Cocok untuk ucapan spesial (Natal, Tahun Baru, Event). Muncul di bawah banner utama beranda untuk semua pengunjung.
              </span>
            </span>
          </label>

          <label className="sm:col-span-2 flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
            <input
              type="checkbox"
              checked={sendPush}
              onChange={(e) => setSendPush(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
            />
            <span className="min-w-0">
              <span className="block text-[12.5px] font-bold text-[var(--foreground)]">
                Sekalian kirim Web Push ke perangkat pengguna
              </span>
              <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                Mengirim notifikasi push langsung ke browser/HP subscriber sesuai target di atas (bisa memakan waktu 10–20 detik).
              </span>
            </span>
          </label>
        </div>

        <button
          disabled={sending}
          className="rk-btn-primary mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90 disabled:opacity-50 sm:w-auto"
        >
          <FiSend size={14} />
          {sending ? (sendPush ? "Mengirim & broadcast push…" : "Mengirim…") : "Kirim pengumuman"}
        </button>
      </form>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-[var(--foreground)]">Riwayat pengumuman</h2>
          <button
            type="button"
            onClick={() => void load()}
            className="text-xs font-bold text-[var(--accent-2)] hover:underline"
          >
            Muat ulang
          </button>
        </div>

        {loading && (
          <div className="grid place-items-center py-12 text-[var(--muted-soft)]">
            <FiLoader className="animate-spin" />
          </div>
        )}
        {!loading && !items.length && (
          <div className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface-1)] py-12 text-center text-sm text-[var(--muted-soft)]">
            Belum ada pengumuman.
          </div>
        )}
        {!loading &&
          items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-4">
              <div className="flex items-start gap-3">
                <span
                  className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                    item.is_active ? "bg-[var(--accent-2)]" : "bg-white/20"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-[var(--foreground)]">{item.title}</h3>
                    <span className="rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] px-2 py-0.5 text-[9.5px] font-bold uppercase text-[var(--muted)]">
                      {item.audience}
                    </span>
                    {item.show_home_banner && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[9.5px] font-bold uppercase text-emerald-300">
                        <FiHome size={10} /> Beranda
                      </span>
                    )}
                    {Number(item.reward_shards || 0) > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[9.5px] font-bold text-amber-300">
                        <FiGift size={10} /> +{item.reward_shards} Shards · {item.claim_count ?? 0} klaim
                      </span>
                    )}
                    {item.expires_at && new Date(item.expires_at) <= new Date() && (
                      <span className="text-[9.5px] font-bold uppercase text-amber-400">kedaluwarsa</span>
                    )}
                  </div>
                  {item.image_url && (
                    <div className="mt-2.5 inline-block overflow-hidden rounded-lg border border-[var(--line-soft)] bg-black/70">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="max-h-36 w-auto object-contain"
                      />
                    </div>
                  )}
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--muted)]">
                    {item.message}
                  </p>
                  {item.link && <p className="mt-2 truncate text-xs text-[var(--accent-2)]">{item.link}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted-soft)]">
                    <span>{new Date(item.published_at).toLocaleString("id-ID")}</span>
                    <span className="flex items-center gap-1">
                      <FiEye size={12} /> {item.read_count} membaca
                    </span>
                    {item.is_active ? (
                      <span className="flex items-center gap-1 text-[var(--accent-2)]">
                        <FiCheckCircle size={12} /> aktif
                      </span>
                    ) : (
                      <span>nonaktif</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--line-soft)] pt-3">
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void toggle(item)}
                  className="flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] px-3 py-2 text-xs font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                >
                  {item.is_active ? <FiPauseCircle /> : <FiPlayCircle />}
                  {item.is_active ? "Nonaktifkan" : "Aktifkan"}
                </button>

                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void toggleHome(item)}
                  className="flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] px-3 py-2 text-xs font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                >
                  <FiHome />
                  {item.show_home_banner ? "Tarik dari Beranda" : "Tampilkan di Beranda"}
                </button>

                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--line-soft)] px-3 py-2 text-xs font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]">
                  <FiImage />
                  {item.image_url ? "Ganti Gambar" : "Tambah Gambar"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    disabled={uploadingImage}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void uploadImageFile(f, item.id);
                    }}
                  />
                </label>

                {confirmDeleteId === item.id ? (
                  <div className="ml-auto flex items-center gap-1.5">
                    <span className="text-[11px] text-rose-300">Hapus pengumuman ini?</span>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-lg border border-[var(--line-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--muted)]"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void remove(item)}
                      className="rounded-lg bg-rose-500 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-400 disabled:opacity-50"
                    >
                      Ya, Hapus
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => setConfirmDeleteId(item.id)}
                    className="ml-auto grid h-9 w-9 place-items-center rounded-lg border border-rose-500/20 text-rose-400/70 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                    aria-label="Hapus pengumuman"
                  >
                    <FiTrash2 />
                  </button>
                )}
              </div>
            </article>
          ))}
      </section>
    </div>
  );
}
