"use client";

import { FiEdit3 } from "react-icons/fi";
import { Button, Field, Panel, PanelHead, inputClass } from "@/components/scanlator/ui";
import type { StudioApi } from "../useStudio";

/** Profil tim: identitas, kontak admin, dan tautan donasi. */
export function ProfileTab({ s }: { s: StudioApi }) {
  const initial = (s.teamName || s.profile?.team_name || "?").slice(0, 1).toUpperCase();

  return (
    <form onSubmit={s.saveProfile} className="space-y-3">
      <Panel>
        <PanelHead title="Identitas" desc={`Handle @${s.profile?.handle ?? ""} tidak bisa diubah.`} />
        <div className="space-y-3 p-4">
          <div className="flex items-center gap-3">
            {s.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.avatarUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg border border-white/[.08] object-cover" />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-white/[.08] bg-white/[.04] text-lg font-bold text-white/60">
                {initial}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <label className="mb-1 block text-[11px] font-semibold text-white/60">
                Foto grup {s.uploadingAvatar && <span className="font-normal text-[var(--accent-2)]">mengunggah…</span>}
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void s.onAvatarFile(e.target.files)}
                className="w-full text-[11px] text-white/45 file:mr-2 file:rounded-md file:border-0 file:bg-white/[.08] file:px-2.5 file:py-1.5 file:text-[11px] file:font-bold file:text-white/80"
              />
              <p className="mt-1 text-[10px] text-white/30">Kosongkan = pakai foto profil akunmu.</p>
            </div>
          </div>

          <Field label="Nama user">
            <input value={s.teamName} onChange={(e) => s.setTeamName(e.target.value)} maxLength={80} className={inputClass} />
          </Field>
          <Field label="Bio">
            <textarea value={s.bio} onChange={(e) => s.setBio(e.target.value)} rows={3} maxLength={1000} placeholder="Tentang kamu…" className={inputClass} />
          </Field>
        </div>
      </Panel>

      <Panel>
        <PanelHead title="Kontak" desc="Discord — dipakai admin untuk menghubungi. Tidak tampil publik." />
        <div className="space-y-3 p-4">
          <Field label="Username Discord" hint="tanpa @">
            <input value={s.cDc} onChange={(e) => s.setCDc(e.target.value)} placeholder="username" className={inputClass} />
          </Field>
        </div>
      </Panel>

      <Panel>
        <PanelHead title="Tautan donate" desc="Tampil di seri milikmu. Uang langsung ke akunmu." />
        <div className="space-y-3 p-4">
          <Field label="DANA / GoPay">
            <input value={s.dana} onChange={(e) => s.setDana(e.target.value)} placeholder="https://dana.link/…" className={inputClass} />
          </Field>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field label="Trakteer">
              <input value={s.trakteer} onChange={(e) => s.setTrakteer(e.target.value)} placeholder="https://trakteer.id/…" className={inputClass} />
            </Field>
            <Field label="Tako">
              <input value={s.tako} onChange={(e) => s.setTako(e.target.value)} placeholder="https://tako.id/…" className={inputClass} />
            </Field>
          </div>
          <Field label="Lainnya">
            <input value={s.lain} onChange={(e) => s.setLain(e.target.value)} placeholder="https://…" className={inputClass} />
          </Field>
        </div>
      </Panel>

      <Button type="submit" disabled={s.savingProfile} className="w-full">
        <FiEdit3 size={13} /> {s.savingProfile ? "Menyimpan…" : "Simpan perubahan"}
      </Button>
    </form>
  );
}
