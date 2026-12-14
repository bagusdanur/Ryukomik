"use client";

import { commentBubblePatternDataUri, type CommentBubbleStyle } from "@/lib/cosmetics";

/**
 * Dekorasi orisinal Gelembung Komentar (pola SVG + ornamen sudut khas tiap varian).
 * Berjalan di layer z-0 (pointer-events-none) sehingga bisa berdiri sendiri maupun
 * menyatu (blend) di atas GIF eksklusif Admin / Staff / VIP tanpa menutupi teks.
 */
export default function CommentBubbleDecor({
  bubble,
  roundedClass = "",
  compact = false,
}: {
  bubble: CommentBubbleStyle | null;
  roundedClass?: string;
  compact?: boolean;
}) {
  if (!bubble) return null;

  const pattern = commentBubblePatternDataUri(bubble);
  const stroke = bubble.accentLeft;
  const cornerSize = compact ? 18 : 26;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${roundedClass}`}
    >
      {/* Pola motif SVG ringan — dibatasi di sisi kanan agar area teks di kiri tetap bersih & tajam dibaca */}
      <div
        className="absolute inset-y-0 right-0 w-[44%] opacity-75"
        style={{
          backgroundImage: pattern.image,
          backgroundSize: pattern.size,
          WebkitMaskImage: "linear-gradient(to left, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)",
          maskImage: "linear-gradient(to left, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)",
        }}
      />

      {/* Ornamen sudut kanan-atas (berbeda per gaya gelembung) */}
      <svg
        width={cornerSize}
        height={cornerSize}
        viewBox="0 0 28 28"
        fill="none"
        className="absolute right-2 top-2 opacity-70"
      >
        {bubble.pattern === "screentone" && (
          <>
            <path d="M8 3H25V20" stroke={stroke} strokeWidth="1.6" />
            <rect x="20" y="6" width="3" height="3" fill={stroke} />
          </>
        )}
        {bubble.pattern === "speedlines" && (
          <>
            <path d="M6 3H25V12" stroke={stroke} strokeWidth="1.5" />
            <path d="M13 8L25 8M18 13L25 13" stroke={stroke} strokeWidth="1.2" />
          </>
        )}
        {bubble.pattern === "diamond" && (
          <>
            <polygon points="19,3 25,9 19,15 13,9" stroke={stroke} strokeWidth="1.4" />
            <polygon points="19,6.5 21.5,9 19,11.5 16.5,9" fill={stroke} />
          </>
        )}
        {bubble.pattern === "slash" && (
          <>
            <path d="M10 3L25 18" stroke={stroke} strokeWidth="2" />
            <path d="M17 3L25 11" stroke={stroke} strokeWidth="1.4" />
            <path d="M5 5L14 14" stroke={stroke} strokeWidth="1" opacity="0.6" />
          </>
        )}
        {bubble.pattern === "scales" && (
          <>
            <path d="M4 3H25V24" stroke={stroke} strokeWidth="1.5" />
            <path d="M9 7H21V19" stroke={stroke} strokeWidth="1" opacity="0.7" />
            <polygon points="21,4 24,7 21,10 18,7" fill={stroke} />
          </>
        )}
      </svg>

      {/* Ornamen sudut kanan-bawah */}
      <svg
        width={cornerSize}
        height={cornerSize}
        viewBox="0 0 28 28"
        fill="none"
        className="absolute bottom-2 right-2 opacity-55"
      >
        {bubble.pattern === "screentone" && (
          <path d="M8 25H25V8" stroke={stroke} strokeWidth="1.5" />
        )}
        {bubble.pattern === "speedlines" && (
          <>
            <path d="M6 25H25V16" stroke={stroke} strokeWidth="1.4" />
            <path d="M14 21H25" stroke={stroke} strokeWidth="1.1" />
          </>
        )}
        {bubble.pattern === "diamond" && (
          <path d="M10 25H25V10M18 21L21 18" stroke={stroke} strokeWidth="1.3" />
        )}
        {bubble.pattern === "slash" && (
          <>
            <path d="M12 25L25 12" stroke={stroke} strokeWidth="1.8" />
            <path d="M18 25L25 18" stroke={stroke} strokeWidth="1.2" />
          </>
        )}
        {bubble.pattern === "scales" && (
          <>
            <path d="M4 25H25V4" stroke={stroke} strokeWidth="1.5" />
            <path d="M10 21H21V10" stroke={stroke} strokeWidth="1" opacity="0.7" />
          </>
        )}
      </svg>
    </div>
  );
}
