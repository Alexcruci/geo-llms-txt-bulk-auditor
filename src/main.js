import { load } from "cheerio";

const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "Google-Extended"];

function normalizeUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withProto);
  } catch {
    return null;
  }
}

async function fetchText(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "AgentForge-GEO-Auditor/1.0 (+https://alexcruci.github.io/agentforge/)"
      },
      signal: controller.signal
    });
    const text = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      contentType: (res.headers.get("content-type") || "").toLowerCase(),
      text,
      fetchStatus: res.ok ? "ok" : "http_error"
    };
  } catch (err) {
    const isTimeout = err?.name === "AbortError" || /abort|timeout/i.test(err?.message || "");
    return { ok: false, status: 0, contentType: "", text: "", fetchStatus: isTimeout ? "timeout" : "network_error", error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

function isRealPlainFile(res) {
  if (!res.ok || !res.text.trim()) return false;
  const looksHtml = res.contentType.includes("text/html") || /^\s*<!doctype html|^\s*<html/i.test(res.text);
  return !looksHtml;
}

function parseRobots(robotsText) {
  const groups = [];
  let current = { agents: [], disallows: [], allows: [] };

  for (const rawLine of robotsText.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();

    if (field === "user-agent") {
      if (current.disallows.length || current.allows.length) {
        groups.push(current);
        current = { agents: [], disallows: [], allows: [] };
      }
      current.agents.push(value.toLowerCase());
    } else if (field === "disallow") {
      current.disallows.push(value);
    } else if (field === "allow") {
      current.allows.push(value);
    }
  }
  if (current.agents.length) groups.push(current);

  const result = {};
  for (const bot of AI_BOTS) {
    const target = bot.toLowerCase();
    const exact = groups.filter((g) => g.agents.includes(target));
    const matched = exact.length ? exact : groups.filter((g) => g.agents.includes("*"));
    let status = "allowed";
    for (const g of matched) {
      if (g.disallows.some((d) => d === "/" || d === "/*")) {
        if (!g.allows.some((a) => a === "/" || a === "/*")) {
          status = "blocked";
        }
      }
    }
    result[bot] = status;
  }
  return result;
}

export async function auditSite(rawUrl, timeoutMs = 10000) {
  const checkedAt = new Date().toISOString();
  const parsed = normalizeUrl(rawUrl);
  if (!parsed) {
    return { checkedAt, fetchStatus: "invalid_url", inputUrl: rawUrl, error: "Invalid URL", geoScore: 0 };
  }

  const origin = parsed.origin;
  const [pageRes, llmsRes, llmsFullRes, robotsRes] = await Promise.all([
    fetchText(parsed.href, timeoutMs),
    fetchText(`${origin}/llms.txt`, timeoutMs),
    fetchText(`${origin}/llms-full.txt`, timeoutMs),
    fetchText(`${origin}/robots.txt`, timeoutMs)
  ]);

  const llmsTxtPresent = isRealPlainFile(llmsRes);
  const llmsFullTxtPresent = isRealPlainFile(llmsFullRes);
  const robotsTxtPresent = isRealPlainFile(robotsRes);
  const aiCrawlers = robotsTxtPresent
    ? parseRobots(robotsRes.text)
    : Object.fromEntries(AI_BOTS.map((b) => [b, "allowed"]));

  const blockedBots = Object.entries(aiCrawlers)
    .filter(([, st]) => st === "blocked")
    .map(([b]) => b);

  let title = "";
  let metaDescription = "";
  let canonical = "";
  let ogTitle = "";
  let h1 = "";
  let h2Count = 0;
  let wordCount = 0;
  let hasFreshnessSignal = false;
  const jsonLdTypes = new Set();
  let jsonLdInvalidCount = 0;

  if (pageRes.ok && pageRes.text) {
    const $ = load(pageRes.text);
    title = $("title").first().text().trim();
    metaDescription = ($('meta[name="description"]').attr("content") || $('meta[property="og:description"]').attr("content") || "").trim();
    canonical = ($('link[rel="canonical"]').attr("href") || "").trim();
    ogTitle = ($('meta[property="og:title"]').attr("content") || "").trim();
    h1 = $("h1").first().text().trim();
    h2Count = $("h2").length;
    hasFreshnessSignal = Boolean(
      $("time[datetime]").length ||
      $('meta[property="article:published_time"]').length ||
      $('meta[property="article:modified_time"]').length ||
      $('meta[name="author"]').length
    );

    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const obj = JSON.parse($(el).text() || "");
        const nodes = Array.isArray(obj) ? obj : Array.isArray(obj["@graph"]) ? obj["@graph"] : [obj];
        for (const n of nodes) {
          if (n && n["@type"]) {
            if (Array.isArray(n["@type"])) n["@type"].forEach((t) => jsonLdTypes.add(String(t)));
            else jsonLdTypes.add(String(n["@type"]));
          }
        }
      } catch {
        jsonLdInvalidCount++;
      }
    });

    $("script, style, noscript").remove();
    const visibleText = $("body").text().replace(/\s+/g, " ").trim();
    wordCount = visibleText ? visibleText.split(" ").length : 0;
  }

  // Weighted 0-100 GEO Readiness Score
  let geoScore = 0;
  if (llmsTxtPresent) geoScore += 20;
  if (llmsFullTxtPresent) geoScore += 5;
  if (blockedBots.length === 0) geoScore += 20;
  if (jsonLdTypes.size > 0 && jsonLdInvalidCount === 0) geoScore += 20;
  if (title && metaDescription) geoScore += 10;
  if (canonical && ogTitle) geoScore += 8;
  if (h1 && h2Count >= 2) geoScore += 7;
  if (wordCount >= 300) geoScore += 5;
  if (hasFreshnessSignal) geoScore += 5;

  return {
    checkedAt,
    fetchStatus: pageRes.fetchStatus,
    url: parsed.href,
    hostname: parsed.hostname,
    httpStatus: pageRes.status,
    geoScore,
    llmsTxtPresent,
    llmsTxtChars: llmsTxtPresent ? llmsRes.text.length : 0,
    llmsFullTxtPresent,
    robotsTxtPresent,
    blockedAiBots: blockedBots,
    gptBot: aiCrawlers.GPTBot,
    oaiSearchBot: aiCrawlers["OAI-SearchBot"],
    claudeBot: aiCrawlers.ClaudeBot,
    perplexityBot: aiCrawlers.PerplexityBot,
    googleExtended: aiCrawlers["Google-Extended"],
    jsonLdTypes: Array.from(jsonLdTypes),
    jsonLdInvalidCount,
    title,
    metaDescriptionLength: metaDescription.length,
    hasCanonical: Boolean(canonical),
    hasOgTitle: Boolean(ogTitle),
    h1,
    h2Count,
    wordCount,
    hasFreshnessSignal
  };
}

// Local CLI test mode (runs without Apify runtime)
if (process.argv.includes("--local")) {
  const target = process.argv[process.argv.indexOf("--local") + 1] || "https://alexcruci.github.io/agentforge/";
  const res = await auditSite(target, 10000);
  console.log(JSON.stringify(res, null, 2));
} else {
  const { Actor } = await import("apify");
  await Actor.init();
  const input = (await Actor.getInput()) || {};
  const urls = Array.isArray(input.urls) ? input.urls : [];
  const concurrency = Math.max(1, Math.min(20, Number(input.concurrency) || 5));
  const timeoutMs = Math.max(3000, Math.min(30000, (Number(input.timeoutSecs) || 10) * 1000));

  for (let i = 0; i < urls.length; i += concurrency) {
    const batch = urls.slice(i, i + concurrency);
    const results = await Promise.all(batch.map((u) => auditSite(u, timeoutMs)));
    await Actor.pushData(results);
  }
  await Actor.exit();
}
