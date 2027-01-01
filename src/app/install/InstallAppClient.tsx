"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiDownload,
  FiExternalLink,
  FiRefreshCw,
  FiShare,
  FiSmartphone,
} from "react-icons/fi";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function InstallAppClient() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);
    setIsIos(/iphone|ipad|ipod/i.test(window.navigator.userAgent));

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setStatusMessage("Aplikasi Ryukomik v1 berhasil dipasang di perangkatmu.");
      try {
        localStorage.setItem("pwaInstalledV1", "yes");
      } catch {
        // ignore storage restrictions
      }
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    setStatusMessage(null);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
        setDeferredPrompt(null);
        setStatusMessage("Pemasangan dimulai. Ikon Ryukomik v1 akan muncul di layar utama HP kamu.");
      } else {
        setStatusMessage("Pemasangan dibatalkan. Kamu bisa tekan tombol Install lagi kapan saja.");
      }
    } catch {
      setStatusMessage("Browser belum siap menampilkan dialog install. Ikuti panduan cepat di bawah.");
    } finally {
      setInstalling(false);
    }
  }

  return (
    <main className="rk-page px-4 pb-24 pt-20 sm:pt-24">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
          >
            <FiArrowLeft size={14} /> Beranda
          </Link>
          <span className="rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--muted)]">
            v1.ryukomik.com
          </span>
        </div>

        {/* Hero Card */}
        <section className="rk-card rounded-xl p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-black">
              <Image
                src="/icon-v4-any-192.png"
                alt="Logo Ryukomik"
                width={64}
                height={64}
                priority
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-[var(--foreground)] sm:text-xl">
                  Aplikasi Web Ryukomik v1
                </h1>
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-bold text-emerald-300">
                  Versi Baru
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)] sm:text-[13px]">
                Langsung terbuka ke domain baru <strong className="text-[var(--foreground)]">v1.ryukomik.com</strong>, lebih ringan, layar penuh, dan logo aplikasi sudah diperbaiki agar pas di semua HP.
              </p>
            </div>
          </div>

          <div className="mt-5 border-t border-[var(--line-soft)] pt-5">
            {isStandalone || installed ? (
              <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-emerald-200">
                <FiCheckCircle className="mt-0.5 shrink-0" size={18} />
                <div className="text-xs leading-relaxed sm:text-[13px]">
                  <p className="font-bold text-emerald-100">
                    Ryukomik v1 sudah terpasang di perangkat ini
                  </p>
                  <p className="mt-0.5 text-emerald-200/80">
                    {statusMessage ||
                      "Kamu sudah menggunakan aplikasi web versi terbaru yang terhubung langsung ke v1.ryukomik.com."}
                  </p>
                </div>
              </div>
            ) : deferredPrompt ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => void handleInstall()}
                  disabled={installing}
                  className="rk-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-extrabold disabled:opacity-60"
                >
                  <FiDownload size={16} />
                  {installing ? "Menyiapkan pemasangan..." : "Install / Update ke Ryukomik v1 Sekarang"}
                </button>
                <p className="text-center text-[11.5px] text-[var(--muted-soft)]">
                  Satu klik langsung terpasang tanpa download file besar.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
                  <p className="flex items-center gap-2 text-xs font-bold text-[var(--foreground)] sm:text-[13px]">
                    {isIos ? <FiShare size={14} /> : <FiSmartphone size={14} />}
                    {isIos
                      ? "Cara Install di iPhone / iPad (Safari)"
                      : "Cara Install di Browser HP (Chrome / Edge / Brave)"}
                  </p>
                  {isIos ? (
                    <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[var(--muted)]">
                      <li>Buka halaman ini di <strong className="text-[var(--foreground)]">Safari</strong>.</li>
                      <li>Tekan tombol <strong className="text-[var(--foreground)]">Share</strong> (ikon kotak dengan panah ke atas) di bawah layar.</li>
                      <li>Pilih <strong className="text-[var(--foreground)]">Add to Home Screen</strong> lalu tekan <strong className="text-[var(--foreground)]">Add</strong>.</li>
                    </ol>
                  ) : (
                    <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[var(--muted)]">
                      <li>Tekan ikon menu <strong className="text-[var(--foreground)]">titik tiga (⋮)</strong> di pojok kanan atas browser Chrome.</li>
                      <li>Pilih <strong className="text-[var(--foreground)]">Tambahkan ke layar utama</strong> atau <strong className="text-[var(--foreground)]">Install aplikasi</strong>.</li>
                      <li>Konfirmasi <strong className="text-[var(--foreground)]">Install</strong> — ikon baru Ryukomik v1 akan langsung muncul.</li>
                    </ol>
                  )}
                </div>
                <p className="text-[11.5px] text-[var(--muted-soft)]">
                  Jika tombol install otomatis belum muncul, biasanya aplikasi v1 sudah terpasang atau halaman dibuka di browser dalam aplikasi (seperti WA/IG). Buka lewat <strong className="text-[var(--foreground)]">Chrome / Safari</strong> untuk install 1 klik.
                </p>
              </div>
            )}

            {statusMessage && !isStandalone && !installed && (
              <p className="mt-3 text-xs text-[var(--muted)]">{statusMessage}</p>
            )}
          </div>
        </section>

        {/* Migration Guide for Old Web App Users */}
        <section className="rk-card rounded-xl p-5 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--muted-soft)]">
            <FiRefreshCw size={13} />
            Panduan Pengguna Aplikasi Web Lama
          </div>
          <h2 className="mt-1.5 text-[15px] font-extrabold text-[var(--foreground)]">
            Pindah dari Web App lama (ryukomik.com) ke versi baru (v1)
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)] sm:text-[13px]">
            Karena domain utama sudah berpindah ke <span className="font-mono text-[var(--foreground)]">v1.ryukomik.com</span>, aplikasi web lama yang terpasang dari <span className="font-mono">ryukomik.com</span> akan membuka halaman portal terlebih dahulu. Supaya langsung masuk ke halaman baca:
          </p>

          <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-[var(--muted)] sm:text-[13px]">
            <li className="flex gap-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[var(--surface-2)] font-mono text-[11px] font-bold text-[var(--foreground)]">
                1
              </span>
              <span>
                <strong className="text-[var(--foreground)]">Hapus ikon aplikasi lama</strong> di layar utama HP (tahan lama ikon Ryukomik lama → Uninstall / Hapus).
              </span>
            </li>
            <li className="flex gap-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[var(--surface-2)] font-mono text-[11px] font-bold text-[var(--foreground)]">
                2
              </span>
              <span>
                <strong className="text-[var(--foreground)]">Install versi v1 dari halaman ini</strong> (tekan tombol di atas atau lewat menu browser ⋮ → Install aplikasi).
              </span>
            </li>
            <li className="flex gap-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[var(--surface-2)] font-mono text-[11px] font-bold text-[var(--foreground)]">
                3
              </span>
              <span>
                <strong className="text-[var(--foreground)]">Login ulang dengan akun Google kamu</strong> — semua bookmark cloud, riwayat baca, Shards, achievement, dan status Premium tetap aman 100%.
              </span>
            </li>
          </ol>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--line-soft)] pt-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-2 text-xs font-bold text-[var(--foreground)] transition hover:border-[var(--line-strong)]"
            >
              Langsung Baca Komik <FiArrowRight size={13} />
            </Link>
            <Link
              href="/apk"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-2 text-xs font-bold text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            >
              Halaman APK Android <FiExternalLink size={12} />
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
