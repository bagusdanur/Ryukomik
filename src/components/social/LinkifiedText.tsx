"use client";

import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Render teks postingan/komentar dengan tautan interaktif ala X/Twitter:
 *  - [label](https://...) → tautan berlabel
 *  - https://...          → tautan otomatis
 *  - @username            → tautan ke profil publik /u/username
 *  - #hashtag             → filter tagar di /komunitas?tag=... (atau callback)
 */
const TOKEN_PATTERN =
  /(\[[^\]\n]{1,120}\]\((https?:\/\/[^\s)]+)\))|(https?:\/\/[^\s<>"']+)|((?:^|[\s(])@[a-zA-Z0-9._-]{2,32})|((?:^|[\s(])#[a-zA-Z0-9_]{2,40})/gi;

function trimTrailingPunctuation(value: string): string {
  return value.replace(/[.,!?;:)\]}]+$/, "");
}

export default function LinkifiedText({
  text,
  className,
  onHashtagClick,
}: {
  text: string;
  className?: string;
  onHashtagClick?: (tag: string) => void;
}) {
  if (!text) return null;

  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) nodes.push(text.slice(lastIndex, index));

    if (match[2]) {
      nodes.push(
        <a
          key={`a${key++}`}
          href={match[2]}
          target="_blank"
          rel="noopener noreferrer nofollow"
          onClick={(e) => e.stopPropagation()}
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
          onClick={(e) => e.stopPropagation()}
          className="break-all font-semibold text-[var(--accent-2)] underline underline-offset-2 hover:brightness-110"
        >
          {url}
        </a>,
      );
      if (tail) nodes.push(tail);
    } else if (match[4]) {
      const raw = match[4];
      const atIndex = raw.indexOf("@");
      const prefix = raw.slice(0, atIndex);
      const handleRaw = raw.slice(atIndex + 1);
      const handle = trimTrailingPunctuation(handleRaw);
      const tail = handleRaw.slice(handle.length);
      if (prefix) nodes.push(prefix);
      nodes.push(
        <Link
          key={`m${key++}`}
          href={`/u/${encodeURIComponent(handle)}`}
          onClick={(e) => e.stopPropagation()}
          className="font-semibold text-[var(--accent-2)] hover:underline"
        >
          @{handle}
        </Link>,
      );
      if (tail) nodes.push(tail);
    } else if (match[5]) {
      const raw = match[5];
      const hashIndex = raw.indexOf("#");
      const prefix = raw.slice(0, hashIndex);
      const tagRaw = raw.slice(hashIndex + 1);
      const tag = trimTrailingPunctuation(tagRaw);
      const tail = tagRaw.slice(tag.length);
      if (prefix) nodes.push(prefix);
      if (onHashtagClick) {
        nodes.push(
          <button
            key={`h${key++}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onHashtagClick(tag);
            }}
            className="inline font-semibold text-[var(--accent-2)] hover:underline"
          >
            #{tag}
          </button>,
        );
      } else {
        nodes.push(
          <Link
            key={`h${key++}`}
            href={`/komunitas?tag=${encodeURIComponent(tag)}`}
            onClick={(e) => e.stopPropagation()}
            className="font-semibold text-[var(--accent-2)] hover:underline"
          >
            #{tag}
          </Link>,
        );
      }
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
