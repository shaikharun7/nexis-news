"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import {
  Globe2,
  Layers,
  Loader2,
  MapPin,
  Newspaper,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { BackgroundBeams } from "@/components/aceternity/background-beams";
import { Spotlight } from "@/components/aceternity/spotlight";
import { FloatingNav } from "@/components/aceternity/floating-navbar";
import { GlowingEffect } from "@/components/aceternity/glowing-effect";
import { BlurReveal } from "@/components/spell/blur-reveal";
import { GradientWaveText } from "@/components/spell/gradient-wave-text";
import { SpellTypewriterTicker } from "@/components/spell/spell-typewriter-ticker";
import {
  CraftworkBadge,
  CraftworkCategoryRail,
  CraftworkKarnatakaRail,
  CraftworkSidebar,
  IndiaCrestIcon,
} from "@/components/craftwork/craftwork-ui";
import {
  SmoothArticleDrawer,
  SmoothNavTabs,
  SmoothThemeToggle,
  SmoothViewModeSwitch,
} from "@/components/smoothui/smooth-controls";
import { NexisArticleCard } from "@/components/nexis/nexis-article-card";
import { formatIstTimestamp } from "@/lib/utils";
import type {
  IngestionRun,
  KarnatakaTopic,
  NewsCategory,
  NexisArticle,
  NexisCluster,
  NexisSource,
  RegionScope,
  WorkspaceTab,
} from "@/types/nexis";

interface NexisDashboardProps {
  initialArticles: NexisArticle[];
  initialClusters: NexisCluster[];
  initialSources: NexisSource[];
  initialRuns: IngestionRun[];
}

interface KarnatakaTopicPayload {
  articles: NexisArticle[];
  todayCount: number;
}

