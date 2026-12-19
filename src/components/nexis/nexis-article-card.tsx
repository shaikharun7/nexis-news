"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Clock, DatabaseZap, Sparkles } from "lucide-react";
import {
  CardBody,
  CardContainer,
  CardItem,
} from "@/components/aceternity/3d-card";
import { CardSpotlight } from "@/components/aceternity/card-spotlight";
import { GlowingEffect } from "@/components/aceternity/glowing-effect";
import { BlurReveal } from "@/components/spell/blur-reveal";
import { HighlightedText } from "@/components/spell/highlighted-text";
import { CraftworkBadge } from "@/components/craftwork/craftwork-ui";
import { cn, formatIstTimestamp } from "@/lib/utils";
import type { NexisArticle } from "@/types/nexis";

interface NexisArticleCardProps {
  article: NexisArticle;
  viewMode: "grid" | "list";
  featured?: boolean;
  hasCluster?: boolean;
  onSelect: (article: NexisArticle) => void;
}

/**
 * Combines all 4 UI systems on every article card:
 * - Aceternity UI: 3D Card hover tilt (featured/grid) + GlowingEffect + CardSpotlight
 * - Spell UI: BlurReveal headline + HighlightedText for India-impact cue
 * - Craftwork: Crisp badge hierarchy, hairline borders, and monospace timestamp ledger
 * - SmoothUI: Spring layout morphing between Bento Grid and List view
 */
export function NexisArticleCard({
  article,
  viewMode,
  featured = false,
  hasCluster = false,
  onSelect,
}: NexisArticleCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const isHighImpact = article.india_impact_score >= 85;

  const normTitle = article.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const normExcerpt = article.excerpt.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const excerptRepeatsTitle = !normExcerpt || normExcerpt === normTitle || normExcerpt.startsWith(normTitle);
  const meaningfulAiSummary =
    article.ai_summary &&
    !/\bcovers\s+["“]|^Reported by\s+/i.test(article.ai_summary)
      ? article.ai_summary
      : null;
  const cardExcerpt = !excerptRepeatsTitle
    ? article.excerpt
    : meaningfulAiSummary ??
      `${article.publisher_name} (${article.category}) — select card to load direct publisher summary, key facts, and background timeline.`;
  const cleanCardImpact = article.ai_india_impact_analysis
    ?.replace(/\s*(?:Open the brief to fetch source details and background context\.?|Click anywhere on this card to inspect timeline context and sources\.?)/gi, "")
    .trim();

  const cardInner = (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(article)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(article);
        }
      }}
      className="group/card relative flex h-full cursor-pointer flex-col justify-between gap-3 text-left focus:outline-none"
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <CraftworkBadge
              variant={article.region_scope === "india" ? "india" : "global"}
            >
              {article.region_scope === "india"
                ? "India First"
                : "Global → India"}
            </CraftworkBadge>
            <CraftworkBadge variant="neutral">{article.category}</CraftworkBadge>
            {hasCluster ? (
              <CraftworkBadge variant="clustered">Clustered</CraftworkBadge>
            ) : null}
          </div>

          <span
            className={cn(
              "rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold",
              isHighImpact
                ? "border-orange-500/40 bg-orange-500/15 text-orange-700 dark:text-orange-300"
                : "border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            )}
          >
            IMPACT {article.india_impact_score}
          </span>
        </div>

        <div>
          {featured ? (
            <BlurReveal
              as="h3"
              speedReveal={2.8}
              className="text-lg font-bold leading-snug text-zinc-950 transition-colors group-hover/card:text-orange-600 dark:text-zinc-50 dark:group-hover/card:text-orange-400 sm:text-xl"
            >
              {article.title}
            </BlurReveal>
          ) : (
            <h3 className="text-base font-bold leading-snug text-zinc-950 transition-colors group-hover/card:text-orange-600 dark:text-zinc-50 dark:group-hover/card:text-orange-400">
              {article.title}
            </h3>
          )}
        </div>

        <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-sm">
          {cardExcerpt}
        </p>

        {cleanCardImpact ? (
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/90 p-2.5 text-[11px] leading-relaxed text-zinc-700 transition-colors group-hover/card:border-orange-500/40 dark:border-zinc-800/80 dark:bg-zinc-900/70 dark:text-zinc-300">
            <span className="mr-1.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-orange-600 uppercase dark:text-orange-400">
              <Sparkles className="size-3" />
              {featured ? (
                <HighlightedText from="left">AI India Brief</HighlightedText>
              ) : (
                "AI India Brief"
              )}
            </span>
            <span className="line-clamp-2">{cleanCardImpact}</span>
          </div>
        ) : null}
      </div>

      {/* Mandatory separate Published vs Collected timestamps + Canonical Publisher Attribution */}
      <div className="space-y-2 border-t border-zinc-200/80 pt-2.5 dark:border-zinc-800/80">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1" title="Original publication timestamp">
            <Clock className="size-3 text-orange-500" />
            Pub: {formatIstTimestamp(article.published_at)}
          </span>
          <span className="inline-flex items-center gap-1" title="Ingestion collection timestamp">
            <DatabaseZap className="size-3 text-emerald-500" />
            Col: {formatIstTimestamp(article.collected_at)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-orange-600 group-hover/card:underline dark:text-orange-400">
            Inspect AI Brief & Citations →
          </span>

          <a
            href={article.canonical_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-700 transition hover:border-orange-500/40 hover:text-orange-600 dark:border-zinc-800 dark:text-zinc-300 dark:hover:text-orange-400"
          >
            <span>{article.publisher_name}</span>
            <ArrowUpRight className="size-3" />
          </a>
        </div>
      </div>
    </div>
  );

  if (viewMode === "list") {
    return (
      <motion.article
        layout
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { type: "spring", duration: 0.3, bounce: 0.08 }
        }
        className="relative rounded-2xl border border-zinc-200 bg-white/95 p-4 transition hover:border-orange-500/40 dark:border-zinc-800 dark:bg-zinc-950/90"
      >
        {isHighImpact ? (
          <GlowingEffect
            spread={32}
            glow
            disabled={false}
            proximity={48}
            inactiveZone={0.2}
            borderWidth={1.5}
          />
        ) : null}
        <div className="relative z-10">{cardInner}</div>
      </motion.article>
    );
  }

  return (
    <motion.article
      layout
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { type: "spring", duration: 0.32, bounce: 0.08 }
      }
      className={cn("relative h-full", featured ? "md:col-span-2" : "")}
    >
      <CardContainer containerClassName="py-0 h-full w-full" className="h-full w-full">
        <CardBody className="relative h-full w-full">
          {isHighImpact ? (
            <GlowingEffect
              spread={38}
              glow
              disabled={false}
              proximity={56}
              inactiveZone={0.18}
              borderWidth={1.5}
            />
          ) : null}
          <CardSpotlight className="h-full w-full">
            <CardItem translateZ={featured ? 18 : 10} className="h-full w-full">
              {cardInner}
            </CardItem>
          </CardSpotlight>
        </CardBody>
      </CardContainer>
    </motion.article>
  );
}
