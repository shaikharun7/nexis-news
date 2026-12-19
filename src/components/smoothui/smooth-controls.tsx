"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Clock,
  DatabaseZap,
  History,
  LayoutGrid,
  List,
  Loader2,
  Moon,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import MorphToggle from "@/components/smoothui/morph-toggle";
import AICitation from "@/components/smoothui/ai-citation";
import { BlurReveal } from "@/components/spell/blur-reveal";
import { HighlightedText } from "@/components/spell/highlighted-text";
import { WordsStagger } from "@/components/spell/words-stagger";
import { CraftworkBadge } from "@/components/craftwork/craftwork-ui";
import { cn, formatIstTimestamp } from "@/lib/utils";
import type { NexisArticle, NexisCluster, StoryPastContext } from "@/types/nexis";

/**
 * SmoothUI Accessible Animated Theme Toggle using @smoothui/morph-toggle
 */
export function SmoothThemeToggle({
  isDark,
  onToggle,
}: {
  isDark: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/90 px-2.5 py-1 dark:border-zinc-800 dark:bg-zinc-900/90">
      <Sun className="size-3.5 text-amber-500" aria-hidden="true" />
      <MorphToggle
        checked={isDark}
        onChange={onToggle}
        variant="morph"
        size="sm"
        label="Toggle dark or light color mode"
      />
      <Moon className="size-3.5 text-sky-400" aria-hidden="true" />
    </div>
  );
}

/**
 * SmoothUI Spring LayoutId Tab Bar — fluid transitions between feed, impact, clusters, and search.
 */
