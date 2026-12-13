"use client";

/** Ikon Shards datar (SVG tajam di semua ukuran, tanpa gradient/glow). */
export default function ShardIcon({ size = 14, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={`inline-block shrink-0 ${className}`}
    >
      <path
        d="M12 2L20 12L12 22L4 12L12 2Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 6.5L15.8 12L12 17.5L8.2 12L12 6.5Z" fill="currentColor" />
    </svg>
  );
}
