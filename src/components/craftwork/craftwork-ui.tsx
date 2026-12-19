"use client";

import React from "react";
import {
  CheckCircle2,
  Globe2,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Newspaper,
  Database,
  Workflow,
  Cpu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  IngestionRun,
  KarnatakaTopic,
  NexisSource,
  NewsCategory,
  RegionScope,
} from "@/types/nexis";
import { formatRelativeAge } from "@/lib/utils";

export type CraftworkBadgeVariant =
  | "india"
  | "global"
  | "verified"
  | "clustered"
  | "ai"
  | "neutral";

const BADGE_STYLES: Record<CraftworkBadgeVariant, string> = {
  india:
    "border-orange-500/35 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  global:
    "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  verified:
    "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  clustered:
    "border-violet-500/35 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  ai:
    "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  neutral:
    "border-zinc-300/80 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300",
};

/**
 * Craftwork Status Badge System — crisp Swiss hairline borders and status icons.
 */
export function CraftworkBadge({
  variant = "neutral",
  children,
  className,
}: {
  variant?: CraftworkBadgeVariant;
  children: React.ReactNode;
  className?: string;
}) {
  const Icon =
    variant === "india"
      ? IndiaCrestIcon
      : variant === "global"
      ? Globe2
      : variant === "verified"
      ? ShieldCheck
      : variant === "clustered"
      ? Layers
      : variant === "ai"
      ? Sparkles
      : null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide uppercase",
        BADGE_STYLES[variant],
        className
      )}
    >
      {Icon ? <Icon className="size-3 shrink-0" /> : null}
      <span>{children}</span>
    </span>
  );
}

/** Custom Craftwork SVG Emblem for India-First Coverage */
export function IndiaCrestIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.25" />
      <circle cx="8" cy="8" r="1.75" fill="currentColor" />
      <path
        d="M8 2.2v2.2M8 11.6v2.2M2.2 8h2.2M11.6 8h2.2"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

const CATEGORIES: NewsCategory[] = [
  "All",
  "Policy",
  "Economy",
  "Tech & AI",
  "Markets",
  "Geopolitics",
  "Defence",
];

/**
 * Craftwork Category & Region Filter Bar — disciplined tabular taxonomy controls.
 */
