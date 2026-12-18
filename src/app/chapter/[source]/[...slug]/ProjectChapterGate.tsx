"use client";

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FiClock, FiLock } from 'react-icons/fi';
import LoginModal from '@/components/LoginModal';
import { useSupabaseUser } from '@/hooks/useSupabaseUser';
import { usePremiumStatus } from '@/hooks/usePremiumStatus';
import { refreshProfile } from '@/utils/profileCache';
import { gateRefreshPlan } from '@/utils/premiumGatePolicy';
import { supabase } from '@/lib/supabaseClient';
import type { ReaderChapter } from '@/types/content';
import MarqueeCoverGrid from '@/components/MarqueeCoverGrid';
import ChapterClient from './ChapterClient';
import { getSession } from "@/lib/auth/getSession";

type Props = { initialData: ReaderChapter; source: string; slugStr: string };
export default function ProjectChapterGate({ initialData, source, slugStr }: Props) {
  const { user, loading } = useSupabaseUser();
  const { isPremium, premiumUntil, loading: premiumLoading } = usePremiumStatus();
  const [data, setData] = useState(initialData);
  const [token, setToken] = useState<string>();
  const [showLogin, setShowLogin] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const inflight = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const lockedRef = useRef(false);
  lockedRef.current = Boolean(data.locked);
  const hasUserRef = useRef(false);
  hasUserRef.current = Boolean(user?.id);
  const lockUntil = data.lockUntil ? Date.parse(data.lockUntil) : 0;
  const refresh = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    const abort = new AbortController();
    controller.current = abort;
    try {
      const session = await getSession();
      if (abort.signal.aborted) return;
      const accessToken = session.data.session?.access_token;
      const [slug] = slugStr.split('/');
      const chapter = slugStr.split('/').at(-1) || '';
      // Force a fresh premium check whenever the chapter is locked and the user
      // is logged in — the server throttles this (10s) so it stays cheap, and
      // it lets an approval land without the user leaving the page.
      const forcePremium = isPremium || (lockedRef.current && hasUserRef.current);
      const response = await fetch(`/api/project/chapter/${encodeURIComponent(slug)}/${encodeURIComponent(chapter)}`, {
        cache: 'no-store', signal: abort.signal,
        headers: { ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}), ...(forcePremium ? { 'x-refresh-premium': 'true' } : {}) },
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error || 'Chapter gagal dibuka.');
      if (!abort.signal.aborted) {
        const justUnlocked = lockedRef.current && !payload.locked;
        // Respons reader API tidak membawa `chapters` — pertahankan daftar
        // chapter dari data awal supaya modal "Daftar Chapter" tidak kosong.
        setData((current) => ({ ...payload, chapters: payload.chapters ?? current.chapters }));
        setToken(accessToken); setError('');
        if (justUnlocked && user?.id) void refreshProfile(user?.id);
      }
    } catch (cause) {
      if (!abort.signal.aborted) { setError(cause instanceof Error ? cause.message : 'Chapter gagal dibuka.'); setData(current => ({ ...current, locked: true, images: [] })); }
    } finally { if (controller.current === abort) { inflight.current = false; controller.current = null; } }
  }, [slugStr, isPremium, user?.id]);

  useEffect(() => {
    if (loading || premiumLoading) return;
    void refresh();
    const visible = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', visible);
    return () => { document.removeEventListener('visibilitychange', visible); controller.current?.abort(); controller.current = null; inflight.current = false; };
  }, [loading, premiumLoading, user?.id, premiumUntil, refresh]);

  useEffect(() => {
    if (!lockUntil) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    let expiry: number;
    const schedule = () => {
      const remaining = lockUntil - Date.now() + 100;
      expiry = window.setTimeout(() => { if (remaining > 2147483647) schedule(); else void refresh(); }, Math.max(0, Math.min(remaining, 2147483647)));
    };
    schedule();
    return () => { window.clearInterval(timer); window.clearTimeout(expiry); };
  }, [lockUntil, refresh]);

  // While a logged-in user waits on a locked chapter, re-check periodically so
  // an admin approval unlocks the page without them leaving. Only runs for that
  // narrow case (server throttles the underlying premium read to 1/10s).
  useEffect(() => {
    const plan = gateRefreshPlan({ locked: Boolean(data.locked), hasUser: Boolean(user?.id) });
    if (!plan.pollMs) return;
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, plan.pollMs);
    return () => window.clearInterval(timer);
  }, [data.locked, user?.id, refresh]);

  if (!data.locked && !error) return <ChapterClient data={data} source={source} slugStr={slugStr} imageAccessToken={token} />;
  const seconds = Math.max(0, Math.ceil((lockUntil - now) / 1000));
  const days = Math.floor(seconds / 86400), hours = Math.floor(seconds % 86400 / 3600), minutes = Math.floor(seconds % 3600 / 60);
  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--background)] px-5 text-white">
    {/* Infinite Multi-Column Marquee Background */}
    <MarqueeCoverGrid opacity={0.32} tiltAngle={-11} scale={1.2} />

    <section className="relative z-10 rk-card w-full max-w-lg rounded-xl p-6 text-center sm:p-8 backdrop-blur-md bg-[#10121d]/92 border border-white/12 shadow-2xl shadow-black/80">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-amber-300/25 bg-amber-400/10 text-amber-300"><FiLock size={26} /></span>
      <h1 className="mt-4 text-xl font-black">{error ? 'Chapter belum dapat dibuka' : 'Chapter ini khusus premium'}</h1>
      <p className="mt-2.5 text-sm leading-6 text-white/65">Premium aktif dapat membaca selama masa lock. Setelah waktunya habis, chapter gratis untuk semua pengunjung.</p>
      {lockUntil > 0 && <><div className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white/5 px-4 py-2.5 font-mono text-base border border-white/10"><FiClock />{days} hari {hours} jam {minutes} menit</div><p className="mt-2.5 text-xs text-white/60">Dibuka {new Date(lockUntil).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB</p></>}
      {error && <p role="alert" className="mt-3 text-xs text-rose-300">{error}</p>}
      {seconds === 0 && !error && <p className="mt-3 text-xs text-white/60">Memeriksa akses terbaru...</p>}
      <div className="mt-6 flex flex-col gap-2.5">
        {!user && <button type="button" onClick={() => setShowLogin(true)} className="rk-btn-primary rounded-lg px-5 py-2.5 text-sm font-black">Login</button>}
        <Link href="/premium" className="rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-black text-black hover:bg-amber-300 transition-colors">{user ? 'Aktifkan Premium' : 'Lihat Premium'}</Link>
        <button type="button" onClick={() => void refresh()} className="text-xs font-semibold text-white/65 hover:text-white transition-colors py-1">Periksa akses lagi</button>
      </div>
    </section>
    {showLogin && !user && <LoginModal close={() => setShowLogin(false)} />}
  </main>;
}
