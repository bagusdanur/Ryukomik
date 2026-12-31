"use client";

import {
  FiActivity,
  FiAlertCircle,
  FiCheck,
  FiClock,
  FiCopy,
  FiDatabase,
  FiExternalLink,
  FiImage,
  FiRefreshCw,
  FiShield,
  FiZap,
} from "react-icons/fi";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashCardHeader,
  DashField,
  DashInput,
  DashNotice,
  DashPageHeader,
  DashStat,
} from "./ui";

type SourceHealthItem = {
  id: string;
  label: string;
  ok?: boolean;
  imageProxy?: "always" | "fallback" | string;
  status?: string | number;
  latencyMs?: number | null;
  itemCount?: number | null;
  empty?: boolean;
  error?: string | null;
  endpoint: string;
  mode?: "internal-cache" | string;
  note?: string;
};

type SourceHealth = {
  degraded?: number;
  checkedAt?: string;
  error?: string;
  sources?: SourceHealthItem[];
};

type SourceHealthTabProps = {
  sourceHealth?: SourceHealth | null;
  sourceHealthLoading: boolean;
  healthNotice?: string;
  imageProxyTestUrl: string;
  setImageProxyTestUrl: (value: string) => void;
  cacheSourcePath: string;
  setCacheSourcePath: (value: string) => void;
  chapterRefreshPath: string;
  setChapterRefreshPath: (value: string) => void;
  chapterRefreshLoading: boolean;
  fetchSourceHealth: () => void;
  copyHealthReport: () => void;
  openImageProxyTest: () => void;
  openCacheSourceTest: () => void;
  refreshChapterCache: () => void;
  openSourceEndpoint: (endpoint: string) => void;
  copyText: (text: string, notice?: string) => void;
};

function timeAgo(dateStr?: string) {
  if (!dateStr) return "Belum diperiksa";
  const date = new Date(dateStr);
  const diff = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diff < 60) return "Baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)}m lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}j lalu`;
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function latencyLabel(value?: number | null) {
  if (typeof value !== "number") return "Cached";
  return `${value.toLocaleString("id-ID")} ms`;
}

function latencyTone(value?: number | null) {
  if (typeof value !== "number") return "text-sky-300";
  if (value < 1000) return "text-emerald-300";
  if (value < 4000) return "text-amber-300";
  return "text-rose-300";
}

