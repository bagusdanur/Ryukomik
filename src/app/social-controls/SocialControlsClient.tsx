"use client";

import UserAvatar from "@/components/UserAvatar";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiBell, FiSlash, FiVolumeX } from "react-icons/fi";
import { socialFetch } from "@/lib/social/client";

type Person = { id: string; username: string; avatar_url?: string | null;
  avatar_border?: string | null; bio?: string | null };
type Preferences = { follows: boolean; likes: boolean; replies: boolean; mentions: boolean; collections: boolean };
const labels: Record<keyof Preferences, string> = { follows: "Pengikut baru", likes: "Like posting", replies: "Balasan", mentions: "Mention", collections: "Aktivitas koleksi" };

export default function SocialControlsClient() {
  const [kind, setKind] = useState<"block" | "mute">("block");
  const [items, setItems] = useState<Person[]>([]);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    const [relations, prefs] = await Promise.all([
      socialFetch<{ items: Person[] }>(`/api/social/relationships?kind=${kind}`),
      socialFetch<{ preferences: Preferences }>("/api/social/preferences"),
    ]);
    setItems(relations.items); setPreferences(prefs.preferences);
  }, [kind]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);
  async function remove(person: Person) {
    await socialFetch("/api/social/relationships", { method: "DELETE", body: JSON.stringify({ kind, targetUserId: person.id }) });
    setItems((current) => current.filter((item) => item.id !== person.id)); setMessage(`@${person.username} sudah dipulihkan.`);
  }
  async function toggle(key: keyof Preferences) {
    if (!preferences) return;
    const next = { ...preferences, [key]: !preferences[key] };
    setPreferences(next);
    try { await socialFetch("/api/social/preferences", { method: "PATCH", body: JSON.stringify(next) }); }
    catch { setPreferences(preferences); }
  }
  return <div className="mt-6 space-y-6">
    {message && <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-3 text-xs text-white/90">{message}</div>}
    <section className="rk-card-soft overflow-hidden rounded-2xl"><div className="flex items-center gap-2 border-b border-[var(--line-soft)] p-4"><FiBell className="text-[var(--accent-2)]"/><h2 className="font-black">Preferensi notifikasi</h2></div><div className="divide-y divide-white/[0.06]">{preferences && (Object.keys(labels) as Array<keyof Preferences>).map((key) => <button key={key} onClick={() => toggle(key)} className="flex w-full items-center justify-between px-4 py-3 text-left text-sm"><span>{labels[key]}</span><span className={`h-6 w-11 rounded-full p-1 transition ${preferences[key] ? "bg-[var(--accent)]" : "bg-white/10"}`}><span className={`block h-4 w-4 rounded-full transition ${preferences[key] ? "translate-x-5 bg-[var(--accent-fg,#ffffff)]" : "bg-white"}`}/></span></button>)}</div></section>
    <section className="rk-card-soft overflow-hidden rounded-2xl"><div className="grid grid-cols-2 border-b border-[var(--line-soft)]">{(["block", "mute"] as const).map((tab) => <button key={tab} onClick={() => setKind(tab)} className={`flex items-center justify-center gap-2 py-3 text-sm font-black transition ${kind === tab ? "bg-[var(--accent)]/12 text-[var(--accent-2)] border-b-2 border-[var(--accent)]" : "text-white/45 hover:text-white/75"}`}>{tab === "block" ? <FiSlash/> : <FiVolumeX/>}{tab === "block" ? "Diblokir" : "Dibisukan"}</button>)}</div><div className="divide-y divide-white/[0.06]">{items.map((person) => <div key={person.id} className="flex items-center gap-3 p-4"><Link href={`/u/${encodeURIComponent(person.username)}`} className="shrink-0"><UserAvatar src={person.avatar_url} name={person.username} size={44} border={person.avatar_border} /></Link><div className="min-w-0 flex-1"><Link href={`/u/${encodeURIComponent(person.username)}`} className="font-black hover:text-[var(--accent-2)]">@{person.username}</Link><p className="truncate text-xs text-white/40">{person.bio || "Pengguna Ryukomik"}</p></div><button onClick={() => remove(person)} className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold text-white/75 hover:text-white">Pulihkan</button></div>)}{!items.length && <p className="p-8 text-center text-sm text-white/35">Daftar masih kosong.</p>}</div></section>
  </div>;
}
