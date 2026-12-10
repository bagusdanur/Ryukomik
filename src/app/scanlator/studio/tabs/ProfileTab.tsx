"use client";

import { FiEdit3 } from "react-icons/fi";
import { Button, Card, CardBody, CardHeader } from "@/components/ui/kit";
import { Field, inputClass } from "@/components/scanlator/ui";
import type { StudioApi } from "../useStudio";

/** Profil: identitas | donasi dua kolom di desktop, satu kolom di mobile. */
export function ProfileTab({ s }: { s: StudioApi }) {
  const initial = (s.teamName || s.profile?.team_name || "?").slice(0, 1).toUpperCase();

  return (
    <form onSubmit={s.saveProfile} className="space-y-4">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[var(--muted-soft)]">Akun</p>
        <h2 className="mt-1 text-[20px] font-bold leading-tight">Profil tim</h2>
        <p className="mt-0.5 text-[11.5px] text-white/40">Handle @{s.profile?.handle} tidak bisa diubah.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Identitas" desc="Tampil di halaman publik dan daftar seri." />
          <CardBody className="space-y-3">
            <div className="flex items-center gap-3">
              {s.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.avatarUrl} alt="" className="h-16 w-16 shrink-0 rounded-[10px] border border-[var(--line-soft)] object-cover" />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-soft)] bg-white/[.04] text-xl font-bold text-white/60">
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
                  className="w-full text-[11px] text-white/45 file:mr-2 file:rounded-[7px] file:border-0 file:bg-white/[.08] file:px-2.5 file:py-1.5 file:text-[11px] file:font-bold file:text-white/80"
                />
                <p className="mt-1 text-[10px] text-white/30">Kosongkan = pakai foto profil akunmu.</p>
              </div>
            </div>

            <Field label="Nama user">
              <input value={s.teamName} onChange={(e) => s.setTeamName(e.target.value)} maxLength={80} className={inputClass} />
            </Field>
            <Field label="Bio">
              <textarea value={s.bio} onChange={(e) => s.setBio(e.target.value)} rows={4} maxLength={1000} placeholder="Tentang kamu…" className={inputClass} />
            </Field>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Kontak admin" desc="Discord — tidak tampil publik." />
            <CardBody>
              <Field label="Username Discord" hint="tanpa @">
                <input value={s.cDc} onChange={(e) => s.setCDc(e.target.value)} placeholder="username" className={inputClass} />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Tautan donasi" desc="Uang langsung ke akunmu, bukan lewat platform." />
            <CardBody className="space-y-3">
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
            </CardBody>
          </Card>
        </div>
      </div>

      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-10 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-0)]/95 p-2 backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <Button type="submit" disabled={s.savingProfile} className="w-full lg:w-auto">
          <FiEdit3 size={13} /> {s.savingProfile ? "Menyimpan…" : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
