"use client";

import { useEffect, useState } from "react";
import { Radio, ArrowUpRight } from "lucide-react";
import type { NexisArticle } from "@/types/nexis";

interface SpellTypewriterTickerProps {
  articles: NexisArticle[];
  onSelectArticle: (article: NexisArticle) => void;
}

/**
 * Spell UI Live Trending Typewriter Bar — cycles curated headlines character-by-character
 * with an interactive publisher link and story inspection trigger.
 */
export function SpellTypewriterTicker({
  articles,
  onSelectArticle,
}: SpellTypewriterTickerProps) {
  const items = articles.slice(0, 6);
  const [index, setIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [paused, setPaused] = useState(false);

  const active = items[index];
  const fullText = active ? `[${active.publisher_name}] ${active.title}` : "";

  useEffect(() => {
    if (!active || paused) return;
    let timer: ReturnType<typeof setTimeout>;

    if (!isDeleting) {
      if (charCount < fullText.length) {
        timer = setTimeout(() => setCharCount((c) => c + 1), 26);
      } else {
        timer = setTimeout(() => setIsDeleting(true), 2400);
      }
    } else if (charCount > 0) {
      timer = setTimeout(() => setCharCount((c) => Math.max(0, c - 2)), 14);
    } else {
      timer = setTimeout(() => {
        setIsDeleting(false);
        setIndex((prev) => (prev + 1) % items.length);
      }, 120);
    }

    return () => clearTimeout(timer);
  }, [active, charCount, fullText.length, isDeleting, items.length, paused]);

  if (!active) return null;

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white/90 px-3.5 py-2 text-xs shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/75"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-orange-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-orange-600 uppercase dark:text-orange-400">
          <Radio className="size-3 animate-pulse" />
          Live Wire
        </span>

        <button
          type="button"
          onClick={() => onSelectArticle(active)}
          className="min-w-0 flex-1 truncate text-left font-mono text-xs text-zinc-800 transition hover:text-orange-600 dark:text-zinc-200 dark:hover:text-orange-400"
          title={fullText}
        >
          <span>{fullText.slice(0, charCount)}</span>
          <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse bg-orange-500 align-baseline" />
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
        <span>
          {index + 1}/{items.length}
        </span>
        <a
          href={active.canonical_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition hover:border-orange-500/50 hover:text-orange-600 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-orange-400"
        >
          Source <ArrowUpRight className="size-3" />
        </a>
      </div>
    </div>
  );
}
