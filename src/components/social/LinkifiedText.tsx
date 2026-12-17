"use client";

/**
 * Render teks postingan/komentar dengan tautan yang bisa ditekan.
 *
 * Mendukung dua bentuk:
 *  - URL langsung: https://chat.whatsapp.com/...  → otomatis jadi tautan
 *  - Label khusus: [Gabung Discord](https://discord.gg/xxxx)
 *
 * Hanya http/https yang dijadikan tautan (javascript:/data: diabaikan), dan
 * rel="noopener noreferrer nofollow" dipasang supaya tautan buatan user tidak
 * membuka celah tab-nabbing atau warisan SEO.
 */
const URL_PATTERN =
  /(\[[^\]\n]{1,120}\]\((https?:\/\/[^\s)]+)\))|(https?:\/\/[^\s<>"']+)/gi;

function trimTrailingPunctuation(value: string): string {
  return value.replace(/[.,!?;:)\]}]+$/, "");
}

export default function LinkifiedText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  if (!text) return null;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  for (const match of text.matchAll(URL_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) nodes.push(text.slice(lastIndex, index));

    if (match[2]) {
      // Bentuk [label](url)
      nodes.push(
        <a
          key={`a${key++}`}
          href={match[2]}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="break-all font-semibold text-[var(--accent-2)] underline underline-offset-2 hover:brightness-110"
        >
          {match[1]?.slice(1, match[1].lastIndexOf("]")) || match[2]}
        </a>,
      );
    } else if (match[3]) {
      const raw = match[3];
      const url = trimTrailingPunctuation(raw);
      const tail = raw.slice(url.length);
      nodes.push(
        <a
          key={`a${key++}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="break-all font-semibold text-[var(--accent-2)] underline underline-offset-2 hover:brightness-110"
        >
          {url}
        </a>,
      );
      if (tail) nodes.push(tail);
    }

    lastIndex = index + match[0].length;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));

  return (
    <p className={className}>
      {nodes.map((node, i) =>
        typeof node === "string" ? <span key={`t${i}`}>{node}</span> : node,
      )}
    </p>
  );
}
