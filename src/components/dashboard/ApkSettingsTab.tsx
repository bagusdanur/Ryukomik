"use client";

import { FormEvent, useMemo } from "react";
import {
  FiDownload,
  FiExternalLink,
  FiRefreshCw,
  FiSave,
  FiSmartphone,
} from "react-icons/fi";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashCardHeader,
  DashField,
  DashIconBtn,
  DashInput,
  DashNotice,
  DashPageHeader,
  DashTextarea,
} from "./ui";

export type ApkSettingsForm = {
  downloadUrl: string;
  version: string;
  changelog: string;
  enabled: boolean;
  updated_at?: string | null;
};

type ApkSettingsTabProps = {
  loading: boolean;
  saving: boolean;
  notice: string;
  settings: ApkSettingsForm;
  fetchSettings: () => void;
  saveSettings: (nextSettings?: ApkSettingsForm) => void;
  setSettings: (settings: ApkSettingsForm) => void;
};

export default function ApkSettingsTab({
  loading,
  saving,
  notice,
  settings,
  fetchSettings,
  saveSettings,
  setSettings,
}: ApkSettingsTabProps) {
  const previewLog = useMemo(
    () =>
      settings.changelog
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean),
    [settings.changelog],
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveSettings();
  };

  const toggleApkStatus = () => {
    const nextSettings = { ...settings, enabled: !settings.enabled };
    setSettings(nextSettings);
    saveSettings(nextSettings);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <DashPageHeader
        eyebrow="Sistem"
        title="Setting APK"
        description="Atur status ketersediaan APK, URL unduhan, versi, dan catatan rilis."
        actions={
          <DashIconBtn
            onClick={fetchSettings}
            disabled={loading || saving}
            aria-label="Muat ulang setting APK"
          >
            <FiRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </DashIconBtn>
        }
      />

      {notice && <DashNotice tone="info">{notice}</DashNotice>}

      <DashCard className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-[13.5px] font-bold text-[var(--foreground)]">
                {settings.enabled ? "APK Tersedia" : "APK Maintenance"}
              </p>
              <DashBadge tone={settings.enabled ? "ok" : "warn"}>
                {settings.enabled ? "Aktif" : "Maintenance"}
              </DashBadge>
            </div>
            <p className="mt-0.5 text-[12px] text-[var(--muted-soft)]">
              {settings.enabled
                ? "User bisa download dan update APK seperti biasa."
                : "Download ditutup, user diarahkan baca lewat web."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            onClick={toggleApkStatus}
            disabled={loading || saving}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40 ${
              settings.enabled ? "bg-emerald-500" : "bg-[var(--surface-3)]"
            }`}
            title={settings.enabled ? "Matikan APK" : "Nyalakan APK"}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
                settings.enabled ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>
      </DashCard>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <DashCard>
          <DashCardHeader
            icon={<FiSmartphone size={15} />}
            title="Konfigurasi Rilis"
          />
          <div className="space-y-4 p-4">
            <DashField label="Download URL">
              <DashInput
                value={settings.downloadUrl}
                onChange={(event) =>
                  setSettings({ ...settings, downloadUrl: event.target.value })
                }
                placeholder="https://..."
              />
            </DashField>

            <DashField label="Versi APK">
              <DashInput
                value={settings.version}
                onChange={(event) =>
                  setSettings({ ...settings, version: event.target.value })
                }
                placeholder="1.0.2"
              />
            </DashField>

            <DashField label="Log Update" hint="satu baris per item">
              <DashTextarea
                value={settings.changelog}
                onChange={(event) =>
                  setSettings({ ...settings, changelog: event.target.value })
                }
                rows={7}
                placeholder="Satu log per baris"
              />
            </DashField>

            <DashBtn
              type="submit"
              variant="primary"
              disabled={loading || saving}
              className="w-full"
            >
              <FiSave size={15} />
              {saving ? "Menyimpan..." : "Simpan Setting APK"}
            </DashBtn>
          </div>
        </DashCard>

        <DashCard className="self-start">
          <DashCardHeader
            title="Preview Halaman APK"
            description={`v${settings.version || "-"}`}
            right={
              <a
                href={
                  settings.enabled
                    ? settings.downloadUrl || "/apk"
                    : "https://ryukomik.com"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                title={
                  settings.enabled ? "Buka URL download" : "Buka Ryukomik.com"
                }
              >
                {settings.enabled ? (
                  <FiDownload size={14} />
                ) : (
                  <FiExternalLink size={14} />
                )}
              </a>
            }
          />
          <div className="p-4">
            {settings.enabled ? (
              <ul className="space-y-2">
                {previewLog.length > 0 ? (
                  previewLog.map((item) => (
                    <li
                      key={item}
                      className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2 text-[12px] text-[var(--muted)]"
                    >
                      {item}
                    </li>
                  ))
                ) : (
                  <li className="text-[12px] text-[var(--muted-soft)]">
                    Belum ada log update
                  </li>
                )}
              </ul>
            ) : (
              <DashNotice tone="warn">
                <p className="font-bold">APK sedang maintenance</p>
                <p className="mt-1 opacity-85">
                  APK Ryukomik sementara tidak tersedia. User tetap diarahkan
                  baca lewat Ryukomik.com.
                </p>
              </DashNotice>
            )}
          </div>
        </DashCard>
      </div>
    </form>
  );
}
