# Nexis News — India-First News Intelligence & Global Impact Platform

Built with **Next.js 16 (App Router, React 19, TypeScript)**, **Tailwind CSS v4**, **Framer Motion / Motion**, **Supabase Postgres + `pgvector`**, **n8n**, **Cloudflare Workers**, **Vercel AI SDK v7**, and **Flutter** for Android.

## Integrated UI Libraries
- **Spell UI (`src/components/spell/`)**: `BlurReveal`, `HighlightedText`, `GradientWaveText`, `WordsStagger`, and `SpellTypewriterTicker`.
- **Craftwork (`src/components/craftwork/`)**: Editorial Swiss hairline shell, `CraftworkSidebar`, `CraftworkCategoryRail`, `CraftworkBadge`, and custom `IndiaCrestIcon`.
- **Aceternity UI (`src/components/aceternity/`)**: `Spotlight`, `BackgroundBeams`, `CardContainer`/`CardBody`/`CardItem` (`3d-card`), `CardSpotlight`, `GlowingEffect`, and `FloatingNav`.
- **SmoothUI (`src/components/smoothui/`)**: `@smoothui/morph-toggle`, `@smoothui/ai-citation`, `@smoothui/animated-tags`, `SmoothNavTabs`, `SmoothViewModeSwitch` (Grid/List morphing), and `SmoothArticleDrawer`.

## Project Structure
- `src/app/` — Next.js App Router pages, layout, global styles, and server-side API routes (`/api/feed`, `/api/clusters`, `/api/search`, `/api/ingest`, `/api/health`) with `@vercel/functions` `metric()` observability.
- `supabase/migrations/` & `supabase/seed.sql` — Postgres + `pgvector` (`1536`-dim HNSW), `sources`, `story_clusters`, `articles` (metadata & <=280-char permitted excerpts only, separate `published_at` & `collected_at`), `article_embeddings`, `ingestion_runs`, RLS policies, `match_articles`, and `search_articles_fts`.
- `n8n/` — Exported workflows (`Log Nexis Pipeline Errors` & `Ingest India and Global Impact News`) provisioned in the `news apk` / `Nexis News` n8n workspace.
- `workers/nexis-edge/` — Cloudflare Workers TypeScript edge cache & semantic search proxy (`caches.default`, `/v1/feed`, `/v1/karnataka`, `/v1/clusters`, `/v1/search`, `/v1/article-context`, `/v1/cache/purge`). Deployed at `https://nexis-edge.nexis-edge-worker.workers.dev`.
- `mobile/nexis_expo_app/` — Expo + ExpoKit React Native mobile & web client featuring a floating Liquid Glass bottom tab bar (`GlassTabBar`), Large Title headers, Karnataka Live Desk, Hybrid Search, Offline Bookmarks, and chronological Past Data & Story Timeline modals. Web build deployed at `https://nexis-expo-app.nexis-edge-worker.workers.dev`.
- `mobile/nexis_news_app/` — Legacy Flutter Android client consuming strictly the public edge/web APIs (zero bundled secrets).
- `vercel.ts` — Typed Vercel configuration (`@vercel/config/v1`).

## Security & Compliance
- **Zero Client Secrets**: `SUPABASE_SERVICE_ROLE_KEY`, `AI_GATEWAY_API_KEY`, `CLOUDFLARE_PURGE_SECRET`, and news API keys stay strictly server-side (Next.js Server/Route Handlers, Cloudflare Worker secrets, and n8n Credentials).
- **Metadata-Only Storage**: Excerpts are capped (`char_length(excerpt) <= 500`), HTML-stripped, and paired with canonical publisher attribution links.
- **Dual Timestamps**: Every article item records and displays original **Published** time (`published_at`) and **Collected** time (`collected_at`) separately.
- **AI Transparency**: AI summaries and India-impact analyses carry explicit `AI-Generated` badges, model labels, citations, and uncertainty-hedged phrasing.

## Commands
```bash
npm run dev          # Start Next.js development server
npm run build        # Production build
npm run typecheck    # TypeScript verification
npm run test:worker  # Run Cloudflare Worker unit tests
```
