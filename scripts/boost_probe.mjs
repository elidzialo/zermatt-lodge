// Live Boost probe (AGENT 2, 31 Dec 2026). Read only: GETs and unsigned POSTs that must be refused. No sign-in, no
// secrets, never creates a checkout or an order. Run by .github/workflows/boost-probe.yml twice a day so a broken
// Boost flow shows up as a failed Action between agent runs, and by hand: `node scripts/boost_probe.mjs`.
// Checks: /ai and the sitemap serve; the package list still says Boost 30 £90 and Boost 3 months £240 (catches a
// price drift in code); public_pages answers JSON; unsigned checkout and cron calls are refused (401); up to 5
// Boost guide pages from the sitemap answer 200. Exit 1 on any failure.
const SITE = process.env.SITE || "https://bookhomes.co.uk";
const FN = process.env.FN || "https://kddhkuwnkkjcnbjegsmc.supabase.co/functions/v1";
const TIMEOUT = 20000;

export const EXPECT_PACKAGES = { boost30: { posts: 30, price_pence: 9000 }, boost90: { posts: 90, price_pence: 24000 } };

// Pure checks, exported for scripts/test_boost_probe.mjs.
export function checkPackages(j) {
  const errs = [];
  const list = Array.isArray(j?.packages) ? j.packages : [];
  for (const [key, want] of Object.entries(EXPECT_PACKAGES)) {
    const p = list.find((x) => x && x.key === key);
    if (!p) { errs.push(`package ${key} missing`); continue; }
    if (p.posts !== want.posts) errs.push(`${key} posts ${p.posts}, expected ${want.posts}`);
    if (p.price_pence !== want.price_pence) errs.push(`${key} price ${p.price_pence}, expected ${want.price_pence}`);
    if ("stripe_price" in p) errs.push(`${key} leaks stripe_price`);
  }
  return errs;
}
export function checkPublicPages(j) {
  const errs = [];
  if (!j || !Array.isArray(j.pages)) errs.push("public_pages has no pages array");
  else for (const p of j.pages) {
    if (!p.listing_slug || !p.topic_slug) errs.push(`page ${p.id} without slugs`);
    for (const k of ["email", "phone", "address", "postcode", "owner_id", "user_id"]) if (k in p) errs.push(`page ${p.id} exposes ${k}`);
  }
  return errs;
}
export function guideUrls(xml, max = 5) {
  const out = [];
  for (const m of String(xml || "").matchAll(/<loc>([^<]+\/guide\/[^<]+)<\/loc>/g)) { out.push(m[1]); if (out.length >= max) break; }
  return out;
}

async function get(url, init = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { redirect: "follow", ...init, signal: ctl.signal, headers: { "User-Agent": "bookhomes-boost-probe", ...(init.headers || {}) } });
    return { status: r.status, text: await r.text() };
  } catch (e) { return { status: 0, text: String(e?.message || e) }; } finally { clearTimeout(t); }
}
// One retry for network blips (pg_net sees a DNS timeout about once a day).
async function getRetry(url, init) { const a = await get(url, init); return a.status === 0 || a.status >= 500 ? get(url, init) : a; }
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };

async function main() {
  const fails = [], ok = (m) => console.log("ok  " + m), bad = (m) => { console.log("BAD " + m); fails.push(m); };
  const ai = await getRetry(`${SITE}/ai`);
  ai.status === 200 && /Boost/.test(ai.text) ? ok("/ai 200") : bad(`/ai ${ai.status}`);
  const sm = await getRetry(`${SITE}/sitemap.xml`);
  const locs = (sm.text.match(/<loc>/g) || []).length;
  sm.status === 200 && locs > 50 ? ok(`sitemap 200, ${locs} urls`) : bad(`sitemap ${sm.status}, ${locs} urls`);
  const pk = await getRetry(`${FN}/bookhomes-seo?action=boost_packages`);
  const pe = pk.status === 200 ? checkPackages(json(pk.text)) : [`status ${pk.status}`];
  pe.length ? bad("boost_packages: " + pe.join("; ")) : ok("boost_packages 200, prices as expected");
  const pp = await getRetry(`${FN}/bookhomes-seo?action=public_pages`);
  const ppj = json(pp.text), ppe = pp.status === 200 ? checkPublicPages(ppj) : [`status ${pp.status}`];
  ppe.length ? bad("public_pages: " + ppe.join("; ")) : ok(`public_pages 200, ${ppj.pages.length} live pages`);
  const post = { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" };
  const co = await getRetry(`${FN}/bookhomes-seo?action=boost_checkout`, post);
  co.status === 401 ? ok("boost_checkout unsigned 401") : bad(`boost_checkout unsigned ${co.status}`);
  const cr = await getRetry(`${FN}/bookhomes-ai-cron`, post);
  cr.status === 401 ? ok("bookhomes-ai-cron without secret 401") : bad(`bookhomes-ai-cron without secret ${cr.status}`);
  for (const u of guideUrls(sm.text)) {
    const g = await getRetry(u);
    g.status === 200 ? ok(`${u.replace(SITE, "")} 200`) : bad(`${u.replace(SITE, "")} ${g.status}`);
  }
  if (fails.length) { console.log(`\n${fails.length} check(s) failed`); process.exit(1); }
  console.log("\nall Boost probes ok");
}

if (import.meta.url === `file://${process.argv[1]}`) main();
