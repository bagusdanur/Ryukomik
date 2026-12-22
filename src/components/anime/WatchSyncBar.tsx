"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { Cloud, CloudOff, Download, RefreshCw, Upload, Check } from "lucide-react";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import {
  exportWatchBackup,
  importWatchBackup,
  pullAndMergeWatchSync,
} from "@/utils/watchSync";

/**
 * Bar status sinkronisasi akun + Ekspor/Impor JSON backup untuk
 * /bookmark-tonton dan /riwayat-tonton.
 */
export default function WatchSyncBar() {
  const { user, loading } = useSupabaseUser();
  const fileRef = useRef<HTMLInputElement>(null);

  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showNotice(tone: "ok" | "err", text: string) {
    setNotice({ tone, text });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setNotice(null), 4000);
  }

  async function handleManualSync() {
    if (syncing) return;
    setSyncing(true);
    try {
      const result = await pullAndMergeWatchSync();
      if (result.ok) {
        showNotice(
          "ok",
          `Tersinkron (${result.bookmarkCount} watchlist, ${result.historyCount} riwayat).`,
        );
      } else {
        showNotice("err", "Gagal menyinkronkan ke server. Coba lagi sebentar.");
      }
    } finally {
      setSyncing(false);
    }
  }

  function handleExport() {
    const res = exportWatchBackup();
    showNotice(
      "ok",
      `Backup diunduh (${res.bookmarkCount} watchlist, ${res.historyCount} riwayat).`,
    );
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const res = await importWatchBackup(file);
      showNotice(
        "ok",
        `Berhasil impor ${res.importedBookmarks} watchlist & ${res.importedHistory} riwayat.`,
      );
    } catch (err) {
      showNotice(
        "err",
        err instanceof Error ? err.message : "Gagal mengimpor file backup.",
      );
    }
  }

  return (
    <div className="mb-4 rounded-xl border border-white/10 bg-white/[0.025] px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Status akun */}
        <div className="flex min-w-0 items-center gap-2 text-xs">
          {loading ? (
            <span className="text-white/45">Memeriksa sesi...</span>
          ) : user ? (
            <>
              <span className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Cloud size={14} className="shrink-0" />
                <span>Sync akun aktif</span>
              </span>
              <span className="hidden text-white/35 sm:inline">·</span>
              <span className="hidden truncate text-[11px] text-white/50 sm:inline">
                Otomatis terbawa antar perangkat
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5 font-bold text-white/65">
                <CloudOff size={14} className="shrink-0 text-white/45" />
                <span>Mode lokal</span>
              </span>
              <span className="text-white/30">·</span>
              <Link
                href="/login"
                className="text-[11px] font-black text-[var(--accent-2)] hover:underline"
              >
                Masuk untuk sync antar device
              </Link>
            </>
          )}
        </div>

        {/* Tombol aksi */}
        <div className="flex flex-wrap items-center gap-1.5">
          {user && (
            <button
              type="button"
              onClick={() => void handleManualSync()}
              disabled={syncing}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-1.5 text-[10.5px] font-black uppercase tracking-wider text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
            >
              <RefreshCw size={11} className={syncing ? "animate-spin" : ""} />
              <span>{syncing ? "Menyinkron..." : "Sinkronkan"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-[10.5px] font-bold text-white/80 transition hover:bg-white/[0.09] hover:text-white"
            title="Unduh backup JSON Watchlist & Riwayat Tonton"
          >
            <Download size={11} />
            <span>Ekspor</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-[10.5px] font-bold text-white/80 transition hover:bg-white/[0.09] hover:text-white"
            title="Pulihkan backup JSON Watchlist & Riwayat Tonton"
          >
            <Upload size={11} />
            <span>Impor</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImport(e)}
            className="hidden"
          />
        </div>
      </div>

      {notice && (
        <p
          className={`mt-2 flex items-center gap-1.5 border-t border-white/[0.06] pt-2 text-[11px] font-semibold ${
            notice.tone === "ok" ? "text-emerald-300" : "text-rose-300"
          }`}
        >
          {notice.tone === "ok" && <Check size={12} className="shrink-0" />}
          <span>{notice.text}</span>
        </p>
      )}
    </div>
  );
}
