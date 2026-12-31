"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FiBell,
  FiCheckCircle,
  FiEye,
  FiGift,
  FiHome,
  FiImage,
  FiLoader,
  FiPauseCircle,
  FiPlayCircle,
  FiRefreshCw,
  FiSend,
  FiTrash2,
  FiUpload,
  FiX,
} from "react-icons/fi";
import CustomSelect from "@/components/ui/CustomSelect";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashCardHeader,
  DashEmpty,
  DashField,
  DashIconBtn,
  DashInput,
  DashNotice,
  DashPageHeader,
  DashTextarea,
} from "./ui";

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

  const adminFetch = useCallback(
    async (init?: RequestInit) => {
      const token = await getAdminToken();
      if (!token) throw new Error("Sesi admin tidak tersedia.");
      return fetch("/api/admin/announcements", {
        ...init,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...init?.headers,
        },
      });
    },
    [getAdminToken],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await adminFetch();
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Gagal memuat pengumuman.");
      setItems(json.items || []);
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "Gagal memuat pengumuman.",
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  }, [adminFetch]);

  useEffect(() => {
    void load();
  }, [load]);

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
      if (!res.ok || !json.url)
        throw new Error(json.error || "Gagal mengunggah gambar.");
      if (targetId) {
        const patchRes = await adminFetch({
          method: "PATCH",
          body: JSON.stringify({ id: targetId, imageUrl: json.url }),
        });
        const patchJson = await patchRes.json();
        if (!patchRes.ok)
          throw new Error(
            patchJson.error || "Gagal memperbarui gambar pengumuman.",
          );
        setItems((current) =>
          current.map((entry) =>
            entry.id === targetId ? { ...entry, image_url: json.url } : entry,
          ),
        );
        setNotice({ text: "Gambar pengumuman berhasil diperbarui." });
      } else {
        setImageUrl(json.url);
      }
    } catch (error) {
      setNotice({
        text:
          error instanceof Error ? error.message : "Gagal mengunggah gambar.",
        isError: true,
      });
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
          rewardShards: rewardShards
            ? Math.max(0, Math.min(5000, Math.floor(Number(rewardShards) || 0)))
            : 0,
          audience,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
          sendPush,
        }),
      });
      const json = (await response.json()) as {
        error?: string;
        push?: {
          total: number;
          sent: number;
          gone: number;
          failed: number;
          skipped?: boolean;
        } | null;
      };
      if (!response.ok)
        throw new Error(json.error || "Gagal mengirim pengumuman.");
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
      setNotice({
        text: `Pengumuman sudah tampil di Tab Info notifikasi pengguna${pushSummary}`,
      });
      await load();
    } catch (error) {
      setNotice({
        text:
          error instanceof Error
            ? error.message
            : "Gagal mengirim pengumuman.",
        isError: true,
      });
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
      if (!response.ok)
        throw new Error(json.error || "Gagal mengubah tampilan beranda.");
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, show_home_banner: next } : entry,
        ),
      );
    } catch (error) {
      setNotice({
        text:
          error instanceof Error
            ? error.message
            : "Gagal mengubah tampilan beranda.",
        isError: true,
      });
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
      if (!response.ok)
        throw new Error(json.error || "Gagal mengubah pengumuman.");
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id
            ? { ...entry, is_active: !item.is_active }
            : entry,
        ),
      );
    } catch (error) {
      setNotice({
        text:
          error instanceof Error
            ? error.message
            : "Gagal mengubah pengumuman.",
        isError: true,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item: Announcement) {
    setBusyId(item.id);
    setNotice(null);
    try {
      const response = await adminFetch({
        method: "DELETE",
        body: JSON.stringify({ id: item.id }),
      });
      const json = await response.json();
      if (!response.ok)
        throw new Error(json.error || "Gagal menghapus pengumuman.");
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setConfirmDeleteId(null);
    } catch (error) {
      setNotice({
        text:
          error instanceof Error
            ? error.message
            : "Gagal menghapus pengumuman.",
        isError: true,
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Konten & Tim"
        title="Pengumuman Pengguna"
        description="Kirim pengumuman ke Tab Info notifikasi, kartu beranda, hadiah Shards, dan Web Push."
        actions={
          <DashIconBtn
            onClick={() => void load()}
            disabled={loading}
            aria-label="Muat ulang pengumuman"
          >
            <FiRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </DashIconBtn>
        }
      />

      {notice && (
        <DashNotice tone={notice.isError ? "bad" : "ok"}>
          {notice.text}
        </DashNotice>
      )}

      <DashCard>
        <DashCardHeader
          icon={<FiBell size={15} />}
          title="Buat Pengumuman Baru"
          description="Tampil otomatis di lonceng notifikasi sesuai target"
        />
        <form onSubmit={submit} className="space-y-4 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <DashField label="Judul">
                <DashInput
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Ryukomik Kembali Online & Kompensasi VIP"
                />
              </DashField>
            </div>

            <div className="sm:col-span-2">
              <DashField
                label="Isi Pengumuman"
                right={
                  <span className="text-[11px] tabular-nums text-[var(--muted-soft)]">
                    {message.length}/500
                  </span>
                }
              >
                <DashTextarea
                  required
                  maxLength={500}
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tulis informasi lengkap yang akan dibaca pengguna..."
                />
              </DashField>
            </div>

            <DashField label="Target Penerima">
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
            </DashField>

            <DashField label="Kedaluwarsa" hint="opsional">
              <DashInput
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </DashField>

            <DashField label="Link Internal" hint="opsional">
              <DashInput
                maxLength={500}
                value={link}
                onChange={(e) => setLink(e.target.value)}
                pattern="/.*"
                placeholder="/komunitas?tab=shards"
              />
            </DashField>

            <DashField label="Hadiah Shards per Akun" hint="opsional">
              <DashInput
                type="number"
                min={0}
                max={5000}
                value={rewardShards}
                onChange={(e) => setRewardShards(e.target.value)}
                placeholder="0 (mis. 150)"
              />
            </DashField>

            <div className="space-y-2 sm:col-span-2">
              <DashField label="Gambar / Kartu Pengumuman" hint="opsional">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <DashInput
                    maxLength={1000}
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Tempel URL gambar (https://... atau /images/...) atau klik Upload"
                    className="flex-1"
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
                  <DashBtn
                    variant="ghost"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploadingImage ? (
                      <FiLoader className="animate-spin" size={14} />
                    ) : (
                      <FiUpload size={14} />
                    )}
                    {uploadingImage ? "Mengunggah..." : "Upload Gambar"}
                  </DashBtn>
                </div>
              </DashField>
              {imageUrl.trim() && (
                <div className="relative inline-block overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl.trim()}
                    alt="Preview gambar pengumuman"
                    className="max-h-44 w-auto rounded-lg object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    aria-label="Hapus gambar"
                    className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg bg-black/80 text-white hover:bg-rose-600"
                  >
                    <FiX size={13} />
                  </button>
                </div>
              )}
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5 sm:col-span-2">
              <input
                type="checkbox"
                checked={showHomeBanner}
                onChange={(e) => setShowHomeBanner(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
              />
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-[var(--foreground)]">
                  Tampilkan juga sebagai Kartu Pengumuman di Beranda
                </span>
                <span className="mt-0.5 block text-[11.5px] text-[var(--muted-soft)]">
                  Muncul di bawah banner utama beranda untuk semua pengunjung.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5 sm:col-span-2">
              <input
                type="checkbox"
                checked={sendPush}
                onChange={(e) => setSendPush(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
              />
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-[var(--foreground)]">
                  Sekalian kirim Web Push ke perangkat pengguna
                </span>
                <span className="mt-0.5 block text-[11.5px] text-[var(--muted-soft)]">
                  Broadcast langsung ke subscriber sesuai target di atas.
                </span>
              </span>
            </label>
          </div>

          <DashBtn
            type="submit"
            variant="primary"
            disabled={sending}
            className="w-full sm:w-auto"
          >
            <FiSend size={14} />
            {sending
              ? sendPush
                ? "Mengirim & broadcast push..."
                : "Mengirim..."
              : "Kirim Pengumuman"}
          </DashBtn>
        </form>
      </DashCard>

      <section className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
          Riwayat Pengumuman ({items.length})
        </p>

        {loading && (
          <div className="grid place-items-center py-12 text-[var(--muted-soft)]">
            <FiLoader className="animate-spin" size={20} />
          </div>
        )}
        {!loading && !items.length && (
          <DashEmpty icon={<FiBell size={20} />} title="Belum ada pengumuman" />
        )}
        {!loading &&
          items.map((item) => (
            <DashCard key={item.id} className="p-4">
              <div className="flex items-start gap-3">
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    item.is_active ? "bg-emerald-400" : "bg-[var(--muted-soft)]"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-[14px] font-bold text-[var(--foreground)]">
                      {item.title}
                    </h3>
                    <DashBadge tone="neutral">{item.audience}</DashBadge>
                    {item.show_home_banner && (
                      <DashBadge tone="ok">
                        <FiHome size={10} /> Beranda
                      </DashBadge>
                    )}
                    {Number(item.reward_shards || 0) > 0 && (
                      <DashBadge tone="warn">
                        <FiGift size={10} /> +{item.reward_shards} Shards ·{" "}
                        {item.claim_count ?? 0} klaim
                      </DashBadge>
                    )}
                    {item.expires_at &&
                      new Date(item.expires_at) <= new Date() && (
                        <DashBadge tone="bad">Kedaluwarsa</DashBadge>
                      )}
                  </div>

                  {item.image_url && (
                    <div className="mt-2.5 inline-block overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="max-h-36 w-auto object-contain"
                      />
                    </div>
                  )}

                  <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--muted)]">
                    {item.message}
                  </p>
                  {item.link && (
                    <p className="mt-1.5 truncate font-mono text-[11.5px] text-[var(--muted-soft)]">
                      {item.link}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--muted-soft)]">
                    <span>
                      {new Date(item.published_at).toLocaleString("id-ID")}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <FiEye size={12} /> {item.read_count} baca
                    </span>
                    {item.is_active ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <FiCheckCircle size={12} /> aktif
                      </span>
                    ) : (
                      <span>nonaktif</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--line-soft)] pt-3">
                <DashBtn
                  size="sm"
                  variant="ghost"
                  disabled={busyId === item.id}
                  onClick={() => void toggle(item)}
                >
                  {item.is_active ? <FiPauseCircle size={13} /> : <FiPlayCircle size={13} />}
                  {item.is_active ? "Nonaktifkan" : "Aktifkan"}
                </DashBtn>

                <DashBtn
                  size="sm"
                  variant="subtle"
                  disabled={busyId === item.id}
                  onClick={() => void toggleHome(item)}
                >
                  <FiHome size={13} />
                  {item.show_home_banner ? "Tarik Beranda" : "Tampil Beranda"}
                </DashBtn>

                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--line-soft)] bg-transparent px-3 text-[12px] font-semibold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]">
                  <FiImage size={13} />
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
                    <DashBtn
                      size="sm"
                      variant="ghost"
                      disabled={busyId === item.id}
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      Batal
                    </DashBtn>
                    <DashBtn
                      size="sm"
                      variant="danger"
                      disabled={busyId === item.id}
                      onClick={() => void remove(item)}
                    >
                      Ya, Hapus
                    </DashBtn>
                  </div>
                ) : (
                  <DashBtn
                    size="sm"
                    variant="danger"
                    className="ml-auto"
                    disabled={busyId === item.id}
                    onClick={() => setConfirmDeleteId(item.id)}
                    aria-label="Hapus pengumuman"
                  >
                    <FiTrash2 size={13} />
                  </DashBtn>
                )}
              </div>
            </DashCard>
          ))}
      </section>
    </div>
  );
}