export default function SourceHealthTab({
  sourceHealth,
  sourceHealthLoading,
  healthNotice,
  imageProxyTestUrl,
  setImageProxyTestUrl,
  cacheSourcePath,
  setCacheSourcePath,
  chapterRefreshPath,
  setChapterRefreshPath,
  chapterRefreshLoading,
  fetchSourceHealth,
  copyHealthReport,
  openImageProxyTest,
  openCacheSourceTest,
  refreshChapterCache,
  openSourceEndpoint,
}: SourceHealthTabProps) {
  const sources = sourceHealth?.sources ?? [];
  const healthy = sources.filter((source) => source.ok).length;
  const externalSources = sources.filter(
    (source) => source.mode !== "internal-cache",
  );
  const internalSources = sources.filter(
    (source) => source.mode === "internal-cache",
  );
  const isHealthy = Boolean(sourceHealth) && (sourceHealth?.degraded ?? 0) === 0;

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Sistem"
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Source Health</span>
            {sourceHealth && (
              <DashBadge tone={isHealthy ? "ok" : "warn"}>
                {isHealthy ? "Semua Operasional" : "Perlu Perhatian"}
              </DashBadge>
            )}
          </span>
        }
        description="Pantau koneksi source eksternal, respons endpoint, dan alat diagnostik proxy/cache."
        actions={
          <>
            <DashBtn
              size="sm"
              variant="ghost"
              onClick={copyHealthReport}
              disabled={!sourceHealth}
            >
              <FiCopy size={13} /> Salin Laporan
            </DashBtn>
            <DashBtn
              size="sm"
              variant="primary"
              onClick={fetchSourceHealth}
              disabled={sourceHealthLoading}
            >
              <FiRefreshCw
                size={13}
                className={sourceHealthLoading ? "animate-spin" : ""}
              />
              {sourceHealthLoading ? "Memeriksa..." : "Periksa Sekarang"}
            </DashBtn>
          </>
        }
      />

      {sourceHealth?.error && (
        <DashNotice tone="bad" className="flex items-center gap-2.5">
          <FiAlertCircle className="shrink-0" size={16} />
          <span>{sourceHealth.error}</span>
        </DashNotice>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <DashStat
          label="Source Sehat"
          value={sourceHealth ? `${healthy}/${sources.length}` : "-"}
          detail="Endpoint aktif"
          tone="ok"
          icon={<FiCheck size={15} />}
        />
        <DashStat
          label="Gangguan"
          value={sourceHealth ? String(sourceHealth.degraded ?? 0) : "-"}
          detail="Butuh tindak lanjut"
          tone={(sourceHealth?.degraded ?? 0) > 0 ? "bad" : "ok"}
          icon={<FiAlertCircle size={15} />}
        />
        <DashStat
          label="Source Eksternal"
          value={String(externalSources.length)}
          detail="Diuji lewat API backend"
          icon={<FiZap size={15} />}
        />
        <DashStat
          label="Diperiksa"
          value={timeAgo(sourceHealth?.checkedAt)}
          detail="Cache laporan 60 detik"
          icon={<FiClock size={15} />}
        />
      </div>

      <DashCard>
        <DashCardHeader
          icon={<FiActivity size={15} />}
          title="Status Endpoint"
          description="Klik API bila perlu melihat respons mentah"
          right={
            <span className="text-[11px] text-[var(--muted-soft)]">
              {externalSources.length} external · {internalSources.length}{" "}
              internal
            </span>
          }
        />

        <div className="grid gap-3 p-4 md:grid-cols-2">
          {sources.map((source) => (
            <article
              key={source.id}
              className={`rounded-xl border p-3.5 ${
                source.ok
                  ? "border-[var(--line-soft)] bg-[var(--surface-0)]"
                  : "border-rose-500/30 bg-rose-500/[0.05]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                      source.ok
                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                        : "border-rose-500/25 bg-rose-500/10 text-rose-300"
                    }`}
                  >
                    {source.mode === "internal-cache" ? (
                      <FiDatabase size={15} />
                    ) : source.ok ? (
                      <FiCheck size={15} />
                    ) : (
                      <FiAlertCircle size={15} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <h4 className="truncate text-[13.5px] font-bold text-[var(--foreground)]">
                      {source.label}
                    </h4>
                    <p className="text-[10.5px] uppercase tracking-wider text-[var(--muted-soft)]">
                      {source.mode === "internal-cache"
                        ? "Internal · Cache"
                        : `External · ${source.id}`}
                    </p>
                  </div>
                </div>
                <DashBadge tone={source.ok ? "ok" : "bad"}>
                  {source.ok
                    ? source.mode === "internal-cache"
                      ? "Terkelola"
                      : "Online"
                    : "Error"}
                </DashBadge>
              </div>

              <div className="mt-3 grid grid-cols-3 divide-x divide-[var(--line-soft)] rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] text-center">
                <div className="px-2 py-2">
                  <p className="text-[10px] text-[var(--muted-soft)]">Status</p>
                  <p className="mt-0.5 text-[12px] font-bold tabular-nums text-[var(--foreground)]">
                    {String(source.status ?? "-")}
                  </p>
                </div>
                <div className="px-2 py-2">
                  <p className="text-[10px] text-[var(--muted-soft)]">Respons</p>
                  <p
                    className={`mt-0.5 text-[12px] font-bold tabular-nums ${latencyTone(source.latencyMs)}`}
                  >
                    {latencyLabel(source.latencyMs)}
                  </p>
                </div>
                <div className="px-2 py-2">
                  <p className="text-[10px] text-[var(--muted-soft)]">Item</p>
                  <p className="mt-0.5 text-[12px] font-bold tabular-nums text-[var(--foreground)]">
                    {source.itemCount == null ? "-" : String(source.itemCount)}
                  </p>
                </div>
              </div>

              <p
                className={`mt-2.5 text-[11.5px] leading-relaxed ${
                  source.ok ? "text-[var(--muted-soft)]" : "text-rose-200"
                }`}
              >
                {source.error ||
                  source.note ||
                  `Proxy gambar: ${source.imageProxy === "always" ? "selalu aktif" : "saat gagal"}`}
              </p>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--line-soft)] pt-2.5">
                <code className="min-w-0 truncate text-[11px] text-[var(--muted-soft)]">
                  {source.endpoint}
                </code>
                <DashBtn
                  size="sm"
                  variant="subtle"
                  onClick={() => openSourceEndpoint(source.endpoint)}
                >
                  <FiExternalLink size={12} /> API
                </DashBtn>
              </div>
            </article>
          ))}
          {sourceHealthLoading && !sourceHealth && (
            <div className="col-span-full py-10 text-center text-[13px] text-[var(--muted-soft)]">
              Mengecek kesehatan source...
            </div>
          )}
        </div>
      </DashCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <DashCard>
          <DashCardHeader
            icon={<FiImage size={15} />}
            title="Tools Diagnostik"
            description="Uji proxy gambar atau buka endpoint cache"
          />
          <div className="space-y-4 p-4">
            <DashField label="URL Gambar melalui Proxy">
              <div className="flex flex-col gap-2 sm:flex-row">
                <DashInput
                  value={imageProxyTestUrl}
                  onChange={(event) => setImageProxyTestUrl(event.target.value)}
                  placeholder="https://.../cover.webp"
                  className="flex-1"
                />
                <DashBtn
                  variant="ghost"
                  onClick={openImageProxyTest}
                  disabled={!imageProxyTestUrl.trim()}
                >
                  Uji Proxy
                </DashBtn>
              </div>
            </DashField>

            <DashField label="Buka Endpoint Cache">
              <div className="flex flex-col gap-2 sm:flex-row">
                <DashInput
                  value={cacheSourcePath}
                  onChange={(event) => setCacheSourcePath(event.target.value)}
                  className="flex-1 font-mono"
                />
                <DashBtn
                  variant="ghost"
                  onClick={openCacheSourceTest}
                  disabled={!cacheSourcePath.trim()}
                >
                  Buka
                </DashBtn>
              </div>
            </DashField>
          </div>
        </DashCard>

        <DashCard>
          <DashCardHeader
            icon={<FiShield size={15} />}
            title="Pemeliharaan Cache"
            description="Invalidate JSON chapter yang perlu diperbarui"
          />
          <div className="space-y-3 p-4">
            <DashField label="Path Chapter">
              <div className="flex flex-col gap-2 sm:flex-row">
                <DashInput
                  value={chapterRefreshPath}
                  onChange={(event) =>
                    setChapterRefreshPath(event.target.value)
                  }
                  placeholder="/chapter/komiku/slug-chapter-1"
                  className="flex-1 font-mono"
                />
                <DashBtn
                  variant="warn"
                  onClick={refreshChapterCache}
                  disabled={!chapterRefreshPath.trim() || chapterRefreshLoading}
                >
                  {chapterRefreshLoading ? "Memproses..." : "Refresh Cache"}
                </DashBtn>
              </div>
            </DashField>
            <p className="text-[11.5px] leading-relaxed text-[var(--muted-soft)]">
              Project tidak diuji ulang dari panel ini; data Project memakai
              cache endpoint 120 detik agar pemeriksaan tidak menambah beban
              database.
            </p>
          </div>
        </DashCard>
      </div>

      {healthNotice && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-emerald-500/35 bg-[var(--surface-2)] px-4 py-2.5 text-[12.5px] font-semibold text-emerald-300">
          {healthNotice}
        </div>
      )}
    </div>
  );
}
