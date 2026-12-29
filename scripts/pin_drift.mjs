// Pin drift: which files an edge function imports (relative imports, followed recursively) changed between the
// commit it is pinned to and HEAD. Edge functions here are thin wrappers importing a pinned raw.githubusercontent URL,
// so a shared file fixed on main (for example the validator in bh_seo_core.ts) only reaches a function when that
// function is redeployed. Run before and after deploys:
//   node scripts/pin_drift.mjs bookhomes-ai=004ba627 bookhomes-seo=57c8a2a
// Exit code 0 always; prints "up to date" or the changed files per function. (Boost AGENT 2, 29 Dec 2026)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function deps(entry, read = (p) => fs.readFileSync(p, "utf8")) {
  const seen = new Set();
  const walk = (p) => {
    if (seen.has(p)) return;
    let s;
    try { s = read(p); } catch { return; }
    seen.add(p);
    for (const m of s.matchAll(/(?:from|import)\s+"(\.\.?\/[^"]+)"/g)) walk(path.posix.normalize(path.posix.join(path.posix.dirname(p), m[1])));
  };
  walk(entry);
  return [...seen].sort();
}

function drift(fn, sha) {
  const files = deps(`supabase/functions/${fn}/index.ts`);
  if (!files.length) return { fn, sha, error: "no such function in the repo" };
  const out = execFileSync("git", ["diff", "--name-only", sha, "HEAD", "--", ...files], { encoding: "utf8" }).trim();
  return { fn, sha, changed: out ? out.split("\n") : [] };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (!args.length) { console.log("usage: node scripts/pin_drift.mjs <function>=<sha> ..."); process.exit(0); }
  for (const a of args) {
    const [fn, sha] = a.split("=");
    const r = drift(fn, sha);
    if (r.error) console.log(`${fn}: ${r.error}`);
    else console.log(r.changed.length ? `${fn} @ ${sha.slice(0, 7)}: ${r.changed.length} changed: ${r.changed.join(", ")}` : `${fn} @ ${sha.slice(0, 7)}: up to date`);
  }
}
