"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiBookOpen,
  FiCheck,
  FiMessageCircle,
  FiRefreshCw,
  FiSlash,
  FiTrash2,
  FiUserX,
  FiX,
} from "react-icons/fi";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashCardHeader,
  DashEmpty,
  DashIconBtn,
  DashInput,
  DashModal,
  DashNotice,
  DashPageHeader,
  DashTabs,
} from "./ui";

type Application = {
  id: string;
  user_id: string;
  handle: string;
  team_name: string;
  description: string | null;
  samples: string[];
  status: string;
  review_note: string | null;
  created_at: string;
  username: string | null;
  contact_wa: string | null;
  contact_telegram: string | null;
  contact_discord: string | null;
};

type Scanlator = {
  user_id: string;
  handle: string;
  team_name: string;
  bio: string | null;
  status: string;
  verified?: boolean;
  warnings: number;
  suspended_until: string | null;
  moderation_note: string | null;
  raw_access?: boolean;
  raw_daily_limit?: number;
  contact_wa: string | null;
  contact_telegram: string | null;
  contact_discord: string | null;
  created_at: string;
  username: string | null;
};

type ModerationRow = {
  id: string;
  user_id: string;
  action: string;
  reason: string | null;
  note: string | null;
  created_at: string;
  team_name: string | null;
};

type ReportRow = {
  id: string;
  kind: string;
  target_slug: string | null;
  target_handle: string | null;
  reason: string;
  detail: string | null;
  status: string;
  admin_note: string | null;
  created_at: string;
  reporter: string | null;
};

type PendingChapter = {
  id: string;
  chapter_number: number;
  title: string | null;
  pages: number;
  is_published: boolean;
  review_status?: string;
  pending_pages?: number;
};

type WorkReview = {
  id: string;
  slug: string;
  title: string;
  cover_url: string | null;
  type: string | null;
  is_adult: boolean;
  scanlator_handle: string | null;
  scanlator_team: string | null;
  chapters?: PendingChapter[];
  pendingChapters?: PendingChapter[];
  revisions?: PendingChapter[];
  review_status?: string | null;
};

type TabId = "pengajuan" | "karya" | "scanlator" | "moderasi" | "laporan";

function timeAgo(iso: string) {
  const d = Math.floor((Date.now() - Date.parse(iso)) / 1000);
  if (d < 60) return "baru";
  if (d < 3600) return `${Math.floor(d / 60)}m`;
  if (d < 86400) return `${Math.floor(d / 3600)}j`;
  return `${Math.floor(d / 86400)}h`;
}

