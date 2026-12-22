# GEO & `/llms.txt` Bulk AI Search Auditor (Apify Actor)

Audit hundreds or thousands of websites for **AI Search (GEO)** visibility in seconds using lightweight HTTP + Cheerio (zero heavy browser overhead).

## What It Extracts (Flat JSON Ready for n8n, Make, Sheets & AI Agents)
- **0–100 GEO Readiness Score**
- **`/llms.txt` & `/llms-full.txt` detection** (with SPA HTML-fallback guard)
- **AI Crawler `robots.txt` Matrix:** `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended` (`allowed` vs `blocked`)
- **JSON-LD Structured Data:** Extracted `@type` list & syntax error counter
- **Answer-Readiness Signals:** Title, meta description length, canonical, OpenGraph, H1/H2 structure, word count, and freshness/author metadata

## Recommended Apify Store Pricing (Pay-Per-Event)
- **Event:** `site_audited` — **`$0.003` per URL** (`$3.00` per 1,000 audited websites; compute cost `~$0.04` → ~79% net margin).

## Example Input
```json
{
  "urls": [
    "https://alexcruci.github.io/agentforge/",
    "https://stripe.com",
    "https://supabase.com"
  ],
  "concurrency": 5,
  "timeoutSecs": 10
}
```
