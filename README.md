# llms.txt, AI Crawler (GPTBot/Claude) & Schema Checker

Check whether websites are visible to **ChatGPT Search, Claude, Perplexity, and Google AI Overviews** in bulk.

Built in lightweight **HTTP + Cheerio** for **SEO/GEO agencies, SaaS marketing teams, n8n/Make workflows, and AI agents (MCP)**.

## What It Checks Per Website
- **`/llms.txt` & `/llms-full.txt` Detection:** Verifies real plain-text/Markdown files (automatically filters out SPA HTML 200 fallbacks).
- **AI Crawler `robots.txt` Matrix:** Parses `robots.txt` rules for `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, and `Google-Extended` (`allowed` vs `blocked`).
- **JSON-LD Structured Data:** Extracts every `@type` (`Organization`, `SoftwareApplication`, `FAQPage`, `Product`, `Article`) and flags invalid JSON-LD blocks.
- **0–100 AI Search (GEO) Readiness Score:** Combines `llms.txt`, crawler access, JSON-LD, meta/canonical/OpenGraph, heading structure, word count, and freshness signals.

## Example Input
```json
{
  "urls": [
    "https://alexcruci.github.io/agentforge/",
    "https://stripe.com"
  ],
  "concurrency": 5,
  "timeoutSecs": 10
}
```

## Example Output
```json
{
  "url": "https://alexcruci.github.io/agentforge/",
  "geoScore": 70,
  "llmsTxtPresent": false,
  "blockedAiBots": [],
  "gptBot": "allowed",
  "oaiSearchBot": "allowed",
  "claudeBot": "allowed",
  "perplexityBot": "allowed",
  "googleExtended": "allowed",
  "jsonLdTypes": ["SoftwareApplication"],
  "hasCanonical": true,
  "wordCount": 952
}
```

## More B2B Lead & Audit Actors by AgentForge
- [Shopify App Detector & Store Email Scraper](https://apify.com/agent-forge/shopify-ecommerce-app-cro-auditor)
- [Website Accessibility (WCAG/ADA) & GDPR Cookie Checker](https://apify.com/agent-forge/wcag-eaa-gdpr-lead-auditor)
- [EU Impressum, VAT Number & Company Email Scraper](https://apify.com/agent-forge/eu-impressum-legal-contact-finder)
- [Website Tech Stack, Booking & Contact Email Enricher](https://apify.com/agent-forge/local-biz-conversion-enricher)
- [Free /llms.txt & AI Crawler Generator](https://alexcruci.github.io/agentforge/tools/llms-txt-generator.html)