export function CraftworkCategoryRail({
  activeCategory,
  onSelectCategory,
  activeScope,
  onSelectScope,
}: {
  activeCategory: NewsCategory;
  onSelectCategory: (cat: NewsCategory) => void;
  activeScope: "all" | RegionScope;
  onSelectScope: (scope: "all" | RegionScope) => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white/90 p-3 shadow-xs dark:border-zinc-800 dark:bg-zinc-950/85 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((category) => {
          const active = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all",
                active
                  ? "bg-zinc-900 text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100"
              )}
            >
              {category}
            </button>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-900">
        {(
          [
            { id: "all", label: "All Signals" },
            { id: "india", label: "India First" },
            { id: "global_india_impact", label: "Global → India" },
          ] as const
        ).map((item) => {
          const selected = activeScope === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectScope(item.id)}
              className={cn(
                "rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium transition-colors",
                selected
                  ? "bg-orange-600 text-white dark:bg-orange-500 dark:text-zinc-950"
                  : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const KARNATAKA_TOPICS: ReadonlyArray<{ id: KarnatakaTopic; label: string }> = [
  { id: "all", label: "All Karnataka Today" },
  { id: "politics", label: "Politics" },
  { id: "cricket", label: "Cricket & Sports" },
  { id: "civic", label: "Civic & Weather" },
  { id: "business_tech", label: "Business & Tech" },
];

/**
 * Craftwork Karnataka Regional Desk Rail — lets users switch across Today's top Karnataka beats
 * (Politics, Cricket & Sports, Civic & Weather, Business & Tech) and sync live headlines.
 */
export function CraftworkKarnatakaRail({
  activeTopic,
  onSelectTopic,
  todayCount,
  loading,
  onRefresh,
}: {
  activeTopic: KarnatakaTopic;
  onSelectTopic: (topic: KarnatakaTopic) => void;
  todayCount: number;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="space-y-3 rounded-2xl border border-orange-500/25 bg-white/95 p-3.5 shadow-xs dark:border-orange-500/25 dark:bg-zinc-950/90">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CraftworkBadge variant="india">Karnataka Live Desk</CraftworkBadge>
          <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            {todayCount} published in last 24h
          </span>
          <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline dark:text-zinc-400">
            · Bengaluru · Mysuru · Hubballi · Mangaluru · Ballari
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 transition hover:border-orange-500/50 hover:text-orange-600 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <RefreshCw className={cn("size-3.5", loading ? "animate-spin" : "")} />
          <span>{loading ? "Syncing Karnataka..." : "Refresh Live"}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {KARNATAKA_TOPICS.map((topic) => {
          const active = activeTopic === topic.id;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => onSelectTopic(topic.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                active
                  ? "bg-orange-600 text-white shadow-xs dark:bg-orange-500 dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100"
              )}
            >
              {topic.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Craftwork Intelligence Sidebar — clean structural grid panel showing source providers,
 * ingestion telemetry, and compliance guardrails.
 */
export function CraftworkSidebar({
  sources,
  runs,
  indiaCount,
  globalImpactCount,
  clusterCount,
}: {
  sources: NexisSource[];
  runs: IngestionRun[];
  indiaCount: number;
  globalImpactCount: number;
  clusterCount: number;
}) {
  const latestRun = runs[0];

  return (
    <aside className="space-y-4">
      <div className="rounded-2xl border border-zinc-200 bg-white/95 p-4 dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
            Intelligence Pulse
          </span>
          <CraftworkBadge variant="verified">Live DB</CraftworkBadge>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="font-mono text-lg font-bold text-orange-600 dark:text-orange-400">
              {indiaCount}
            </div>
            <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              India First
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="font-mono text-lg font-bold text-sky-600 dark:text-sky-400">
              {globalImpactCount}
            </div>
            <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              Global Impact
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="font-mono text-lg font-bold text-violet-600 dark:text-violet-400">
              {clusterCount}
            </div>
            <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              Clusters
            </div>
          </div>
        </div>

        {latestRun ? (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-zinc-200/80 bg-zinc-50/50 px-2.5 py-1.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-3 text-emerald-500" />
              {latestRun.pipeline_name}
            </span>
            <span>{formatRelativeAge(latestRun.started_at)}</span>
          </div>
        ) : null}
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white/95 p-4 dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
            Source Ledger ({sources.length})
          </span>
          <Newspaper className="size-3.5 text-zinc-400" />
        </div>

        <ul className="space-y-2">
          {sources.map((src) => (
            <li
              key={src.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-zinc-100 px-2.5 py-1.5 text-xs dark:border-zinc-800/80"
            >
              <div className="min-w-0">
                <a
                  href={src.homepage_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate font-medium text-zinc-800 hover:text-orange-600 dark:text-zinc-200 dark:hover:text-orange-400"
                >
                  {src.name}
                </a>
                <span className="font-mono text-[10px] text-zinc-500 uppercase">
                  {src.provider_type === "api" ? `API · ${src.provider_name}` : "RSS Feed"} ·{" "}
                  {src.region_focus}
                </span>
              </div>
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  src.last_fetched_at ? "bg-emerald-500" : "bg-amber-400"
                )}
                title={src.last_fetched_at ? "Synced" : "Awaiting API key"}
              />
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white/95 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/90">
        <p className="mb-2 font-mono text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
          Architecture Stack
        </p>
        <div className="space-y-2 text-[11px] text-zinc-600 dark:text-zinc-400">
          <div className="flex items-center gap-2">
            <Workflow className="size-3.5 text-orange-500" />
            <span>n8n Multi-Source (Google News + APIs + RSS)</span>
          </div>
          <div className="flex items-center gap-2">
            <Database className="size-3.5 text-emerald-500" />
            <span>Supabase Postgres + pgvector</span>
          </div>
          <div className="flex items-center gap-2">
            <Cpu className="size-3.5 text-sky-500" />
            <span>Cloudflare Workers Edge Cache</span>
          </div>
        </div>
        <p className="mt-3 border-t border-zinc-200 pt-2.5 text-[11px] leading-relaxed text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          Metadata-only compliance: Nexis News stores headlines, permitted snippets (&le;280 chars),
          canonical links, and separate publish/collection timestamps.
        </p>
      </div>
    </aside>
  );
}
