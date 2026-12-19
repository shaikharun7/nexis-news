# Nexis News — n8n Ingestion & Error Orchestration

Two workflows have been created and validated inside the **`news apk`** n8n project (`Hs8viZAMfqt1Dmge`), inside the **`Nexis News`** folder (`05LAv4vNUvYEkMld`):

1. **`Log Nexis Pipeline Errors`** (`8UFS8W0d0WCwbXKI` — **Published & Active**)
   - URL: `https://harun110.app.n8n.cloud/workflow/8UFS8W0d0WCwbXKI`
   - Trigger: `Error Trigger`
   - Persists unhandled workflow execution metadata into the n8n Data Table **`nexis_error_logs`** (`CBLO1PsBJFrvCCZy`).

2. **`Ingest India and Global Impact News`** (`LnM1Hq3CFNA4hamh` — **Validated Draft awaiting your credential bindings**)
   - URL: `https://harun110.app.n8n.cloud/workflow/LnM1Hq3CFNA4hamh`
   - Linked `errorWorkflow`: `8UFS8W0d0WCwbXKI` (`Log Nexis Pipeline Errors`)
   - Triggers: `Every 15 Minutes` (`Schedule Trigger`) and `Manual Ingest Webhook` (`POST /webhook/nexis-ingest`)
   - Sources merged (`Merge All Sources`, 9 inputs):
     - RSS: The Hindu National, Mint News, BBC World, CNBC International, Google News India (live RSS — zero key required)
     - APIs: Apify (`lhotanova~google-news-scraper`), NewsData.io, GNews, NewsAPI.org
   - AI Enrichment: `Analyze India Impact` using `Gemini 3 Flash Analyzer` (**auto-assigned to n8n Gateway credits**) + `Structured Impact Parser` (`autoFix: true`)
   - Compliance: Strips HTML, caps excerpts at `<= 280` chars (no full body text stored), keeps `published_at` and `collected_at` separate, and preserves canonical publisher attribution.

## Required Credentials in n8n UI (Before Testing/Publishing `LnM1Hq3CFNA4hamh`)
Open each HTTP Request / Webhook node in the n8n UI and bind your credentials (no secrets are ever placed in workflow JSON):
1. **`Manual Ingest Webhook`**: `httpHeaderAuth` (`x-nexis-ingest-secret`)
2. **`Fetch Apify Google News`**: `httpTemplatedCustomAuth` (`{"headers":{"Authorization":"Bearer {{api_key}}"}}`)
3. **`Fetch NewsData.io API`**: `httpTemplatedCustomAuth` (`{"query":{"apikey":"{{api_key}}"}}`)
4. **`Fetch GNews India API`**: `httpTemplatedCustomAuth` (`{"query":{"apikey":"{{api_key}}"}}`)
5. **`Fetch NewsAPI Global API`**: `httpTemplatedCustomAuth` (`{"headers":{"X-Api-Key":"{{api_key}}"}}`)
6. **`Upsert Articles to Supabase`**: `httpTemplatedCustomAuth` (`{"headers":{"apikey":"{{service_role_key}}","Authorization":"Bearer {{service_role_key}}"}}`)
7. **`Purge Cloudflare Edge Cache`**: `httpTemplatedCustomAuth` (`{"headers":{"Authorization":"Bearer {{purge_secret}}"}}`) + replace the placeholder URL with your deployed Worker `/v1/cache/purge` URL.