export function NexisDashboard({
  initialArticles,
  initialClusters,
  initialSources,
  initialRuns,
}: NexisDashboardProps) {
  const shouldReduceMotion = useReducedMotion();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isDark, setIsDark] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("feed");
  const [activeCategory, setActiveCategory] = useState<NewsCategory>("All");
  const [activeScope, setActiveScope] = useState<"all" | RegionScope>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [articles, setArticles] = useState<NexisArticle[]>(initialArticles);
  const [clusters] = useState<NexisCluster[]>(initialClusters);
  const [sources] = useState<NexisSource[]>(initialSources);
  const [runs] = useState<IngestionRun[]>(initialRuns);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchActiveQuery, setSearchActiveQuery] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<NexisArticle[] | null>(null);
  const [searchMode, setSearchMode] = useState<"pgvector" | "postgres_fts" | null>(
    null
  );
  const [searchGoogleCount, setSearchGoogleCount] = useState(0);
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<NexisArticle | null>(null);

  const [karnatakaTopic, setKarnatakaTopic] = useState<KarnatakaTopic>("all");
  const [karnatakaByTopic, setKarnatakaByTopic] = useState<
    Partial<Record<KarnatakaTopic, KarnatakaTopicPayload>>
  >({});
  const [loadingKarnataka, setLoadingKarnataka] = useState(false);
  const [karnatakaError, setKarnatakaError] = useState<string | null>(null);
  const karnatakaSeqRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [isDark]);

  const clusterById = useMemo(() => {
    const map = new Map<string, NexisCluster>();
    for (const c of clusters) map.set(c.id, c);
    return map;
  }, [clusters]);

  const indiaArticles = useMemo(
    () => articles.filter((a) => a.region_scope === "india"),
    [articles]
  );

  const globalImpactArticles = useMemo(
    () => articles.filter((a) => a.region_scope === "global_india_impact"),
    [articles]
  );

  const topImpactArticle = useMemo(() => {
    if (articles.length === 0) return null;
    return articles.reduce((best, curr) =>
      curr.india_impact_score > best.india_impact_score ? curr : best
    );
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const sourcePool =
      activeTab === "feed" && searchResults !== null ? searchResults : articles;

    const base =
      activeTab === "global_impact"
        ? globalImpactArticles
        : activeScope === "india"
        ? sourcePool.filter((a) => a.region_scope === "india")
        : activeScope === "global_india_impact"
        ? sourcePool.filter((a) => a.region_scope === "global_india_impact")
        : sourcePool;

    if (activeCategory === "All") return base;
    return base.filter((a) => a.category === activeCategory);
  }, [
    activeCategory,
    activeScope,
    activeTab,
    articles,
    globalImpactArticles,
    searchResults,
  ]);

  function clearSearch() {
    setSearchQuery("");
    setSearchActiveQuery(null);
    setSearchResults(null);
    setSearchMode(null);
    setSearchGoogleCount(0);
    setStatusMessage(null);
  }

  async function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      clearSearch();
      return;
    }

    setSearching(true);
    setStatusMessage(null);
    // Reset theme/scope locks so search spans all themes and integrated Google News
    setActiveTab("feed");
    setActiveCategory("All");
    setActiveScope("all");

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: trimmed,
          scope: "all",
          category: "All",
          includeGoogleNews: true,
          limit: 24,
        }),
      });
      const payload = (await res.json()) as {
        mode?: "pgvector" | "postgres_fts";
        googleNewsCount?: number;
        results?: NexisArticle[];
        message?: string;
      };
      if (!res.ok) {
        throw new Error(payload.message ?? "Search failed");
      }
      setSearchActiveQuery(trimmed);
      setSearchResults(payload.results ?? []);
      setSearchMode(payload.mode ?? "postgres_fts");
      setSearchGoogleCount(payload.googleNewsCount ?? 0);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : "Unable to run semantic search."
      );
    } finally {
      setSearching(false);
    }
  }

  async function handleFeedRefresh() {
    setRefreshing(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/feed?limit=36");
      const data = (await res.json()) as { articles?: NexisArticle[] };
      if (res.ok && Array.isArray(data.articles)) {
        setArticles(data.articles);
        setStatusMessage(
          `Synced ${data.articles.length} metadata records from Supabase.`
        );
      }
    } catch {
      setStatusMessage("Unable to refresh feed right now.");
    } finally {
      setRefreshing(false);
    }
  }

  const karnatakaCacheRef = useRef<Partial<Record<KarnatakaTopic, KarnatakaTopicPayload>>>({});

  const loadKarnatakaNews = useCallback(
    async (topic: KarnatakaTopic, forceRefresh = false) => {
      if (!forceRefresh && karnatakaCacheRef.current[topic]) {
        return;
      }

      const seq = ++karnatakaSeqRef.current;
      setLoadingKarnataka(true);
      setKarnatakaError(null);
      try {
        const res = await fetch(`/api/karnataka?topic=${topic}&limit=18`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          articles?: NexisArticle[];
          todayCount?: number;
          message?: string;
        };
        if (!res.ok) {
          throw new Error(data.message ?? "Unable to load live Karnataka news.");
        }
        if (seq !== karnatakaSeqRef.current) return;
        const payload = {
          articles: Array.isArray(data.articles) ? data.articles : [],
          todayCount: typeof data.todayCount === "number" ? data.todayCount : 0,
        };
        karnatakaCacheRef.current[topic] = payload;
        setKarnatakaByTopic((prev) => ({
          ...prev,
          [topic]: payload,
        }));
      } catch (err) {
        if (seq === karnatakaSeqRef.current) {
          setKarnatakaError(
            err instanceof Error ? err.message : "Unable to load Karnataka news."
          );
        }
      } finally {
        if (seq === karnatakaSeqRef.current) {
          setLoadingKarnataka(false);
        }
      }
    },
    []
  );

  // Prefetch today's live Karnataka feed softly on mount so opening the section is instant
  useEffect(() => {
    void loadKarnatakaNews("all");
  }, [loadKarnatakaNews]);

  const activeKarnatakaData = karnatakaByTopic[karnatakaTopic];
  const karnatakaAllCount = karnatakaByTopic.all?.articles.length;

  const displayedList =
    activeTab === "karnataka"
      ? activeKarnatakaData?.articles ?? []
      : filteredArticles;

  const floatingNavItems = [
    {
      name: "India First",
      link: "#nexis-feed",
      icon: <IndiaCrestIcon className="size-4" />,
      onClick: () => setActiveTab("feed"),
    },
    {
      name: "Karnataka News",
      link: "#nexis-feed",
      icon: <MapPin className="size-4" />,
      onClick: () => {
        setActiveTab("karnataka");
        void loadKarnatakaNews(karnatakaTopic);
      },
    },
    {
      name: "Global Impact",
      link: "#nexis-feed",
      icon: <Globe2 className="size-4" />,
      onClick: () => setActiveTab("global_impact"),
    },
    {
      name: "Clusters",
      link: "#nexis-clusters",
      icon: <Layers className="size-4" />,
      onClick: () => setActiveTab("clusters"),
    },
  ];

  return (
    <div className="bg-nexis-grid relative min-h-screen transition-colors">
      <FloatingNav navItems={floatingNavItems} />

      {/* Top Craftwork Header Bar */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/85">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400">
              <IndiaCrestIcon className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                  NEXIS NEWS
                </span>
                <CraftworkBadge variant="india">India-First</CraftworkBadge>
              </div>
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                National Intelligence · Global Impact on India
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleFeedRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-orange-500/50 hover:text-orange-600 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>Sync Feed</span>
            </button>

            <SmoothThemeToggle isDark={isDark} onToggle={setIsDark} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Aceternity UI Spotlight + BackgroundBeams Hero Intelligence Briefing */}
        <section className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-white/95 p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/95 sm:p-8">
          <Spotlight
            className="-top-40 left-0 md:-top-20 md:left-48"
            fill="#f97316"
          />
          <BackgroundBeams className="opacity-35 dark:opacity-55" />

          <div className="relative z-10 grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2">
                <CraftworkBadge variant="india">Primary Desk: New Delhi</CraftworkBadge>
                <CraftworkBadge variant="global">Global Spillover Radar</CraftworkBadge>
                <CraftworkBadge variant="ai">AI Briefs Cited</CraftworkBadge>
              </div>

              <div className="space-y-2">
                <GradientWaveText
                  align="left"
                  customColors={["#f97316", "#ea580c", "#38bdf8", "#a855f7", "#f97316"]}
                  className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[2.65rem]"
                >
                  India-First News Intelligence & Global Impact Radar
                </GradientWaveText>

                <BlurReveal
                  as="p"
                  speedReveal={3}
                  className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 sm:text-base"
                >
                  Real-time multi-source ingestion across Indian newsrooms and global policy wires—distilled into cited metadata briefs with semantic pgvector retrieval.
                </BlurReveal>
              </div>

              {/* Single Unified All-Theme Search Bar */}
              <form
                onSubmit={handleSearchSubmit}
                className="relative flex max-w-2xl items-center gap-2 rounded-2xl border border-zinc-300/80 bg-white/95 p-1.5 shadow-sm focus-within:border-orange-500 dark:border-zinc-700/80 dark:bg-zinc-900/95"
              >
                <Search className="ml-2.5 size-4 shrink-0 text-zinc-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setSearchQuery(nextVal);
                    if (!nextVal.trim() && searchResults !== null) {
                      clearSearch();
                    }
                  }}
                  placeholder="Search across all themes & Google News: e.g. India semiconductor, RBI rates, defence..."
                  aria-label="Search across all themes and Google News"
                  className="w-full bg-transparent px-1 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="rounded-lg p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    <X className="size-4" />
                  </button>
                ) : null}
                <button
                  type="submit"
                  disabled={searching}
                  className="shrink-0 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-orange-500 disabled:opacity-60 dark:bg-orange-500 dark:text-zinc-950"
                >
                  {searching ? "Searching..." : "Search"}
                </button>
              </form>
            </div>

            {/* Featured Hero Telemetry Card with Aceternity GlowingEffect */}
            <div
              role={topImpactArticle ? "button" : undefined}
              tabIndex={topImpactArticle ? 0 : undefined}
              onClick={() => {
                if (topImpactArticle) setSelectedArticle(topImpactArticle);
              }}
              onKeyDown={(e) => {
                if (topImpactArticle && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  setSelectedArticle(topImpactArticle);
                }
              }}
              className={`relative rounded-2xl border border-zinc-200 bg-zinc-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/80 lg:col-span-4 ${topImpactArticle ? "group cursor-pointer transition hover:border-orange-500/50" : ""}`}
            >
              <GlowingEffect
                spread={36}
                glow
                disabled={false}
                proximity={50}
                inactiveZone={0.2}
                borderWidth={1.5}
              />
              <div className="relative z-10 space-y-2.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500 uppercase dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                    <Sparkles className="size-3" />
                    Top Impact Signal
                  </span>
                  <span>Score {topImpactArticle?.india_impact_score ?? 0}/100</span>
                </div>
                <p className="line-clamp-2 text-sm font-bold text-zinc-950 group-hover:text-orange-600 dark:text-white dark:group-hover:text-orange-400">
                  {topImpactArticle?.title ?? "Awaiting latest briefing"}
                </p>
                <p className="line-clamp-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {topImpactArticle?.ai_india_impact_analysis ?? topImpactArticle?.excerpt}
                </p>
                {topImpactArticle ? (
                  <div className="flex items-center justify-between pt-1 font-mono text-[10px] text-zinc-500">
                    <span>{topImpactArticle.publisher_name}</span>
                    <span className="font-semibold text-orange-600 group-hover:underline dark:text-orange-400">
                      Open Brief →
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {/* Spell UI Typewriter Live Wire Bar */}
        <SpellTypewriterTicker
          articles={articles}
          onSelectArticle={(article) => setSelectedArticle(article)}
        />

        {/* Workspace Controls: SmoothUI Tabs + SmoothUI Grid/List Toggle + Craftwork Filters */}
        <div
          id="nexis-feed"
          className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <SmoothNavTabs
            activeTab={activeTab}
            onChange={(tab) => {
              setActiveTab(tab);
              if (tab === "karnataka") {
                void loadKarnatakaNews(karnatakaTopic);
              }
            }}
            tabs={[
              {
                id: "feed",
                label: "Intelligence Feed",
                count: searchResults !== null ? searchResults.length : articles.length,
              },
              {
                id: "karnataka",
                label: "Karnataka News",
                count:
                  activeTab === "karnataka"
                    ? activeKarnatakaData?.articles.length ?? karnatakaAllCount
                    : karnatakaAllCount,
              },
              {
                id: "global_impact",
                label: "Global Impact on India",
                count: globalImpactArticles.length,
              },
              { id: "clusters", label: "Story Clusters", count: clusters.length },
            ]}
          />

          <div className="flex flex-wrap items-center gap-3">
            {statusMessage ? (
              <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                {statusMessage}
              </span>
            ) : null}
            {activeTab === "feed" && searchResults !== null ? (
              <div className="inline-flex flex-wrap items-center gap-2">
                <CraftworkBadge variant="ai">
                  All Themes · {searchMode === "pgvector" ? "pgvector" : "Postgres FTS"}
                  {searchGoogleCount > 0 ? ` + Live News (${searchGoogleCount})` : ""}
                </CraftworkBadge>
                <button
                  type="button"
                  onClick={clearSearch}
                  className="font-mono text-[11px] font-medium text-zinc-500 underline hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                >
                  Reset Search
                </button>
              </div>
            ) : null}
            <SmoothViewModeSwitch viewMode={viewMode} onChange={setViewMode} />
          </div>
        </div>

        {activeTab === "karnataka" ? (
          <CraftworkKarnatakaRail
            activeTopic={karnatakaTopic}
            onSelectTopic={(topic) => {
              setKarnatakaTopic(topic);
              void loadKarnatakaNews(topic);
            }}
            todayCount={activeKarnatakaData?.todayCount ?? 0}
            loading={loadingKarnataka}
            onRefresh={() => void loadKarnatakaNews(karnatakaTopic, true)}
          />
        ) : (
          <CraftworkCategoryRail
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
            activeScope={activeScope}
            onSelectScope={setActiveScope}
          />
        )}

        {/* Main Content Grid + Craftwork Sidebar */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {activeTab === "clusters" ? (
              <section id="nexis-clusters" className="space-y-4">
                {clusters.map((cluster) => (
                  <motion.div
                    key={cluster.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="relative rounded-2xl border border-zinc-200 bg-white/95 p-5 dark:border-zinc-800 dark:bg-zinc-950/90"
                  >
                    <GlowingEffect
                      spread={30}
                      glow={cluster.impact_level === "High"}
                      disabled={false}
                      proximity={40}
                      inactiveZone={0.25}
                    />
                    <div className="relative z-10 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <CraftworkBadge variant="clustered">
                            {cluster.source_count} Sources Clustered
                          </CraftworkBadge>
                          <CraftworkBadge variant="india">
                            {cluster.impact_level}
                          </CraftworkBadge>
                          <CraftworkBadge variant="neutral">
                            {cluster.category}
                          </CraftworkBadge>
                        </div>
                        <span className="font-mono text-[10px] text-zinc-500">
                          Updated {formatIstTimestamp(cluster.last_updated_at)}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-zinc-950 dark:text-white">
                        {cluster.headline}
                      </h3>

                      {cluster.india_angle_summary ? (
                        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {cluster.india_angle_summary}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {cluster.impact_sectors.map((sector) => (
                          <span
                            key={sector}
                            className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                          >
                            #{sector}
                          </span>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </section>
            ) : (
              <LayoutGroup>
                {displayedList.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-800">
                    {activeTab === "karnataka" && loadingKarnataka ? (
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Loader2 className="size-7 animate-spin text-orange-500" />
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                          Fetching live &amp; today&apos;s Karnataka headlines (Politics, Cricket, Civic &amp; Tech)...
                        </p>
                      </div>
                    ) : activeTab === "karnataka" && karnatakaError ? (
                      <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
                        {karnatakaError}
                      </p>
                    ) : (
                      <>
                        <Newspaper className="mx-auto mb-2 size-8 text-zinc-400" />
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                          {activeTab === "karnataka"
                            ? "No Karnataka headlines available for this filter right now. Try Refresh Live."
                            : searchActiveQuery
                            ? `No stories matched "${searchActiveQuery}" across the selected filter.`
                            : "No stories match the current filter combination."}
                        </p>
                      </>
                    )}
                  </div>
                ) : (
                  <div
                    className={
                      viewMode === "grid"
                        ? "grid gap-4 md:grid-cols-2"
                        : "flex flex-col gap-3"
                    }
                  >
                    {displayedList.map((article, idx) => (
                      <NexisArticleCard
                        key={article.id}
                        article={article}
                        viewMode={viewMode}
                        featured={viewMode === "grid" && idx === 0}
                        hasCluster={Boolean(article.cluster_id)}
                        onSelect={setSelectedArticle}
                      />
                      ))}
                    </div>
                  )}
              </LayoutGroup>
            )}
          </div>

          <div className="lg:col-span-4">
            <CraftworkSidebar
              sources={sources}
              runs={runs}
              indiaCount={indiaArticles.length}
              globalImpactCount={globalImpactArticles.length}
              clusterCount={clusters.length}
            />
          </div>
        </div>
      </main>

      <SmoothArticleDrawer
        article={selectedArticle}
        cluster={
          selectedArticle?.cluster_id
            ? clusterById.get(selectedArticle.cluster_id) ?? null
            : null
        }
        onClose={() => setSelectedArticle(null)}
      />
    </div>
  );
}
