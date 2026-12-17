// BookHomes Boost keyword engine (29 Nov 2026): gathers candidate searches for one listing from every legitimate source we
// have, then scores (intent, relevance, competition), dedupes and applies the host's exclude list (bh_boost_core.ts).
// Works with zero optional keys: Google autocomplete + our own listing/area data + Claude (if ANTHROPIC_API_KEY).
// Optional keys (function secrets), each source runs only when its key exists, and the result says which were used:
//   KEYWORDS_PROVIDER = dataforseo | serpapi, KEYWORDS_API_KEY (DataForSEO: "login:password"; SerpApi: api key)
//     dataforseo: keyword suggestions with UK volume and competition, plus "people also ask" from one SERP
//     serpapi: "people also ask" + related searches for 3 seeds, and Google Trends related queries
//   BING_WEBMASTER_API_KEY: Bing Webmaster Tools related keywords (UK, last 3 months)
//   GOOGLE_TRENDS_API_KEY: the official Google Trends API is invite-only (alpha); noted, not called (no public spec yet)
//   OPENAI_API_KEY / GEMINI_API_KEY / PERPLEXITY_API_KEY: also asked what guests search for
//   Search Console (GSC_SERVICE_ACCOUNT_JSON, read by bh_gsc.ts): pass the `boost_gsc` snapshot as opts.gsc; real queries for
//     other guest needs become candidates and needs with Google impressions rank a little higher (playbook `gscSignals`).
// No Deno or npm imports: runs under Node for tests with a mocked fetch.
import { autocomplete, claude } from "./bh_seo_core.ts";
import { askChatGPT, askClaude, askGemini, askPerplexity } from "./bh_ai_core.ts";
import {
  aiKeywordPrompt, type AreaInfo, type BoostSettings, type KwCandidate, type KwScored, parseBing, parseDataForSeo, parseLines, parseSerpApi,
  scoreKeywords, seedsFor, siteCandidates, SOURCE_LABELS, type SourceNote,
} from "./bh_boost_core.ts";
import { clusterLift, diversify, eventCandidates, extraSeeds, gscSignals, guideFit, intentCluster, isBlocked, notStayKw, offArea, type ResultRow, seasonAdjust } from "./bh_boost_playbook.ts";

export interface KeywordKeys {
  provider?: string; providerKey?: string; bing?: string; trends?: string;
  anthropic?: string; openai?: string; gemini?: string; perplexity?: string;
}
export interface Research { at: string; keywords: KwScored[]; sources: SourceNote[]; seeds: string[] }
type Fetch = typeof fetch;
// deno-lint-ignore no-explicit-any
type J = any;

// The timer is cleared when the call settles, so finished research does not keep the worker (or a test run) alive for
// up to 60 seconds waiting on idle timers.
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timer = new Promise<T>((_, rej) => { t = setTimeout(() => rej(new Error("timeout")), ms); });
  return Promise.race([p, timer]).finally(() => clearTimeout(t));
}
async function getJson(fetcher: Fetch, url: string, init: RequestInit = {}): Promise<J> {
  const r = await fetcher(url, init);
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return JSON.parse(t);
}