export default function ScanlatorTab({
  getAdminToken,
}: {
  getAdminToken: () => Promise<string>;
}) {
  const [tab, setTab] = useState<TabId>("pengajuan");
  const [apps, setApps] = useState<Application[]>([]);
  const [scanlators, setScanlators] = useState<Scanlator[]>([]);
  const [moderation, setModeration] = useState<ModerationRow[]>([]);
  const [works, setWorks] = useState<WorkReview[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [openUser, setOpenUser] = useState<string | null>(null);
  type TeamWork = {
    slug: string;
    title: string;
    cover_url?: string | null;
    type?: string | null;
    review_status: string;
    review_note?: string | null;
    is_published: boolean;
    view_count: number;
    chapters_total?: number;
    chapters_published?: number;
  };
  const [userWorks, setUserWorks] = useState<Record<string, TeamWork[]>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    userId: string;
    team: string;
  } | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      const [aRes, wRes] = await Promise.all([
        fetch("/api/admin/scanlator", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }),
        fetch("/api/admin/scanlator/review", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }),
      ]);
      if (aRes.ok) {
        const j = (await aRes.json()) as {
          applications?: Application[];
          scanlators?: Scanlator[];
          moderation?: ModerationRow[];
        };
        setApps(j.applications || []);
        setScanlators(j.scanlators || []);
        setModeration(j.moderation || []);
      }
      if (wRes.ok) {
        setWorks(((await wRes.json()) as { works?: WorkReview[] }).works || []);
      }
      const rRes = await fetch("/api/admin/scanlator/reports", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }).catch(() => null);
      if (rRes?.ok) {
        setReports(
          ((await rRes.json()) as { reports?: ReportRow[] }).reports || [],
        );
      }
    } catch {
      setApps([]);
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const call = async (payload: Record<string, unknown>, okMessage: string) => {
    setBusy(String(payload.id || payload.user_id || "x"));
    setNotice("");
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/scanlator", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.success) {
        setNotice(json?.error || "Gagal memproses.");
        return;
      }
      setNotice(okMessage);
      await load();
    } finally {
      setBusy(null);
    }
  };

  const reviewWork = async (
    work: WorkReview,
    action:
      | "approve_series"
      | "reject_series"
      | "approve_chapter"
      | "reject_chapter"
      | "approve_revision"
      | "reject_revision",
    chapterId?: string,
  ) => {
    const noteKey = chapterId || work.id;
    const note = (notes[noteKey] || notes[work.id] || "").trim();
    if (action.includes("reject") && !note) {
      setNotice(
        "Isi alasan penolakan dulu — Scanlator perlu tahu yang harus diperbaiki.",
      );
      return;
    }
    setBusy(chapterId || work.id);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/scanlator/review", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: work.id, chapter_id: chapterId, action, note }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.success) {
        setNotice(json?.error || "Gagal.");
        return;
      }
      setNotice(
        action === "approve_series"
          ? `Seri “${work.title}” sudah di-ACC. Menunggu chapter pertama untuk terbit.`
          : action === "reject_series"
            ? `Seri “${work.title}” ditolak.`
            : action === "approve_chapter"
              ? "Chapter diterbitkan."
              : action === "approve_revision"
                ? "Revisi disetujui — versi baru tayang."
                : action === "reject_revision"
                  ? "Revisi ditolak, versi lama tetap tayang."
                  : "Chapter ditolak.",
      );
      await load();
    } finally {
      setBusy(null);
    }
  };

  const toggleUserProjects = async (userId: string) => {
    if (openUser === userId) {
      setOpenUser(null);
      return;
    }
    setOpenUser(userId);
    if (userWorks[userId]) return;
    try {
      const token = await getAdminToken();
      const res = await fetch(`/api/admin/scanlator/projects?user_id=${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const j = (await res.json()) as { works?: TeamWork[] };
        setUserWorks((prev) => ({ ...prev, [userId]: j.works || [] }));
      }
    } catch {
      /* diamkan */
    }
  };

  const resolveReport = async (id: string, action: "resolve" | "dismiss") => {
    setBusy(id);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/scanlator/reports", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id, action, note: notes[id] || "" }),
      });
      if (res.ok) {
        setNotice("Laporan diproses.");
        await load();
      }
    } finally {
      setBusy(null);
    }
  };

  const pending = apps.filter((a) => a.status === "pending");
  const done = apps.filter((a) => a.status !== "pending");
  const active = scanlators.filter((s) => s.status === "active");
  const suspended = scanlators.filter((s) => s.status === "suspended");
  const revoked = scanlators.filter((s) => s.status === "revoked");
  const openReports = reports.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Konten & Tim"
        title="Scanlator"
        description={`${pending.length} pengajuan · ${works.length} review project · ${active.length} aktif · ${suspended.length} suspend`}
        actions={
          <DashIconBtn
            onClick={() => void load()}
            disabled={loading}
            aria-label="Muat ulang data scanlator"
          >
            <FiRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </DashIconBtn>
        }
      />

      <DashCard className="overflow-hidden">
        <div className="px-3 pt-1">
          <DashTabs
            active={tab}
            onChange={(id) => setTab(id)}
            tabs={[
              { id: "pengajuan", label: "Pengajuan", count: pending.length },
              { id: "karya", label: "Project", count: works.length },
              { id: "scanlator", label: "Tim", count: scanlators.length },
              { id: "laporan", label: "Laporan", count: openReports },
              { id: "moderasi", label: "Moderasi" },
            ]}
          />
        </div>
        {notice && (
          <div className="border-t border-[var(--line-soft)] px-4 py-2.5 text-[12.5px] font-medium text-[var(--foreground)]">
            {notice}
          </div>
        )}
      </DashCard>

      {tab === "pengajuan" && (
        <div className="space-y-3">
          {pending.map((app) => (
            <DashCard key={app.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold text-[var(--foreground)]">
                    {app.team_name}{" "}
                    <span className="font-normal text-[var(--muted-soft)]">
                      @{app.handle}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[var(--muted-soft)]">
                    {app.username || app.user_id.slice(0, 8)} ·{" "}
                    {timeAgo(app.created_at)} lalu
                  </p>
                </div>
                <DashBadge tone="warn">Pending</DashBadge>
              </div>

              <Contacts
                wa={app.contact_wa}
                tg={app.contact_telegram}
                dc={app.contact_discord}
              />

              {app.description && (
                <p className="text-[12.5px] leading-relaxed text-[var(--muted)]">
                  {app.description}
                </p>
              )}

              {app.samples.length > 0 && (
                <div className="space-y-1.5">
                  {app.samples.map((s, i) => (
                    <p
                      key={i}
                      className="break-all rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2 text-[12px] text-[var(--muted)]"
                    >
                      {s}
                    </p>
                  ))}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <DashInput
                  value={notes[app.id] || ""}
                  onChange={(e) =>
                    setNotes((n) => ({ ...n, [app.id]: e.target.value }))
                  }
                  placeholder="Catatan untuk pemohon..."
                />
                <div className="grid grid-cols-2 gap-2">
                  <DashBtn
                    variant="primary"
                    onClick={() =>
                      void call(
                        {
                          id: app.id,
                          action: "approve",
                          note: notes[app.id] || "",
                        },
                        `${app.team_name} disetujui.`,
                      )
                    }
                    disabled={busy === app.id}
                  >
                    <FiCheck size={14} /> ACC
                  </DashBtn>
                  <DashBtn
                    variant="danger"
                    onClick={() =>
                      void call(
                        {
                          id: app.id,
                          action: "reject",
                          note: notes[app.id] || "",
                        },
                        `${app.team_name} ditolak.`,
                      )
                    }
                    disabled={busy === app.id}
                  >
                    <FiX size={14} /> Tolak
                  </DashBtn>
                </div>
              </div>
            </DashCard>
          ))}

          {done.length > 0 && (
            <DashCard>
              <DashCardHeader
                title="Riwayat Pengajuan"
                description={`${done.length} pengajuan sudah diproses`}
              />
              <ul className="divide-y divide-[var(--line-soft)]">
                {done.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[var(--foreground)]">
                        {a.team_name}{" "}
                        <span className="text-[var(--muted-soft)]">
                          @{a.handle}
                        </span>
                      </p>
                      {a.review_note && (
                        <p className="truncate text-[11.5px] text-[var(--muted-soft)]">
                          {a.review_note}
                        </p>
                      )}
                    </div>
                    <DashBadge tone={a.status === "approved" ? "ok" : "bad"}>
                      {a.status === "approved" ? "ACC" : "Ditolak"}
                    </DashBadge>
                  </li>
                ))}
              </ul>
            </DashCard>
          )}

          {!loading && apps.length === 0 && (
            <DashEmpty title="Belum ada pengajuan scanlator" />
          )}
        </div>
      )}

      {tab === "karya" && (
        <DashCard>
          <DashCardHeader
            title={`Review Project (${works.length})`}
            description="ACC seri terlebih dulu lalu terbitkan chapter."
          />
          {works.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-[var(--muted-soft)]">
              Tidak ada project menunggu review.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--line-soft)]">
              {works.map((w) => (
                <li key={w.id} className="space-y-3 p-4">
                  <div className="flex items-center gap-3">
                    {w.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={w.cover_url}
                        alt=""
                        loading="lazy"
                        className="h-14 w-10 shrink-0 rounded-md border border-[var(--line-soft)] object-cover"
                      />
                    ) : (
                      <div className="h-14 w-10 shrink-0 rounded-md border border-[var(--line-soft)] bg-[var(--surface-2)]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold text-[var(--foreground)]">
                        {w.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-[var(--muted-soft)]">
                        {w.scanlator_team || w.scanlator_handle} ·{" "}
                        {w.type || "—"}
                        {w.is_adult ? " · 18+" : ""}
                      </p>
                    </div>
                  </div>

                  <DashInput
                    value={notes[w.id] || ""}
                    onChange={(e) =>
                      setNotes((n) => ({ ...n, [w.id]: e.target.value }))
                    }
                    placeholder="Alasan (wajib saat menolak)..."
                  />

                  {w.review_status === "pending" ? (
                    <div className="grid grid-cols-2 gap-2">
                      <DashBtn
                        variant="primary"
                        onClick={() => void reviewWork(w, "approve_series")}
                        disabled={busy === w.id}
                      >
                        <FiCheck size={14} /> ACC Seri
                      </DashBtn>
                      <DashBtn
                        variant="danger"
                        onClick={() => void reviewWork(w, "reject_series")}
                        disabled={busy === w.id}
                      >
                        <FiX size={14} /> Tolak Seri
                      </DashBtn>
                    </div>
                  ) : (
                    <DashNotice tone="ok">
                      {w.chapters?.some((chapter) => chapter.is_published)
                        ? "Seri sudah terbit — tinggal ACC chapter baru di bawah."
                        : "Seri sudah di-ACC · menunggu chapter pertama untuk terbit."}
                    </DashNotice>
                  )}

                  {(w.revisions?.length ?? 0) > 0 && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.06]">
                      <p className="border-b border-amber-500/20 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-amber-200">
                        Revisi Menunggu ({w.revisions?.length})
                      </p>
                      <ul className="divide-y divide-amber-500/15">
                        {(w.revisions || []).map((c) => (
                          <li key={`rev-${c.id}`} className="space-y-2 p-3">
                            <p className="text-[12.5px] text-[var(--foreground)]">
                              Ch. {c.chapter_number} · {c.pages} gambar lama →{" "}
                              <strong className="text-amber-200">
                                {c.pending_pages} gambar baru
                              </strong>
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <DashBtn
                                size="sm"
                                variant="primary"
                                onClick={() =>
                                  void reviewWork(w, "approve_revision", c.id)
                                }
                                disabled={busy === c.id}
                              >
                                <FiCheck size={13} /> Setujui
                              </DashBtn>
                              <DashBtn
                                size="sm"
                                variant="danger"
                                onClick={() =>
                                  void reviewWork(w, "reject_revision", c.id)
                                }
                                disabled={busy === c.id}
                              >
                                <FiX size={13} /> Tolak
                              </DashBtn>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {(w.chapters?.length ?? 0) > 0 && (
                    <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
                      <p className="border-b border-[var(--line-soft)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted-soft)]">
                        Chapter ({w.pendingChapters?.length ?? 0} menunggu)
                      </p>
                      <ul className="divide-y divide-[var(--line-soft)]">
                        {(w.chapters || []).map((c) => (
                          <li key={c.id} className="space-y-2 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="min-w-0 truncate text-[12.5px] text-[var(--foreground)]">
                                Ch. {c.chapter_number}
                                {c.title ? ` · ${c.title}` : ""} · {c.pages}{" "}
                                gambar
                              </span>
                              <DashBadge tone={c.is_published ? "ok" : "warn"}>
                                {c.is_published ? "Terbit" : "Menunggu"}
                              </DashBadge>
                            </div>
                            {!c.is_published && (
                              <div className="grid grid-cols-2 gap-2">
                                <DashBtn
                                  size="sm"
                                  variant="primary"
                                  onClick={() =>
                                    void reviewWork(w, "approve_chapter", c.id)
                                  }
                                  disabled={busy === c.id}
                                >
                                  <FiCheck size={13} /> Terbitkan
                                </DashBtn>
                                <DashBtn
                                  size="sm"
                                  variant="danger"
                                  onClick={() =>
                                    void reviewWork(w, "reject_chapter", c.id)
                                  }
                                  disabled={busy === c.id}
                                >
                                  <FiX size={13} /> Tolak
                                </DashBtn>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </DashCard>
      )}

      {tab === "scanlator" && (
        <div className="space-y-3">
          {[...active, ...suspended, ...revoked].map((s) => (
            <DashCard key={s.user_id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold text-[var(--foreground)]">
                    {s.team_name}{" "}
                    <span className="font-normal text-[var(--muted-soft)]">
                      @{s.handle}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[var(--muted-soft)]">
                    {s.username || s.user_id.slice(0, 8)} ·{" "}
                    {timeAgo(s.created_at)} lalu
                    {s.verified ? " · terverifikasi" : ""}
                    {s.warnings > 0 ? ` · ${s.warnings} SP` : ""}
                  </p>
                </div>
                <DashBadge
                  tone={
                    s.status === "active"
                      ? "ok"
                      : s.status === "suspended"
                        ? "warn"
                        : "bad"
                  }
                >
                  {s.status === "active"
                    ? "Aktif"
                    : s.status === "suspended"
                      ? "Suspend"
                      : "Dicabut"}
                </DashBadge>
              </div>

              <Contacts
                wa={s.contact_wa}
                tg={s.contact_telegram}
                dc={s.contact_discord}
              />

              {/* Akses RAW */}
              <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted-soft)]">
                  Fitur RAW
                </span>
                <DashBtn
                  size="sm"
                  variant={s.raw_access ? "ok" : "ghost"}
                  disabled={busy === s.user_id}
                  onClick={() =>
                    void call(
                      {
                        action: "raw-access",
                        user_id: s.user_id,
                        raw_access: !s.raw_access,
                        raw_daily_limit: s.raw_daily_limit ?? 5,
                      },
                      s.raw_access
                        ? `Akses RAW ${s.handle} dimatikan.`
                        : `Akses RAW ${s.handle} diaktifkan.`,
                    )
                  }
                >
                  {s.raw_access ? "Hidup" : "Mati"}
                </DashBtn>
                <label className="flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
                  Batas/hari
                  <input
                    type="number"
                    min={1}
                    max={50}
                    defaultValue={s.raw_daily_limit ?? 5}
                    onBlur={(event) => {
                      const value = Math.min(
                        50,
                        Math.max(1, Number(event.target.value) || 5),
                      );
                      if (value === (s.raw_daily_limit ?? 5)) return;
                      void call(
                        {
                          action: "raw-access",
                          user_id: s.user_id,
                          raw_access: Boolean(s.raw_access),
                          raw_daily_limit: value,
                        },
                        `Batas harian ${s.handle} diatur ke ${value}.`,
                      );
                    }}
                    className="min-h-[36px] w-16 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-2 text-center text-[12.5px] font-semibold tabular-nums text-[var(--foreground)] outline-none focus:border-[var(--line-strong)]"
                  />
                </label>
              </div>

              {s.status === "suspended" && s.suspended_until && (
                <p className="text-[11.5px] font-medium text-amber-300">
                  Suspend s.d.{" "}
                  {new Date(s.suspended_until).toLocaleDateString("id-ID")}
                </p>
              )}
              {s.moderation_note && (
                <p className="text-[11.5px] text-[var(--muted-soft)]">
                  Catatan: {s.moderation_note}
                </p>
              )}

              <div>
                <DashBtn
                  size="sm"
                  variant="subtle"
                  className="w-full justify-between"
                  onClick={() => void toggleUserProjects(s.user_id)}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <FiBookOpen size={13} />
                    {openUser === s.user_id
                      ? "Sembunyikan project"
                      : "Lihat project"}
                  </span>
                  {userWorks[s.user_id] && (
                    <span className="text-[11px] tabular-nums text-[var(--muted-soft)]">
                      {userWorks[s.user_id].length} seri
                    </span>
                  )}
                </DashBtn>

                {openUser === s.user_id && (
                  <ul className="mt-2 divide-y divide-[var(--line-soft)] overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
                    {(userWorks[s.user_id] || []).map((w) => (
                      <li
                        key={w.slug}
                        className="flex items-center gap-3 px-3 py-2.5"
                      >
                        {w.cover_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={w.cover_url}
                            alt=""
                            loading="lazy"
                            className="h-11 w-8 shrink-0 rounded border border-[var(--line-soft)] object-cover"
                          />
                        ) : (
                          <span className="flex h-11 w-8 shrink-0 items-center justify-center rounded border border-[var(--line-soft)] bg-[var(--surface-2)] text-[10px] text-[var(--muted-soft)]">
                            —
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <a
                            href={`/komik/project/${w.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="block truncate text-[12.5px] font-semibold text-[var(--foreground)] hover:underline"
                          >
                            {w.title}
                          </a>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--muted-soft)]">
                            <span
                              className={
                                w.is_published
                                  ? "text-emerald-300"
                                  : w.review_status === "rejected"
                                    ? "text-rose-300"
                                    : "text-amber-300"
                              }
                            >
                              {w.is_published
                                ? "Terbit"
                                : w.review_status === "rejected"
                                  ? "Ditolak"
                                  : "Menunggu"}
                            </span>
                            <span>·</span>
                            <span>
                              {w.chapters_published ?? 0}/
                              {w.chapters_total ?? 0} ch
                            </span>
                            <span>·</span>
                            <span>{w.view_count} views</span>
                          </p>
                          {w.review_note && (
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-rose-300/80">
                              {w.review_note}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                    {(userWorks[s.user_id] || []).length === 0 && (
                      <li className="px-3 py-3 text-[12px] text-[var(--muted-soft)]">
                        Belum ada project.
                      </li>
                    )}
                  </ul>
                )}
              </div>

              <div className="space-y-2.5 border-t border-[var(--line-soft)] pt-3">
                <DashInput
                  value={notes[s.user_id] || ""}
                  onChange={(e) =>
                    setNotes((n) => ({ ...n, [s.user_id]: e.target.value }))
                  }
                  placeholder="Alasan / catatan tindakan..."
                />
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <DashBtn
                    size="sm"
                    variant="warn"
                    onClick={() =>
                      void call(
                        {
                          user_id: s.user_id,
                          action: "warn",
                          reason: notes[s.user_id] || "Pelanggaran",
                          note: notes[s.user_id] || "",
                        },
                        `SP diberikan ke ${s.team_name}.`,
                      )
                    }
                    disabled={busy === s.user_id}
                  >
                    <FiAlertTriangle size={13} /> SP
                  </DashBtn>
                  <DashBtn
                    size="sm"
                    variant="warn"
                    onClick={() =>
                      void call(
                        {
                          user_id: s.user_id,
                          action: "suspend",
                          days: 7,
                          reason: notes[s.user_id] || "Pelanggaran",
                          note: notes[s.user_id] || "",
                        },
                        `${s.team_name} suspend 7 hari.`,
                      )
                    }
                    disabled={busy === s.user_id}
                  >
                    <FiSlash size={13} /> Suspend 7h
                  </DashBtn>
                  {s.status !== "revoked" ? (
                    <DashBtn
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        void call(
                          {
                            user_id: s.user_id,
                            action: "revoke",
                            reason: notes[s.user_id] || "Pelanggaran berat",
                            note: notes[s.user_id] || "",
                          },
                          `Akses ${s.team_name} dicabut.`,
                        )
                      }
                      disabled={busy === s.user_id}
                    >
                      <FiUserX size={13} /> Cabut
                    </DashBtn>
                  ) : (
                    <DashBtn
                      size="sm"
                      variant="ok"
                      onClick={() =>
                        void call(
                          {
                            user_id: s.user_id,
                            action: "restore",
                            note: notes[s.user_id] || "",
                          },
                          `Akses ${s.team_name} dipulihkan.`,
                        )
                      }
                      disabled={busy === s.user_id}
                    >
                      <FiCheck size={13} /> Pulihkan
                    </DashBtn>
                  )}
                  <DashBtn
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      void call(
                        {
                          user_id: s.user_id,
                          action: s.verified ? "unverify" : "verify",
                          note: notes[s.user_id] || "",
                        },
                        s.verified
                          ? `Verifikasi ${s.team_name} dicabut.`
                          : `${s.team_name} terverifikasi.`,
                      )
                    }
                    disabled={busy === s.user_id}
                  >
                    {s.verified ? "Cabut Verif" : "Verifikasi"}
                  </DashBtn>
                </div>

                <DashBtn
                  size="sm"
                  variant="subtle"
                  className="w-full text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
                  onClick={() =>
                    setDeleteTarget({ userId: s.user_id, team: s.team_name })
                  }
                  disabled={busy === s.user_id}
                >
                  <FiTrash2 size={13} /> Hapus tim permanen
                </DashBtn>
              </div>
            </DashCard>
          ))}
          {!loading && scanlators.length === 0 && (
            <DashEmpty title="Belum ada Scanlator" />
          )}
        </div>
      )}

      <DashModal
        open={Boolean(deleteTarget)}
        title={deleteTarget ? `Hapus tim “${deleteTarget.team}”?` : "Hapus tim"}
        subtitle="Profil grup dihapus, akses Scanlator dicabut, dan semua seri tim ini disembunyikan dari publik (karya tidak dihapus)."
        onClose={() => setDeleteTarget(null)}
        maxWidth="max-w-sm"
      >
        <div className="grid grid-cols-2 gap-2">
          <DashBtn variant="ghost" onClick={() => setDeleteTarget(null)}>
            Batal
          </DashBtn>
          <DashBtn
            variant="danger"
            onClick={() => {
              if (!deleteTarget) return;
              const target = deleteTarget;
              setDeleteTarget(null);
              void call(
                {
                  user_id: target.userId,
                  action: "delete",
                  reason: "User dihapus admin",
                  note: notes[target.userId] || "",
                },
                `User ${target.team} dihapus.`,
              );
            }}
          >
            <FiTrash2 size={13} /> Hapus
          </DashBtn>
        </div>
      </DashModal>

      {tab === "laporan" && (
        <DashCard>
          <DashCardHeader
            title="Laporan & Banding"
            description={`${openReports} menunggu tindakan`}
          />
          {reports.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-[var(--muted-soft)]">
              Belum ada laporan.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--line-soft)]">
              {reports.map((r) => (
                <li key={r.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[var(--foreground)]">
                        {r.kind === "appeal"
                          ? "Banding"
                          : r.kind === "copyright"
                            ? "Hak cipta"
                            : "Lainnya"}{" "}
                        · {r.reason}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[var(--muted-soft)]">
                        {r.reporter || "user"} ·{" "}
                        {r.target_slug || r.target_handle || "—"} ·{" "}
                        {timeAgo(r.created_at)} lalu
                      </p>
                      {r.detail && (
                        <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--muted)]">
                          {r.detail}
                        </p>
                      )}
                    </div>
                    <DashBadge
                      tone={
                        r.status === "open"
                          ? "warn"
                          : r.status === "resolved"
                            ? "ok"
                            : "neutral"
                      }
                    >
                      {r.status === "open"
                        ? "Baru"
                        : r.status === "resolved"
                          ? "Selesai"
                          : "Diabaikan"}
                    </DashBadge>
                  </div>
                  {r.status === "open" && (
                    <>
                      <DashInput
                        value={notes[r.id] || ""}
                        onChange={(e) =>
                          setNotes((n) => ({ ...n, [r.id]: e.target.value }))
                        }
                        placeholder="Catatan tindakan..."
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <DashBtn
                          size="sm"
                          variant="primary"
                          onClick={() => void resolveReport(r.id, "resolve")}
                          disabled={busy === r.id}
                        >
                          <FiCheck size={13} /> Selesaikan
                        </DashBtn>
                        <DashBtn
                          size="sm"
                          variant="ghost"
                          onClick={() => void resolveReport(r.id, "dismiss")}
                          disabled={busy === r.id}
                        >
                          <FiX size={13} /> Abaikan
                        </DashBtn>
                      </div>
                    </>
                  )}
                  {r.admin_note && (
                    <p className="text-[11.5px] text-[var(--muted-soft)]">
                      Catatan: {r.admin_note}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </DashCard>
      )}

      {tab === "moderasi" && (
        <DashCard>
          <DashCardHeader
            title="Riwayat Moderasi"
            description={`${moderation.length} tindakan terakhir`}
          />
          {moderation.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-[var(--muted-soft)]">
              Belum ada tindakan.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--line-soft)]">
              {moderation.map((m) => (
                <li
                  key={m.id}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] text-[var(--foreground)]">
                      {m.team_name || m.user_id.slice(0, 8)}{" "}
                      <span className="text-[var(--muted-soft)]">
                        · {labelAction(m.action)}
                      </span>
                    </p>
                    {(m.note || m.reason) && (
                      <p className="truncate text-[11.5px] text-[var(--muted-soft)]">
                        {m.note || m.reason}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] tabular-nums text-[var(--muted-soft)]">
                    {timeAgo(m.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DashCard>
      )}
    </div>
  );
}

function labelAction(action: string) {
  return (
    (
      {
        warn: "SP",
        suspend: "Suspend",
        revoke: "Cabut akses",
        restore: "Pulihkan",
        delete: "Hapus user",
        verify: "Verifikasi",
        unverify: "Cabut verifikasi",
      } as Record<string, string>
    )[action] || action
  );
}

function Contacts({
  wa,
  tg,
  dc,
}: {
  wa: string | null;
  tg: string | null;
  dc: string | null;
}) {
  const chip =
    "inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 text-[12px] font-medium text-[var(--foreground)] hover:border-[var(--line-strong)]";
  if (dc) {
    return (
      <a
        href={`https://discord.com/users/${dc}`}
        target="_blank"
        rel="noreferrer noopener"
        className={chip}
      >
        <FiMessageCircle size={12} /> Discord · {dc}
      </a>
    );
  }
  if (tg)
    return (
      <a
        href={`https://t.me/${tg}`}
        target="_blank"
        rel="noreferrer noopener"
        className={chip}
      >
        <FiMessageCircle size={12} /> Telegram · {tg}
      </a>
    );
  if (wa)
    return (
      <a
        href={`https://wa.me/${wa}`}
        target="_blank"
        rel="noreferrer noopener"
        className={chip}
      >
        <FiMessageCircle size={12} /> WA · {wa}
      </a>
    );
  return (
    <p className="text-[11.5px] text-amber-300/80">Kontak belum diisi</p>
  );
}
