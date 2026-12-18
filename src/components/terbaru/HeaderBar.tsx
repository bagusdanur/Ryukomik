"use client";
import { useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import type { SourceId } from "@/types/content";
import { useUserProfile } from "@/hooks/useUserProfile";
import SourcePicker from "@/components/SourcePicker";
import { SOURCE_MAP } from "@/config/sources";
import Button from "@/components/Button";

import {
  FaFilter,
  FaUserCircle,
  FaExchangeAlt,
  FaGlobeAsia,
  FaCheckCircle,
} from "react-icons/fa";
import { FiSearch } from "react-icons/fi";

interface HeaderBarProps {
  user: User | null;
  showFilter: boolean;
  setShowFilter: Dispatch<SetStateAction<boolean>>;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  setShowLogin: Dispatch<SetStateAction<boolean>>;
  children: ReactNode;
  source: SourceId;
  setSource: (source: SourceId) => void;
  setShowAgeModal: Dispatch<SetStateAction<boolean>>;
  isAdult: boolean;
  setTargetSource: Dispatch<SetStateAction<SourceId | null>>;
}

export default function HeaderBar({
  user,
  showFilter,
  setShowFilter,
  onSearch,
  setShowLogin,
  children, // notif dropdown masuk sini
  source,
  setSource,
  setShowAgeModal,
  isAdult,
  setTargetSource,
}: HeaderBarProps) {
  const [showSource, setShowSource] = useState(false);
  const router = useRouter();
  const { avatarUrl, displayName } = useUserProfile(user);

  return (
    <div className="rk-topbar fixed top-0 left-0 w-full z-[60]">
      <div className="max-w-screen-xl mx-auto px-3 sm:px-6 py-2.5 flex items-center gap-2 sm:gap-3">
        {/* BRAND */}
        <Link
          href="/"
          aria-label="Beranda Ryukomik"
          className="flex shrink-0 items-center gap-2 rounded-lg transition-opacity hover:opacity-90"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon-v3-48.png"
            alt="Ryukomik"
            width={32}
            height={32}
            className="h-8 w-8 rounded-lg border border-white/10 object-cover"
          />
          <span className="hidden text-[15px] font-black tracking-tight text-white sm:inline">
            Ryukomik
          </span>
        </Link>

        {/* SEARCH */}
        <form
          onSubmit={onSearch}
          className="rk-input flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-3"
        >
          <input
            name="search"
            type="text"
            placeholder="Cari komik..."
            className="bg-transparent outline-none text-sm text-white placeholder-white/50 flex-1 min-w-0"
          />

          <button
            type="button"
            onClick={() => setShowFilter(!showFilter)}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition ${
              showFilter
                ? "bg-[color:color-mix(in_srgb,var(--accent-2)_18%,transparent)] text-[var(--accent-2)]"
                : "text-white/60 hover:bg-white/[0.06] hover:text-white"
            }`}
            aria-label="Filter"
          >
            <FaFilter size={14} />
          </button>

          <button
            type="submit"
            className="text-cyan-200/75 hover:text-white shrink-0 transition"
            aria-label="Cari"
          >
            <FiSearch size={18} />
          </button>
        </form>

        <div className="relative">
          <Button
            variant="ghost"
            onClick={() => setShowSource(!showSource)}
            className="flex h-10 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-sm"
          >
            <FaExchangeAlt className="text-xs" />
            <span className="capitalize">{SOURCE_MAP[source] || "1"}</span>
          </Button>

          {showSource && (
            <>
              <div
                className="fixed inset-0 z-[60] bg-black/60 md:bg-transparent"
                onClick={() => setShowSource(false)}
              />
              <SourcePicker
                source={source}
                onSelect={(id) => {
                  setSource(id as SourceId);
                  setShowSource(false);
                }}
                onAdultGate={(id) => {
                  setShowSource(false);
                  if (!isAdult) {
                    setShowAgeModal(true);
                    setTargetSource(id as SourceId);
                    return;
                  }
                  if (!user) {
                    setShowLogin(true);
                    return;
                  }
                  setSource(id as SourceId);
                  setShowSource(false);
                }}
              />
            </>
          )}
        </div>

        {/* 🔔 NOTIFICATION (DARI CHILDREN) */}
        {children}

        {/* USER (TIDAK DIUBAH SAMA SEKALI) */}
        <div className="shrink-0 flex justify-center items-center">
          {!user ? (
            <button
              onClick={() => setShowLogin(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 transition hover:bg-white/10"
              aria-label="Login"
            >
              <FaUserCircle className="text-white/80 hover:text-cyan-200 transition" size={32} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => router.push("/setting")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 transition hover:bg-white/10"
              aria-label="Buka setting akun"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-full border border-white/20 object-cover"
                  alt={displayName}
                />
              ) : (
                <FaUserCircle
                  className="text-white/80 hover:text-[var(--accent-2)] transition"
                  size={32}
                />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