export async function research(l: J, s: BoostSettings, nearby: string[], area: AreaInfo | null, keys: KeywordKeys, fetcher: Fetch = fetch, opts: { delayMs?: number; claudeModel?: string; now?: Date; results?: ResultRow[]; gsc?: Parameters<typeof gscSignals>[0] } = {}): Promise<Research> {
  const seeds = seedsFor(l, s, nearby);
  const notes: SourceNote[] = [];
  const all: KwCandidate[] = [];
  const note = (id: string, used: boolean, count: number, n: string) => notes.push({ id, label: SOURCE_LABELS[id] || id, used, count, note: n });
  const city = String(l.city || l.area || "");

  const jobs: [string, () => Promise<KwCandidate[]>][] = [];
  jobs.push(["autocomplete", async () => {
    const ks = await autocomplete(seeds, fetcher, opts.delayMs ?? 250);
    return ks.suggestions.map((x) => ({ q: x.q, sources: ["autocomplete"] }));
  }]);
  const provider = (keys.provider || "").toLowerCase();
  if (keys.providerKey && provider === "dataforseo") {
    jobs.push(["provider", async () => {
      const auth = "Basic " + btoa(keys.providerKey!);
      const h = { authorization: auth, "content-type": "application/json" };
      const sug = await getJson(fetcher, "https://api.dataforseo.com/v3/dataforseo_labs/google/keyword_suggestions/live", {
        method: "POST", headers: h, body: JSON.stringify(seeds.slice(0, 3).map((k) => ({ keyword: k, location_code: 2826, language_code: "en", limit: 40 }))) });
      const paa = await getJson(fetcher, "https://api.dataforseo.com/v3/serp/google/organic/live/advanced", {
        method: "POST", headers: h, body: JSON.stringify([{ keyword: seeds[0], location_code: 2826, language_code: "en", depth: 20 }]) }).catch(() => null);
      return [...parseDataForSeo(sug), ...(paa ? parseDataForSeo(paa) : [])].map((c) => ({ ...c, sources: ["provider"] }));
    }]);
  } else if (keys.providerKey && provider === "serpapi") {
    jobs.push(["provider", async () => {
      const out: KwCandidate[] = [];
      for (const q of seeds.slice(0, 3)) {
        const j = await getJson(fetcher, `https://serpapi.com/search.json?engine=google&gl=uk&hl=en&google_domain=google.co.uk&q=${encodeURIComponent(q)}&api_key=${encodeURIComponent(keys.providerKey!)}`);
        out.push(...parseSerpApi(j).map((c) => ({ ...c, sources: ["provider"] })));
      }
      return out;
    }]);
    jobs.push(["trends", async () => {
      const j = await getJson(fetcher, `https://serpapi.com/search.json?engine=google_trends&geo=GB&data_type=RELATED_QUERIES&q=${encodeURIComponent(seeds[1] || seeds[0])}&api_key=${encodeURIComponent(keys.providerKey!)}`);
      return parseSerpApi(j).filter((c) => c.sources.includes("trends"));
    }]);
  }
  if (keys.bing) {
    jobs.push(["bing", async () => {
      const end = new Date(), start = new Date(Date.now() - 90 * 86400000), d = (x: Date) => x.toISOString().slice(0, 10);
      const out: KwCandidate[] = [];
      for (const q of seeds.slice(0, 3)) {
        const j = await getJson(fetcher, `https://ssl.bing.com/webmaster/api.svc/json/GetRelatedKeywords?q=${encodeURIComponent(q)}&country=gb&language=en-GB&startDate=${d(start)}&endDate=${d(end)}&apikey=${encodeURIComponent(keys.bing!)}`);
        out.push(...parseBing(j));
      }
      return out;
    }]);
  }
  if (keys.anthropic) {
    jobs.push(["ai", async () => {
      const p = aiKeywordPrompt(l, s, nearby);
      const r = await claude(keys.anthropic!, opts.claudeModel || "claude-sonnet-5-5", p.system, p.user, 1800, fetcher);
      const out = parseLines(r.text, 70).map((q) => ({ q, sources: ["ai"] }));
      // "People also ask" style questions via Claude's web search tool
      const w = await askClaude(keys.anthropic!, opts.claudeModel || "claude-sonnet-5-5",
        `Search the web for the questions people ask (Google "People also ask", forums, AI answers) about staying in ${l.area || city}${city && city !== l.area ? ", " + city : ""}: getting there, parking, the area, events and the kind of stay. List 20 of those questions, one per line, no other text.`, fetcher).catch(() => null);
      if (w) out.push(...parseLines(w.text, 25).map((q) => ({ q, sources: ["ai"] })));
      return out;
    }]);
  }
  const ask = `List 20 short searches or questions UK guests use when looking for a place to stay in ${l.area || city}${city && city !== l.area ? ", " + city : ""}${s.audiences.length ? " (" + s.audiences.join(", ") + ")" : ""}. One per line, no other text, no hotel names.`;
  const others: [string, string | undefined, (k: string) => Promise<{ text: string }>][] = [
    ["openai", keys.openai, (k) => askChatGPT(k, "gpt-5-mini", ask, fetcher)],
    ["gemini", keys.gemini, (k) => askGemini(k, "gemini-2.5-flash", ask, fetcher)],
    ["perplexity", keys.perplexity, (k) => askPerplexity(k, "sonar", ask, fetcher)],
  ];
  const aiOthers = others.filter((o) => o[1]);
  if (aiOthers.length) {
    jobs.push(["ai_more", async () => {
      const rs = await Promise.allSettled(aiOthers.map(([, k, f]) => withTimeout(f(k!), 45000)));
      const out: KwCandidate[] = [];
      rs.forEach((r) => { if (r.status === "fulfilled") out.push(...parseLines(r.value.text, 25).map((q) => ({ q, sources: ["ai"] }))); });
      return out;
    }]);
  }

  const res = await Promise.allSettled(jobs.map(([, f]) => withTimeout(f(), 60000)));
  let aiCount = 0, aiUsed = false;
  res.forEach((r, i) => {
    const id = jobs[i][0];
    if (id === "ai" || id === "ai_more") {
      if (r.status === "fulfilled") { aiUsed = aiUsed || r.value.length > 0; aiCount += r.value.length; all.push(...r.value); }
      return;
    }
    if (r.status === "fulfilled") { all.push(...r.value); note(id, r.value.length > 0, r.value.length, r.value.length ? "OK" : "returned nothing"); }
    else note(id, false, 0, `failed (${(r.reason as Error)?.message?.slice(0, 60) || "error"})`);
  });
  if (keys.anthropic || aiOthers.length) note("ai", aiUsed, aiCount, aiUsed ? `asked ${["Claude", ...aiOthers.map((o) => o[0])].filter((x, i) => i || keys.anthropic).join(", ")}` : "no answer");
  else note("ai", false, 0, "skipped: no AI key set");
  const site = siteCandidates(l, s, area);
  all.push(...site);
  // Playbook (AGENT 1, bh_boost_playbook.ts): verified upcoming events for this area and season-aware extra needs.
  const now = opts.now ?? new Date();
  const ev = eventCandidates(area?.slug || String(l.city || l.area || ""), now);
  all.push(...ev, ...extraSeeds(l, now).map((q) => ({ q, sources: ["site"] })));
  notes.push({ id: "events", label: "Upcoming events (dated, sourced)", used: ev.length > 0, count: ev.length, note: ev.length ? "events inside their search window" : "no verified event in its search window" });
  note("site", true, site.length, "listing facts and BookHomes area data");
  if (!keys.providerKey || !["dataforseo", "serpapi"].includes(provider)) note("provider", false, 0, "skipped: no KEYWORDS_PROVIDER / KEYWORDS_API_KEY");
  if (provider !== "serpapi" || !keys.providerKey) note("trends", false, 0, keys.trends ? "skipped: the official Google Trends API is invite-only and not wired yet" : "skipped: no Trends access (works through SerpApi when set)");
  if (!keys.bing) note("bing", false, 0, "skipped: no BING_WEBMASTER_API_KEY");
  const gs = gscSignals(opts.gsc, area?.slug || String(l.city || l.area || ""));
  all.push(...gs.cands);
  const gsLift = Object.keys(gs.lift).length;
  if (!opts.gsc?.ok_day) note("search_console", false, 0, opts.gsc ? "connected, no data yet" : "skipped: not connected (GSC_SERVICE_ACCOUNT_JSON)");
  else note("search_console", gs.cands.length + gsLift > 0, gs.cands.length, gs.posts ? `${gs.cands.length} real Google searches for needs without a post yet; ${gsLift} needs with Google impressions ranked up` : "no Boost posts in this area in Google data yet");
  if (s.targets.length) note("host", true, s.targets.length, "your target keywords");

  // Results feedback (AGENT 1): guest needs whose live Boost posts send more guests to listings rank a little higher.
  const { lift } = clusterLift(opts.results ?? []);
  const liftN = Object.keys(lift).length;
  notes.push({ id: "results", label: "What worked in Boost Results", used: liftN > 0, count: liftN,
    note: liftN ? "guest needs ranked by clicks and enquiries from live posts" : "not enough post traffic yet" });
  const scored = scoreKeywords(all, {
    area: String(l.area || l.city || ""), city, nearby, audiences: s.audiences, targets: s.targets, excludes: s.excludes, type: l.property_type,
  }).filter((k) => !isBlocked(k.q)) // playbook safety list (community safety rule, junk), also for host targets
    // not a short stay (sales, flat shares, student halls, shops) or autocomplete that drifted to another place; host targets stay
    .filter((k) => k.target || (!notStayKw(k.q) && !offArea(k, [String(l.area || ""), city, ...nearby])))
    .map((k) => ({ ...k, score: Math.max(0, Math.min(100, k.score + Math.round(100 * seasonAdjust(k.q, now)) + (lift[intentCluster(k.q)] ?? 0) + (gs.lift[intentCluster(k.q)] ?? 0) + guideFit(k.q))) }))
    .sort((a, b) => b.score - a.score || a.q.localeCompare(b.q));
  // One guest need per post: the planner sees at most 6 keywords per intent cluster first (Google: no pages per query variant).
  const keywords = diversify(scored, 6);
  return { at: new Date().toISOString(), keywords, sources: notes, seeds };
}
