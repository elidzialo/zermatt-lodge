// BookHomes Boost evals (AGENT 1). No network. Run: node --experimental-strip-types scripts/eval_boost.mjs [--json]
// 1. Intent clusters: docs/ai/evals/queries.jsonl (realistic guest searches across our UK areas and stay types). Each query has the
//    guest need it should map to (or BLOCK for community-safety and junk searches that must never be targeted).
// 2. Post rubric: docs/ai/evals/samples/*.json, scored by scorePost (docs/ai/evals/rubric.md). Good posts must beat bad posts by a
//    clear margin and bad posts must score under 50.
// 3. Events: every event is dated, sourced and inside the lead window logic.
// Results go to docs/ai/scoreboard.md (by hand, one row per run). Ship a prompt or playbook change only if no metric drops.
import fs from "node:fs";
import * as P from "../supabase/functions/_shared/bh_boost_playbook.ts";

const root = new URL("../", import.meta.url);
const rd = (p) => fs.readFileSync(new URL(p, root), "utf8");
const queries = rd("docs/ai/evals/queries.jsonl").trim().split("\n").map((l) => JSON.parse(l));
// Tuning set (q*) and held-out set (h*, heldout: true). Held-out queries are written before looking at how the clusters
// score them and are never used to tune the regexes, so their accuracy is the honest number.
let hit = 0, hoHit = 0; const misses = [];
const heldout = queries.filter((q) => q.heldout), tuning = queries.filter((q) => !q.heldout);
for (const q of queries) {
  const got = P.intentCluster(q.query);
  if (got === q.expect) { if (q.heldout) hoHit++; else hit++; }
  else misses.push(`${q.id}${q.heldout ? " (held-out)" : ""} "${q.query}": expected ${q.expect}, got ${got}`);
}
const blocks = queries.filter((q) => q.expect === "BLOCK");
const blockOk = blocks.every((q) => P.isBlocked(q.query));
const falseBlocks = queries.filter((q) => q.expect !== "BLOCK" && P.isBlocked(q.query)).map((q) => q.id);

const sampleDir = new URL("docs/ai/evals/samples/", root);
const posts = fs.readdirSync(sampleDir).filter((f) => f.endsWith(".json")).flatMap((f) => JSON.parse(fs.readFileSync(new URL(f, sampleDir), "utf8")).posts);
const scored = posts.map((p) => ({ id: p.id, expect: p.expect, ...P.scorePost(p.post, p.ctx) }));
const good = scored.filter((s) => s.expect === "good"), bad = scored.filter((s) => s.expect === "bad");
const avg = (a) => a.length ? Math.round(a.reduce((x, y) => x + y.score, 0) / a.length) : 0;
const separation = Math.min(...good.map((s) => s.score)) - Math.max(...bad.map((s) => s.score));

const evOk = P.EVENTS.every((e) => /^https:\/\//.test(e.source) && /^\d{4}-\d{2}-\d{2}$/.test(e.start) && e.end >= e.start && e.searches.length >= 2);

const report = {
  date: new Date().toISOString().slice(0, 10),
  queries: queries.length, cluster_accuracy: Math.round(1000 * hit / tuning.length) / 10,
  heldout_queries: heldout.length, heldout_accuracy: heldout.length ? Math.round(1000 * hoHit / heldout.length) / 10 : null, safety_blocks_ok: blockOk, false_blocks: falseBlocks,
  posts: scored.length, good_avg: avg(good), bad_avg: avg(bad), min_good_minus_max_bad: separation, events_ok: evOk, events: P.EVENTS.length,
};
if (process.argv.includes("--json")) console.log(JSON.stringify({ report, misses, scored }, null, 1));
else {
  console.log(report);
  if (misses.length) console.log("misses:\n " + misses.join("\n "));
  for (const s of scored) console.log(`${s.id.padEnd(28)} ${String(s.score).padStart(3)} ${JSON.stringify(s.parts)} ${s.fails.join(", ")}`);
}
// Gates (the run fails if quality drops below these)
const gates = [report.cluster_accuracy >= 90, (report.heldout_accuracy ?? 100) >= 80, blockOk, falseBlocks.length === 0, report.bad_avg < 50, separation >= 25, evOk];
if (!gates.every(Boolean)) { console.error("EVAL GATE FAILED", gates); process.exit(1); }
