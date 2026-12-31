"use client";

import { useState } from "react";
import {
  FiAlertTriangle,
  FiChevronDown,
  FiChevronUp,
  FiPlus,
  FiRefreshCw,
  FiRotateCcw,
  FiSave,
  FiTrash2,
  FiZap,
} from "react-icons/fi";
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
} from "./ui";

export type AdProviderForm = {
  id: string;
  name: string;
  enabled: boolean;
  scriptUrl: string;
  zoneId: string;
  imageUrl?: string;
  targetUrl?: string;
};

export type AdsConfigForm = {
  masterEnabled: boolean;
  validationMode: "bebas" | "terkunci";
  allowedHosts: string[];
  providers: AdProviderForm[];
  updatedAt?: string | null;
  updatedBy?: string | null;
  hasPrevious?: boolean;
};

type QuickAdsTabProps = {
  loading: boolean;
  saving: boolean;
  rolling: boolean;
  notice: string;
  settings: AdsConfigForm;
  fetchSettings: () => void;
  saveSettings: (nextSettings?: AdsConfigForm) => void;
  rollbackSettings: () => void;
  setSettings: (settings: AdsConfigForm) => void;
};

const MAX_PROVIDERS = 10;

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export default function QuickAdsTab({
  loading,
  saving,
  rolling,
  notice,
  settings,
  fetchSettings,
  saveSettings,
  rollbackSettings,
  setSettings,
}: QuickAdsTabProps) {
  const busy = loading || saving || rolling;
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const update = (patch: Partial<AdsConfigForm>) =>
    setSettings({ ...settings, ...patch });

  const updateProvider = (index: number, patch: Partial<AdProviderForm>) => {
    const providers = settings.providers.map((p, i) =>
      i === index ? { ...p, ...patch } : p,
    );
    update({ providers });
  };

  const addProvider = () => {
    if (settings.providers.length >= MAX_PROVIDERS) return;
    const n = settings.providers.length + 1;
    update({
      providers: [
        ...settings.providers,
        {
          id: slugify(`ad-${n}-${Date.now()}`) || `ad-${n}`,
          name: `Iklan ${n}`,
          enabled: true,
          scriptUrl: "",
          zoneId: "",
          imageUrl: "",
          targetUrl: "",
        },
      ],
    });
  };

  const removeProvider = (index: number) => {
    update({ providers: settings.providers.filter((_, i) => i !== index) });
  };

  const applyPreset = (type: "monetag" | "rajaapk") => {
    if (type === "monetag") {
      update({
        providers: [
          ...settings.providers,
          {
            id:
              slugify("monetag") +
              (settings.providers.length
                ? `-${settings.providers.length + 1}`
                : ""),
            name: "Monetag",
            enabled: true,
            scriptUrl: "https://al5sm.com/tag.min.js",
            zoneId: "",
            imageUrl: "",
            targetUrl: "",
          },
        ],
      });
    } else {
      update({
        providers: [
          ...settings.providers,
          {
            id:
              slugify("rajaapk") +
              (settings.providers.length
                ? `-${settings.providers.length + 1}`
                : ""),
            name: "RajaAPK",
            enabled: true,
            scriptUrl: "https://gaslah.my.id/",
            zoneId: "",
            imageUrl: "",
            targetUrl: "",
          },
        ],
      });
    }
  };

  const totalActive = settings.masterEnabled
    ? settings.providers.filter((p) => p.enabled && p.scriptUrl).length
    : 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        saveSettings();
      }}
      className="space-y-4"
    >
      <DashPageHeader
        eyebrow="Sistem"
        title="Quick Ads"
        description={`Kelola iklan global · ${totalActive} provider aktif`}
        actions={
          <DashIconBtn
            onClick={fetchSettings}
            disabled={busy}
            aria-label="Muat ulang konfigurasi iklan"
          >
            <FiRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </DashIconBtn>
        }
      />

      {notice && <DashNotice tone="info">{notice}</DashNotice>}

      {/* Master switch & domain validation */}
      <DashCard className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-[13.5px] font-bold text-[var(--foreground)]">
                {settings.masterEnabled ? "Semua iklan AKTIF" : "Semua iklan MATI"}
              </p>
              <DashBadge tone={settings.masterEnabled ? "ok" : "neutral"}>
                {settings.masterEnabled ? "ON" : "OFF"}
              </DashBadge>
            </div>
            <p className="mt-0.5 text-[11.5px] text-[var(--muted-soft)]">
              {settings.masterEnabled
                ? "Iklan tampil untuk user gratis di semua halaman."
                : "Tidak ada iklan yang dimuat, di halaman mana pun."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.masterEnabled}
            onClick={() => update({ masterEnabled: !settings.masterEnabled })}
            disabled={busy}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40 ${
              settings.masterEnabled ? "bg-emerald-500" : "bg-[var(--surface-3)]"
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
                settings.masterEnabled ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>

        <div className="space-y-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
          <p className="text-[12px] font-semibold text-[var(--muted)]">
            Mode Domain
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(["bebas", "terkunci"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => update({ validationMode: mode })}
                disabled={busy}
                className={`min-h-[38px] rounded-lg border text-[12px] font-semibold transition-colors disabled:opacity-40 ${
                  settings.validationMode === mode
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {mode === "bebas" ? "Bebas (semua HTTPS)" : "Terkunci (allowlist)"}
              </button>
            ))}
          </div>
          {settings.validationMode === "terkunci" && (
            <DashInput
              value={settings.allowedHosts.join(", ")}
              onChange={(e) =>
                update({
                  allowedHosts: e.target.value
                    .split(",")
                    .map((h) => h.trim().toLowerCase())
                    .filter(Boolean),
                })
              }
              placeholder="al5sm.com, gaslah.my.id"
            />
          )}
          <p className="text-[11px] leading-relaxed text-[var(--muted-soft)]">
            HTTPS wajib, HTML mentah dilarang, host berbahaya (localhost/IP
            privat) diblokir otomatis.
          </p>
        </div>
      </DashCard>

      {/* Providers list */}
      <div className="space-y-3">
        {settings.providers.length === 0 && (
          <DashEmpty
            icon={<FiAlertTriangle size={20} />}
            title="Belum ada provider iklan"
            description="Tambahkan provider atau gunakan preset di bawah ini."
          />
        )}

        {settings.providers.map((provider, index) => {
          const isOpen = open[provider.id] ?? true;
          return (
            <DashCard key={provider.id + index} className="overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <button
                  type="button"
                  onClick={() =>
                    setOpen((s) => ({ ...s, [provider.id]: !isOpen }))
                  }
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  {isOpen ? (
                    <FiChevronUp
                      size={15}
                      className="shrink-0 text-[var(--muted-soft)]"
                    />
                  ) : (
                    <FiChevronDown
                      size={15}
                      className="shrink-0 text-[var(--muted-soft)]"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-bold text-[var(--foreground)]">
                      {provider.name || provider.id}
                    </p>
                    <p className="truncate font-mono text-[11px] text-[var(--muted-soft)]">
                      {provider.scriptUrl || "URL belum diisi"}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={provider.enabled}
                    onClick={() =>
                      updateProvider(index, { enabled: !provider.enabled })
                    }
                    disabled={busy}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40 ${
                      provider.enabled ? "bg-emerald-500" : "bg-[var(--surface-3)]"
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                        provider.enabled ? "left-6" : "left-1"
                      }`}
                    />
                  </button>
                  <DashBtn
                    size="sm"
                    variant="danger"
                    onClick={() => removeProvider(index)}
                    disabled={busy}
                    title="Hapus iklan"
                  >
                    <FiTrash2 size={13} />
                  </DashBtn>
                </div>
              </div>

              {isOpen && (
                <div className="grid gap-3 border-t border-[var(--line-soft)] p-4 sm:grid-cols-2">
                  <DashField label="Nama">
                    <DashInput
                      value={provider.name}
                      onChange={(e) =>
                        updateProvider(index, { name: e.target.value })
                      }
                      placeholder="Monetag"
                    />
                  </DashField>

                  <DashField label="Zone ID" hint="opsional, angka">
                    <DashInput
                      value={provider.zoneId}
                      onChange={(e) =>
                        updateProvider(index, {
                          zoneId: e.target.value.replace(/[^\d]/g, ""),
                        })
                      }
                      placeholder="197371"
                      inputMode="numeric"
                    />
                  </DashField>

                  <div className="sm:col-span-2">
                    <DashField label="Script URL (HTTPS)">
                      <DashInput
                        value={provider.scriptUrl}
                        onChange={(e) =>
                          updateProvider(index, { scriptUrl: e.target.value })
                        }
                        placeholder="https://quge5.com/88/tag.min.js"
                      />
                    </DashField>
                  </div>

                  <DashField label="Image URL Banner" hint="opsional">
                    <DashInput
                      value={provider.imageUrl || ""}
                      onChange={(e) =>
                        updateProvider(index, { imageUrl: e.target.value })
                      }
                      placeholder="https://..."
                    />
                  </DashField>

                  <DashField label="Target URL Banner" hint="opsional">
                    <DashInput
                      value={provider.targetUrl || ""}
                      onChange={(e) =>
                        updateProvider(index, { targetUrl: e.target.value })
                      }
                      placeholder="https://..."
                    />
                  </DashField>
                </div>
              )}
            </DashCard>
          );
        })}
      </div>

      {/* Add / Presets */}
      <div className="flex flex-wrap gap-2">
        <DashBtn
          variant="ghost"
          className="flex-1"
          onClick={addProvider}
          disabled={busy || settings.providers.length >= MAX_PROVIDERS}
        >
          <FiPlus size={15} /> Tambah Iklan
        </DashBtn>
        <DashBtn
          variant="subtle"
          onClick={() => applyPreset("monetag")}
          disabled={busy || settings.providers.length >= MAX_PROVIDERS}
        >
          + Monetag
        </DashBtn>
        <DashBtn
          variant="subtle"
          onClick={() => applyPreset("rajaapk")}
          disabled={busy || settings.providers.length >= MAX_PROVIDERS}
        >
          + RajaAPK
        </DashBtn>
      </div>

      {/* Save & Rollback */}
      <DashCard>
        <DashCardHeader
          icon={<FiZap size={15} />}
          title="Simpan & Pemulihan"
          description={
            settings.updatedAt
              ? `Terakhir diubah ${new Date(settings.updatedAt).toLocaleString("id-ID")}`
              : "Belum pernah diubah (default)"
          }
        />
        <div className="grid gap-2.5 p-4 sm:grid-cols-2">
          <DashBtn type="submit" variant="primary" disabled={busy}>
            <FiSave size={15} />
            {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
          </DashBtn>
          <DashBtn
            variant="warn"
            onClick={rollbackSettings}
            disabled={busy || !settings.hasPrevious}
          >
            <FiRotateCcw size={15} />
            {rolling ? "Memulihkan..." : "Pulihkan Sebelumnya"}
          </DashBtn>
        </div>
      </DashCard>
    </form>
  );
}
