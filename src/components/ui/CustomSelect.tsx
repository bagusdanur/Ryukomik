"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiCheck, FiChevronDown, FiSearch, FiX } from "react-icons/fi";

export type CustomSelectOption = {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  image?: string | null;
  dotColor?: string;
};

type CustomSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  size?: "xs" | "sm" | "md";
  className?: string;
  buttonClassName?: string;
  align?: "left" | "right";
  ariaLabel?: string;
  emptyText?: string;
};

type MenuCoords = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUp: boolean;
};

export default function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Pilih opsi…",
  searchable,
  searchPlaceholder = "Cari…",
  disabled = false,
  size = "md",
  className = "",
  buttonClassName = "",
  align = "left",
  ariaLabel,
  emptyText = "Tidak ada pilihan yang cocok.",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [mounted, setMounted] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isSearchable = searchable ?? options.length >= 8;

  const selected = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.description && o.description.toLowerCase().includes(q)) ||
        (o.badge && o.badge.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 6;
    const desiredWidth = Math.min(Math.max(rect.width, 200), vw - 16);
    let left = align === "right" ? rect.right - desiredWidth : rect.left;
    if (left + desiredWidth > vw - 8) left = vw - desiredWidth - 8;
    if (left < 8) left = 8;

    const spaceBelow = vh - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(160, Math.min(320, openUp ? spaceAbove : spaceBelow));
    const top = openUp ? rect.top - gap : rect.bottom + gap;

    setCoords({ top, left, width: desiredWidth, maxHeight, openUp });
  }, [align]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(-1);
      return;
    }
    updatePosition();
    const idx = filtered.findIndex((o) => o.value === value);
    setActiveIndex(idx >= 0 ? idx : 0);

    if (isSearchable && window.innerWidth >= 640) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [open, updatePosition, isSearchable]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onResizeOrScroll = () => updatePosition();
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev + 1) % filtered.length : -1,
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : -1,
        );
      } else if (e.key === "Enter" && activeIndex >= 0 && filtered[activeIndex]) {
        e.preventDefault();
        onChange(filtered[activeIndex].value);
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("resize", onResizeOrScroll);
    window.addEventListener("scroll", onResizeOrScroll, true);
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", onResizeOrScroll);
      window.removeEventListener("scroll", onResizeOrScroll, true);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, updatePosition, filtered, activeIndex, onChange]);

  // Keep active keyboard-focused item visible
  useEffect(() => {
    if (!open || activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.children[activeIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const sizeClass =
    size === "xs"
      ? "min-h-[32px] px-2.5 py-1 text-[11px] rounded-lg"
      : size === "sm"
        ? "min-h-[36px] px-3 py-2 text-xs rounded-xl"
        : "min-h-[40px] px-3.5 py-2.5 text-[13px] rounded-xl";

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 border text-left transition-colors duration-150 focus:outline-none disabled:cursor-not-allowed disabled:opacity-45 ${sizeClass} ${
          open
            ? "border-[var(--accent-2)]/60 bg-[var(--surface-1)] text-white shadow-[0_0_0_3px_rgba(56,189,248,0.12)]"
            : "border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--foreground)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-1)]"
        } ${buttonClassName}`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {selected?.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={selected.image}
              alt=""
              className="h-5 w-4 shrink-0 rounded border border-white/10 object-cover"
            />
          )}
          {selected?.dotColor && (
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: selected.dotColor }}
            />
          )}
          <span
            className={`truncate font-semibold ${
              selected ? "text-[var(--foreground)]" : "text-[var(--muted-soft)]"
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
          {selected?.badge && (
            <span className="shrink-0 rounded bg-white/[0.08] px-1.5 py-0.5 text-[9.5px] font-bold text-white/65">
              {selected.badge}
            </span>
          )}
        </span>

        <FiChevronDown
          size={size === "xs" ? 13 : 15}
          className={`shrink-0 text-white/45 transition-transform duration-150 ${
            open ? "rotate-180 text-[var(--accent-2)]" : ""
          }`}
        />
      </button>

      {open &&
        mounted &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              left: coords.left,
              top: coords.openUp ? undefined : coords.top,
              bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
              width: coords.width,
              zIndex: 140,
            }}
            className="overflow-hidden rounded-xl border border-white/[0.13] bg-[#121218]/98 shadow-[0_20px_60px_rgba(0,0,0,0.8)] backdrop-blur-xl"
          >
            {isSearchable && (
              <div className="border-b border-white/[0.08] bg-[#0c0c11]/90 p-2">
                <div className="relative flex items-center">
                  <FiSearch
                    size={13}
                    className="pointer-events-none absolute left-2.5 text-white/40"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setActiveIndex(0);
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] py-1.5 pl-8 pr-7 text-xs font-medium text-white placeholder:text-white/35 focus:border-[var(--accent-2)]/50 focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        searchInputRef.current?.focus();
                      }}
                      className="absolute right-2 text-white/40 hover:text-white"
                      aria-label="Hapus pencarian"
                    >
                      <FiX size={13} />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div
              ref={listRef}
              style={{ maxHeight: coords.maxHeight }}
              className="overflow-y-auto p-1.5 scrollbar-thin scrollbar-thumb-white/15 scrollbar-track-transparent"
            >
              {filtered.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-white/40">
                  {emptyText}
                </p>
              ) : (
                filtered.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        isSelected
                          ? "bg-[var(--accent-2)]/15 text-white"
                          : isHighlighted
                            ? "bg-white/[0.07] text-white"
                            : "text-white/75 hover:bg-white/[0.05] hover:text-white"
                      }`}
                    >
                      {opt.image !== undefined && (
                        opt.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={opt.image}
                            alt=""
                            loading="lazy"
                            className="h-10 w-7 shrink-0 rounded border border-white/10 object-cover"
                          />
                        ) : (
                          <span className="flex h-10 w-7 shrink-0 items-center justify-center rounded border border-white/10 bg-white/[0.05] text-[9px] font-black text-white/30">
                            RK
                          </span>
                        )
                      )}

                      {opt.dotColor && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: opt.dotColor }}
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`line-clamp-2 text-xs leading-snug ${
                              isSelected ? "font-bold text-white" : "font-semibold"
                            }`}
                          >
                            {opt.label}
                          </span>
                          {opt.badge && (
                            <span className="shrink-0 rounded bg-white/[0.08] px-1.5 py-0.5 text-[9.5px] font-bold text-white/65">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.description && (
                          <p className="mt-0.5 truncate text-[10.5px] text-white/45">
                            {opt.description}
                          </p>
                        )}
                      </div>

                      {isSelected && (
                        <FiCheck
                          size={14}
                          className="shrink-0 text-[var(--accent-2)]"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