export function SmoothNavTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
}: {
  tabs: ReadonlyArray<{ id: T; label: string; count?: number }>;
  activeTab: T;
  onChange: (id: T) => void;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label="Workspace views"
      className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-900/80"
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              active
                ? "text-zinc-950 dark:text-white"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            )}
          >
            {active ? (
              <motion.span
                layoutId="nexis-active-tab-pill"
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: "spring", duration: 0.28, bounce: 0.12 }
                }
                className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-zinc-800"
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <span>{tab.label}</span>
              {typeof tab.count === "number" ? (
                <span className="rounded bg-zinc-200/80 px-1.5 py-0.2 font-mono text-[10px] text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                  {tab.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * SmoothUI Grid vs List Morph Switcher
 */
export function SmoothViewModeSwitch({
  viewMode,
  onChange,
}: {
  viewMode: "grid" | "list";
  onChange: (mode: "grid" | "list") => void;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-900/80">
      {(
        [
          { id: "grid", label: "3D Bento", icon: LayoutGrid },
          { id: "list", label: "List", icon: List },
        ] as const
      ).map((opt) => {
        const active = viewMode === opt.id;
        const Icon = opt.icon;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-label={`Switch to ${opt.label} view`}
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium",
              active
                ? "text-zinc-950 dark:text-white"
                : "text-zinc-600 dark:text-zinc-400"
            )}
          >
            {active ? (
              <motion.span
                layoutId="nexis-view-mode-pill"
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: "spring", duration: 0.25, bounce: 0.08 }
                }
                className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-zinc-800"
              />
            ) : null}
            <Icon className="relative z-10 size-3.5" />
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * SmoothUI Modal Intelligence Drawer — displays dual timestamps (Published vs Collected),
 * Spell UI dynamic text reveals, SmoothUI hover citations, and explicit AI attribution.
 */
export function SmoothArticleDrawer({
  article,
  cluster,
  onClose,
}: {
  article: NexisArticle | null;
  cluster: NexisCluster | null;
  onClose: () => void;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [pastContext, setPastContext] = useState<StoryPastContext | null>(null);
  const [loadingPast, setLoadingPast] = useState(false);
  const [pastExpanded, setPastExpanded] = useState(true);

  const effectiveUrl = pastContext?.resolvedSourceUrl || article?.canonical_url || "";
  const effectiveDomain = extractHostname(effectiveUrl) ?? article?.publisher_domain ?? "";
  const displayExcerpt = article
    ? deriveDisplayExcerpt(article, pastContext?.sourceSummary)
    : "";
  const displaySummary = article
    ? deriveDisplaySummary(article, pastContext?.sourceSummary)
    : "";
  const displayImpact = article
    ? cleanImpactAssessment(article, pastContext?.sourceSummary)
    : null;
  const displayTakeaways = article
    ? mergeTakeaways(article.ai_key_takeaways, pastContext?.sourceHighlights)
    : [];

  useEffect(() => {
    if (!article) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [article, onClose]);

  useEffect(() => {
    if (!article) {
      setPastContext(null);
      setLoadingPast(false);
      return;
    }

    const controller = new AbortController();
    setPastContext(null);
    setLoadingPast(true);
    setPastExpanded(true);

    fetch("/api/article-context", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        id: article.id,
        cluster_id: article.cluster_id,
        canonical_url: article.canonical_url,
        publisher_domain: article.publisher_domain,
        title: article.title,
        excerpt: article.excerpt,
        publisher_name: article.publisher_name,
        published_at: article.published_at,
        ai_summary: article.ai_summary,
      }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as StoryPastContext;
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setPastContext(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setPastContext(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingPast(false);
        }
      });

    return () => controller.abort();
  }, [article]);

  return (
    <AnimatePresence>
      {article ? (
        <motion.div
          key="nexis-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <motion.div
            key={`nexis-modal-${article.id}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="nexis-modal-title"
            initial={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.96, y: 16 }
            }
            animate={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 12 }
            }
            transition={{ type: "spring", duration: 0.28, bounce: 0.08 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <CraftworkBadge
                  variant={
                    article.region_scope === "india" ? "india" : "global"
                  }
                >
                  {article.region_scope === "india"
                    ? "India First"
                    : "Global → India Impact"}
                </CraftworkBadge>
                <CraftworkBadge variant="verified">
                  {article.publisher_name}
                </CraftworkBadge>
                <CraftworkBadge variant="ai">
                  Impact {article.india_impact_score}/100 · {article.india_impact_label}
                </CraftworkBadge>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close briefing drawer"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:hover:bg-zinc-900 dark:hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>

            <div id="nexis-modal-title">
              <BlurReveal
                as="h2"
                speedReveal={2.4}
                className="text-xl font-bold leading-snug text-zinc-950 dark:text-zinc-50 sm:text-2xl"
              >
                {article.title}
              </BlurReveal>
            </div>

            {/* Separate Publication Time vs Collection Time (Mandatory Product Requirement) */}
            <div className="mt-4 grid gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-900/70 sm:grid-cols-2">
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <Clock className="size-3.5 text-orange-500" />
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400">Published: </span>
                  <span className="font-semibold">
                    {formatIstTimestamp(article.published_at)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <DatabaseZap className="size-3.5 text-emerald-500" />
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400">Collected: </span>
                  <span className="font-semibold">
                    {formatRelativeTimestampLabel(article.collected_at)}
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {displayExcerpt ? (
                displayExcerpt
              ) : loadingPast ? (
                <span className="inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <Loader2 className="size-3.5 animate-spin text-orange-500" />
                  <span>
                    Retrieving direct summary from {article.publisher_name}...
                  </span>
                </span>
              ) : (
                article.excerpt
              )}
            </p>

            {/* AI-Generated Brief & India Impact with Spell UI + SmoothUI Citations */}
            <div className="mt-5 rounded-2xl border border-orange-500/25 bg-orange-500/[0.04] p-4 dark:bg-orange-500/[0.06]">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-orange-700 uppercase dark:text-orange-300">
                  <Sparkles className="size-3.5" />
                  <HighlightedText from="left" delay={0.1}>
                    AI-Generated India Impact Brief
                  </HighlightedText>
                </span>
                <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  Model: {article.ai_model ?? "Nexis Metadata Brief"}
                </span>
              </div>

              {loadingPast ? (
                <div className="mb-2.5 flex items-center gap-2 rounded-lg border border-orange-500/15 bg-white/60 px-2.5 py-1.5 text-xs text-zinc-600 dark:bg-zinc-900/50 dark:text-zinc-300">
                  <Loader2 className="size-3.5 animate-spin text-orange-500" />
                  <span>
                    Fetching live source details, highlights &amp; background from {article.publisher_name}...
                  </span>
                </div>
              ) : null}

              {displaySummary && !(loadingPast && isSyntheticSummaryStub(displaySummary, article.publisher_name)) ? (
                <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {displaySummary}{" "}
                  <AICitation
                    label={1}
                    title={article.publisher_name}
                    description={displayExcerpt || article.excerpt}
                    url={effectiveUrl}
                  />
                </p>
              ) : null}

              {displayImpact && !(loadingPast && !displayExcerpt) ? (
                <div className="mt-3 rounded-xl border border-zinc-200/80 bg-white/80 p-3 text-xs leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300">
                  <strong className="font-semibold text-zinc-950 dark:text-white">
                    India Impact Assessment:{" "}
                  </strong>
                  {displayImpact}
                </div>
              ) : null}

              {displayTakeaways.length > 0 && !(loadingPast && !displayExcerpt) ? (
                <div className="mt-3 space-y-2">
                  <div className="font-mono text-[10px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                    Key Takeaways
                  </div>
                  <ul className="space-y-1.5">
                    {displayTakeaways.map((point, idx) => (
                      <li
                        key={`${article.id}-takeaway-${idx}`}
                        className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300"
                      >
                        <span className="mt-1 size-1.5 shrink-0 rounded-full bg-orange-500" />
                        <WordsStagger stagger={0.03} speed={0.28}>
                          {point}
                        </WordsStagger>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {pastContext?.entityContext ? (
                <div className="mt-4 rounded-xl border border-zinc-200/90 bg-white/80 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-zinc-700 uppercase dark:text-zinc-300">
                      <BookOpen className="size-3.5 text-orange-500" />
                      <span>
                        Topic / Entity Reference · {pastContext.entityContext.title}
                      </span>
                    </span>
                    <a
                      href={pastContext.entityContext.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-mono text-[10px] text-orange-600 underline hover:text-orange-500 dark:text-orange-400"
                    >
                      Wikipedia Reference
                      <ArrowUpRight className="size-2.5" />
                    </a>
                  </div>
                  {pastContext.entityContext.description ? (
                    <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                      {pastContext.entityContext.description}
                    </p>
                  ) : null}
                  <p className="mt-1 leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {pastContext.entityContext.extract}
                  </p>
                </div>
              ) : null}

              {/* Strictly Story-Specific Past Background & Chronology (loaded inside AI section only) */}
              <div className="mt-4 rounded-xl border border-orange-500/20 bg-white/75 p-3 dark:border-orange-500/20 dark:bg-zinc-900/60">
                <button
                  type="button"
                  onClick={() => setPastExpanded((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-orange-700 uppercase dark:text-orange-300">
                    <History className="size-3.5" />
                    <span>
                      Past Background &amp; Story Timeline
                      {pastContext ? ` (${pastContext.matchedCount} related earlier)` : ""}
                    </span>
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-3.5 text-zinc-500 transition-transform",
                      pastExpanded ? "rotate-180" : ""
                    )}
                  />
                </button>

                {pastExpanded ? (
                  <div className="mt-2.5 space-y-2.5">
                    {loadingPast ? (
                      <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <Loader2 className="size-3.5 animate-spin text-orange-500" />
                        <span>Retrieving verified past coverage related to this headline...</span>
                      </div>
                    ) : pastContext ? (
                      <>
                        <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {pastContext.backgroundSummary}
                        </p>

                        {pastContext.timeline.length > 0 ? (
                          <ol className="space-y-2 border-l-2 border-orange-500/35 pl-3">
                            {pastContext.timeline.map((step, idx) => (
                              <li key={`${step.url}-${idx}`} className="text-xs">
                                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                                  <span
                                    className={cn(
                                      "font-semibold",
                                      step.isCurrent
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : "text-orange-600 dark:text-orange-400"
                                    )}
                                  >
                                    {formatIstTimestamp(step.timestamp)}
                                  </span>
                                  <span className="rounded bg-zinc-100 px-1.5 py-0.2 dark:bg-zinc-800">
                                    {step.isCurrent ? "Current Headline" : "Earlier Coverage"}
                                  </span>
                                  <a
                                    href={step.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-zinc-600 underline hover:text-orange-600 dark:text-zinc-300"
                                  >
                                    {step.publisher}
                                    <ArrowUpRight className="size-2.5" />
                                  </a>
                                </div>
                                <p className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                                  {step.title}
                                </p>
                              </li>
                            ))}
                          </ol>
                        ) : null}
                      </>
                    ) : (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Past context lookup unavailable for this item right now.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>

              <p className="mt-3 border-t border-orange-500/15 pt-2 text-[10px] text-zinc-500 dark:text-zinc-400">
                Disclaimer: AI summaries and past context links are synthesized strictly from
                matched publisher metadata and excerpts. Uncertain outcomes are stated probabilistically.
              </p>
            </div>

            {cluster ? (
              <div className="mt-4 rounded-xl border border-violet-500/25 bg-violet-500/[0.05] p-3.5 text-xs">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-violet-700 uppercase dark:text-violet-300">
                    Multi-Source Cluster · {cluster.source_count} Sources
                  </span>
                  <CraftworkBadge variant="clustered">
                    {cluster.impact_level}
                  </CraftworkBadge>
                </div>
                <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {cluster.headline}
                </p>
                {cluster.india_angle_summary ? (
                  <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                    {cluster.india_angle_summary}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Canonical attribution:{" "}
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {effectiveDomain || article.publisher_domain}
                </span>
              </div>
              <a
                href={effectiveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-orange-600 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-orange-500 dark:hover:text-white"
              >
                Read Full Story at {article.publisher_name}
                <ArrowUpRight className="size-3.5" />
              </a>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function formatRelativeTimestampLabel(iso: string): string {
  return formatIstTimestamp(iso);
}

function normalizeComparable(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function isHeadlineOnlyText(
  candidate: string | null | undefined,
  title: string,
  publisherName: string
): boolean {
  if (!candidate) return true;
  const normCand = normalizeComparable(candidate);
  const normTitle = normalizeComparable(title);
  if (!normCand || normCand === normTitle) return true;
  const withoutPublisher = normalizeComparable(
    candidate.replace(new RegExp(`[-–|:]\\s*${publisherName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), "")
  );
  return withoutPublisher === normTitle;
}

function isSyntheticSummaryStub(
  summary: string | null | undefined,
  publisherName: string
): boolean {
  if (!summary) return true;
  const trimmed = summary.trim();
  const escapedPub = publisherName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (
    new RegExp(`^${escapedPub}\\s+covers\\s+["“]`, "i").test(trimmed) ||
    new RegExp(`^${escapedPub}\\s+reported on this\\s+`, "i").test(trimmed) ||
    /^Reported by\s+/i.test(trimmed)
  );
}

function deriveDisplayExcerpt(
  article: NexisArticle,
  sourceSummary?: string | null
): string {
  if (sourceSummary?.trim()) return sourceSummary.trim();
  if (isHeadlineOnlyText(article.excerpt, article.title, article.publisher_name)) {
    if (article.ai_summary && !isSyntheticSummaryStub(article.ai_summary, article.publisher_name)) {
      return article.ai_summary.trim();
    }
    return "";
  }
  return article.excerpt;
}

function deriveDisplaySummary(
  article: NexisArticle,
  sourceSummary?: string | null
): string | null {
  if (sourceSummary?.trim()) {
    if (!article.ai_summary || isSyntheticSummaryStub(article.ai_summary, article.publisher_name)) {
      return sourceSummary.trim();
    }
  }
  return article.ai_summary ?? sourceSummary?.trim() ?? null;
}

function cleanImpactAssessment(
  article: NexisArticle,
  sourceSummary?: string | null
): string | null {
  if (!article.ai_india_impact_analysis) return null;
  const cleaned = article.ai_india_impact_analysis
    .replace(/\s*(?:Click anywhere on this card to inspect timeline context and sources\.?|Open the brief to fetch source details and background context\.?|source context is fetched when inspecting this story\.?)/gi, "")
    .trim();
  if (!cleaned) return null;
  if (
    sourceSummary?.trim() &&
    (/\breport\s*\([^)]+\):\s*["“]/i.test(cleaned) || /\bfiled a\s+/i.test(cleaned))
  ) {
    return null;
  }
  return cleaned;
}

function mergeTakeaways(
  existing: string[],
  sourceHighlights?: string[]
): string[] {
  const highlights = (sourceHighlights ?? [])
    .map((item) => item.trim())
    .filter(Boolean);
  if (highlights.length === 0) return existing;

  const filteredExisting = existing.filter(
    (item) =>
      !/^Headline report from\s+/i.test(item) &&
      !/^Categorized under\s+/i.test(item) &&
      !/^Published by\s+/i.test(item)
  );
  const combined: string[] = [];
  const seenNormalized: string[] = [];
  for (const item of [...highlights, ...filteredExisting]) {
    const coreNorm = normalizeComparable(item.replace(/^[^:]{2,40}:\s+/, ""));
    if (!coreNorm) continue;
    const isDup = seenNormalized.some(
      (prev) =>
        prev === coreNorm ||
        prev.includes(coreNorm.slice(0, 42)) ||
        coreNorm.includes(prev.slice(0, 42))
    );
    if (isDup) continue;
    seenNormalized.push(coreNorm);
    combined.push(item);
  }
  return combined.slice(0, 6);
}

function extractHostname(url: string): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return null;
  }
}
