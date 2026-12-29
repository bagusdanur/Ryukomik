import type { Metadata } from "next";
import Link from "next/link";
import { socialQuery } from "@/lib/social/db";
import NobarRoomList, { type NobarListRoom } from "@/components/anime/NobarRoomList";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Nobar Live Anime & Donghua - Ryukomik",
  description:
    "Nonton bareng anime dan donghua sub indo bersama penonton lain. Lihat semua ruang nobar yang sedang aktif di Ryukomik.",
};

const ACTIVE_ROOM = `
  select r.id, r.episode_slug, r.episode_title, r.anime_slug, r.anime_title, r.thumbnail,
         r.host_name, r.player_label, r.is_playing, r.position_seconds, r.created_at,
         (select count(*) from nobar_members m where m.room_id=r.id)::int as member_count
    from nobar_rooms r
   where r.ended_at is null
     and exists (
       select 1 from nobar_members m
        where m.room_id=r.id and m.last_seen > now() - interval '90 seconds'
     )
   order by r.created_at desc
   limit 60`;

export default async function NobarIndexPage() {
  const { rows } = await socialQuery<NobarListRoom>(ACTIVE_ROOM);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-20 pt-6 md:px-6 md:pt-8">
      <header className="mb-6 flex items-center gap-3">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-70" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500" />
        </span>
        <div>
          <h1 className="text-xl font-black leading-none text-white sm:text-2xl">Nobar Live</h1>
          <p className="mt-1 text-xs font-semibold text-white/45">
            Nonton bareng anime &amp; donghua yang sedang aktif sekarang
          </p>
        </div>
      </header>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] px-5 py-12 text-center">
          <p className="text-sm font-bold text-white/70">Belum ada nobar aktif</p>
          <p className="mt-1.5 text-[11px] font-semibold text-white/35">
            Buka episode anime atau donghua mana pun lalu tekan tombol{" "}
            <span className="text-rose-200">Nonton bareng</span> untuk mulai.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <Link
              href="/anime/terbaru"
              className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-4 py-2 text-[11px] font-black uppercase tracking-wider text-white active:scale-95"
            >
              Cari anime
            </Link>
            <Link
              href="/donghua/terbaru"
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-[11px] font-black uppercase tracking-wider text-amber-300 active:scale-95"
            >
              Cari donghua
            </Link>
          </div>
        </div>
      ) : (
        <NobarRoomList rooms={rows} />
      )}
    </div>
  );
}
