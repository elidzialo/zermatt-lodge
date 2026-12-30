// Boost design harness (AGENT 3). Screenshots every Boost screen of /ai/app and the /ai pages at 390 and 1440,
// with a fake Supabase client and made-up data: no network, no real accounts, no payments.
// Usage: node scripts/boost_shots.mjs OUTDIR [filter]   (serves files from the repo root, so edits show without a build)
import { createRequire } from "module";
const { chromium } = createRequire(import.meta.url)("playwright");
import fs from "fs";
import path from "path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = process.argv[2] || "shots"; const FILTER = process.argv[3] || "";
fs.mkdirSync(OUT, { recursive: true });

const FAKE_SB = `window.supabase={createClient:function(){var s={access_token:"x",user:{email:"host@example.com"}};return{auth:{
getSession:function(){return Promise.resolve({data:{session:s}})},onAuthStateChange:function(cb){setTimeout(function(){cb("INITIAL_SESSION",s)},0);return{data:{subscription:{unsubscribe:function(){}}}}},
signOut:function(){return Promise.resolve({})},signInWithPassword:function(){return Promise.resolve({})},signUp:function(){return Promise.resolve({})}}}}};`;

const day = (i) => { const d = new Date(Date.UTC(2026, 10, 26 + i)); return d.toISOString().slice(0, 10); };
const set = (o) => Object.assign({ targets: ["family house liverpool"], excludes: ["student"], audiences: ["families"], tone: "warm", picked: [], prompt: "", review_first: false }, o || {});
const PK = [{ key: "boost30", label: "Boost 30", price_pence: 9000, posts: 30, blurb: "30 posts over about 30 days" },
  { key: "boost90", label: "Boost 3 months", price_pence: 24000, posts: 90, save_pence: 3000, blurb: "90 posts over about 3 months" }];
const RUNO = { id: "o1", package: "boost30", status: "publishing", posts: 30, live: 9, paid_at: day(18) + "T10:00:00Z", drip_start: day(18), pause_days_left: 60 };
function status(kind) {
  const L = [
    { id: 41, title: "Family house with parking", area: "Allerton, Liverpool", status: "live", boostable: true, own: true, settings: set(), orders: [] },
    { id: 42, title: "Sunny 2-bed flat near the park", area: "Didsbury", status: "live", boostable: true, own: true, settings: set({ targets: [] }), orders: [RUNO] },
    { id: 43, title: "Studio by the river", area: "Chester", status: "pending", boostable: false, own: true, settings: set(), orders: [] }
  ];
  if (kind === "empty") L.length = 0;
  if (kind === "fresh") L[0].orders = [Object.assign({}, RUNO, { id: "o2", status: "paid", live: 0, paid_at: day(31) + "T10:00:00Z", drip_start: null })];
  if (kind === "writing") L[0].orders = [Object.assign({}, RUNO, { id: "o2", status: "writing", live: 0, paid_at: day(30) + "T10:00:00Z", drip_start: null })];
  if (kind === "failed") L[0].orders = [Object.assign({}, RUNO, { id: "o4", status: "failed", live: 4 })];
  if (kind === "hold") { L[2].status = "paused"; L[2].orders = [Object.assign({}, RUNO, { id: "o3", offline_at: day(28) })]; }
  return { listings: L, packages: PK, writer_ready: false, is_admin: false,
    audiences: { families: "Families", couples: "Couples", groups: "Groups and friends", business: "Work trips", events: "Events and concerts", pets: "Dog owners" },
    tones: { warm: "Warm, friendly and welcoming", calm: "Calm, clear and simple", lively: "Lively, upbeat and fun", premium: "Premium, polished and quiet" } };
}
const KW = ["family house liverpool with parking", "where to stay near anfield", "liverpool christmas markets 2026", "dog friendly stay allerton", "things to do in allerton",
  "is sefton park safe at night", "best area to stay in liverpool for families", "liverpool one parking overnight", "self catering liverpool sleeps 8", "allerton to city centre bus",
  "holiday home with garden liverpool", "group stay liverpool 8 people", "quiet stay near sefton park"].map((q, i) => ({ q, kind: i % 4 === 1 ? "question" : "keyword" }));
const RESEARCH = { keywords: KW, sources: [{ id: "autocomplete", used: true }, { id: "site", used: true }, { id: "events", used: true }] };
function results(kind) {
  if (kind === "none") return { totals: {}, days: [], posts: [] };
  const v = [0,0,1,0,2,1,0,1,3,2,1,2,4,3,2,5,6,4,8,7,9,6,11,10,8,12,14,11,13,16];
  const days = v.map((n, i) => ({ day: day(i), views: n, clicks: Math.floor(n / 4), enquiries: i === 25 ? 1 : 0 }));
  const posts = Array.from({ length: 12 }, (_, i) => ({ id: 100 + i, title: ["Where to stay near Anfield with a family", "Didsbury for a weekend: parks, cafes and trams", "Parking near the flat: what guests ask", "Manchester Christmas Markets from Didsbury", "Is Didsbury good for families?", "Getting to the Etihad from Didsbury", "Dog walks near the flat", "A quiet base for work trips", "Rainy day ideas near Didsbury", "Late arrival: what is open nearby", "Fletcher Moss gardens with children", "Which tram stop for the flat"][i],
    status: i < 9 ? "published" : "queued", views: i < 9 ? [52, 31, 22, 18, 14, 9, 6, 3, 1][i] : 0, clicks: i < 9 ? [9, 6, 4, 3, 2, 1, 1, 0, 0][i] : 0, enquiries: i === 0 ? 1 : 0, url: "/stay/p" + i, published_at: day(18 + i) }));
  return { totals: { views: 156, clicks: 26, enquiries: 1, bookings: 0 }, days, posts,
    sources: [{ source: "google", n: 98, clicks: 17 }, { source: "ai", n: 27, clicks: 5 }, { source: "bing", n: 18, clicks: 3 }, { source: "direct", n: 13, clicks: 1 }],
    change: { views: { pct: 64, label: "Views up 64% on the 30 days before" }, clicks: { pct: 30, label: "Clicks up 30%" } }, note: "Views are counted once per visitor per day. Bots are left out." };
}

const SCEN = [
  // name, status kind, results kind, research mode, steps(page)
  ["listings", "", "", "", null],
  ["empty", "empty", "", "", null],
  ["error", "error", "", "", null],
  ["loading", "slow", "", "", null],
  ["tool", "", "", "ok", (p) => open(p, 41)],
  ["tool-kwloading", "", "", "slow", (p) => open(p, 41)],
  ["tool-running", "", "", "ok", (p) => open(p, 42, "tool")],
  ["prompt", "", "", "ok", (p) => open(p, 41, "prompt")],
  // Prompt with one idea added (toggle state).
  ["prompt-idea", "", "", "ok", async (p) => { await open(p, 41, "prompt"); await p.click('[data-ex="0"]'); await p.click('[data-ex="2"]'); await p.click('[data-ex="2"]'); await p.waitForTimeout(300);
    const v = await p.$eval("#bbPrompt", (t) => t.value), pr = await p.$$eval("[data-ex]", (b) => b.map((x) => x.getAttribute("aria-pressed")).join(","));
    if (v !== "Focus on families visiting for a long weekend, and mention parking and what is close by." || pr !== "true,false,false,false") throw new Error("idea toggle: " + v + " / " + pr); }],
  ["results", "", "full", "ok", (p) => open(p, 42)],
  ["results-before", "", "none", "ok", (p) => open(p, 41, "results")],
  ["results-loading", "", "slow", "ok", (p) => open(p, 42)],
  ["notlive", "", "", "ok", (p) => open(p, 43)],
  ["onhold", "hold", "", "ok", (p) => open(p, 43)],
  // Airbnb suggestions (Prompt tab, folded box): result, writer off, and too-short text.
  ["airbnb", "", "", "ok", (p) => air(p, AIR_TXT), "ok"],
  ["airbnb-off", "", "", "ok", (p) => air(p, AIR_TXT), "off"],
  ["airbnb-short", "", "", "ok", (p) => air(p, "Lovely house."), "ok"],
  // Checkout return: back from Stripe with ?boost=paid (boost_confirm stubbed).
  ["paid", "", "full", "ok", (p) => p.waitForTimeout(1200), "", "?boost=paid&order=o1#boost=42"],
  // First Boost just paid (no posts yet), and a day later while posts are written.
  ["paid-first", "fresh", "none", "ok", (p) => p.waitForTimeout(1200), "", "?boost=paid&order=o2#boost=41"],
  ["results-way", "writing", "none", "ok", (p) => open(p, 41, "results")],
  // A paid Boost the worker marked failed: Tool, Prompt and Results (no second payment offered).
  ["failed-listings", "failed", "", "", null],
  ["failed-tool", "failed", "", "ok", (p) => open(p, 41, "tool")],
  ["failed-prompt", "failed", "", "ok", (p) => open(p, 41, "prompt")],
  ["failed-results", "failed", "full", "ok", (p) => open(p, 41, "results")],
];
const AIR_TXT = "Spacious family house in Allerton with free parking for two cars. Sleeps 8 in 4 bedrooms. Big kitchen, garden, fast wifi. 10 minutes to Sefton Park, 20 minutes to the city centre by bus. Self check-in with a lockbox.";
const AIR_OUT = { title: "Allerton family house, 4 bedrooms, free parking", summary: "A calm 4-bedroom house in Allerton that sleeps 8, with free parking for two cars and a garden. Sefton Park is a 10-minute walk and the bus gets you to the city centre in about 20 minutes. Self check-in, fast wifi and a big kitchen for family meals.",
  tips: ["Say how many beds and what sizes in the first lines.", "Mention the garden is enclosed only if it is.", "Put self check-in near the top: late arrivals look for it."], missing: ["Is there a cot or high chair?", "How far is the nearest shop?", "Can we park a van?"],
  note: "Suggestions only: copy what you like into Airbnb yourself. We never log in to or change your Airbnb listing." };
async function air(p, txt, noClick) {
  await open(p, 41, "prompt");
  await p.click(".bb-opt summary"); await p.fill("#bbAir", txt);
  if (!noClick) { await p.click("[data-air]"); await p.waitForTimeout(600); }
  await p.evaluate(() => { const d = document.querySelector(".bb-opt"); if (d) d.scrollIntoView(); });
}
async function open(p, id, tab) {
  await p.waitForFunction(() => window.BHBoost && window.BHBoost.state());
  await p.evaluate(([id, tab]) => window.BHBoost.open(id, tab), [id, tab]);
  await p.waitForTimeout(900);
}
const PAGES = ["/ai", "/ai/pricing", "/ai/for-airbnb-hosts", "/ai/for-property-managers", "/ai/ai-search-for-holiday-lets", "/ai/chatgpt-visibility-for-holiday-lets"];

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "application/javascript", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".ico": "image/x-icon" };
function file(u) {
  let p = decodeURIComponent(new URL(u).pathname);
  let f = path.join(ROOT, p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  else if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f += ".html";
  return fs.existsSync(f) ? f : null;
}
const report = [];
const browser = await chromium.launch();
for (const w of [390, 1440]) {
  const run = async (name, url, sc) => {
    if (FILTER && !name.includes(FILTER)) return;
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 } });
    const p = await ctx.newPage(); const errs = [];
    p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/status of (404|500)/.test(m.text())) errs.push(m.text()); });
    p.on("dialog", (d) => { errs.push("dialog: " + d.message()); d.dismiss(); });
    await p.route("**/*", async (r) => {
      const u = r.request().url();
      if (u.includes("supabase-js")) return r.fulfill({ contentType: "application/javascript", body: FAKE_SB });
      if (u.includes("/functions/v1/")) {
        const b = JSON.parse(r.request().postData() || "{}"), j = (o, s) => r.fulfill({ status: s || 200, contentType: "application/json", body: JSON.stringify(o) });
        const [st, rs, kw] = sc || [];
        if (b.action === "me") return j({ data: { use_data: true, needs_notice: false } });
        if (b.action === "boost_status") { if (st === "error") return j({ error: "Server error" }, 500); if (st === "slow") await new Promise((x) => setTimeout(x, 20000)); return j(status(st)); }
        if (b.action === "boost_research") { if (kw === "slow") await new Promise((x) => setTimeout(x, 20000)); return j({ research: RESEARCH }); }
        if (b.action === "boost_results") { if (rs === "slow") await new Promise((x) => setTimeout(x, 20000)); return j(results(rs)); }
        if (b.action === "boost_airbnb") { if (sc[5] === "off") return j({ needs_setup: true, message: "The AI writer switches on soon." }); if ((b.text || "").length < 80) return j({ error: "Paste your Airbnb title and description (at least a few sentences). We never log in to Airbnb." }, 400); return j(AIR_OUT); }
        if (b.action === "boost_save") return j({ settings: b.settings, saved_at: new Date().toISOString() });
        return j({ ok: true });
      }
      const h = new URL(u).host;
      if (new URL(u).pathname.startsWith("/api/")) return r.fulfill({ status: 204, body: "" });
      if (h === "localhost" || h === "bookhomes.co.uk") { const f = file(u); if (f) return r.fulfill({ path: f, contentType: MIME[path.extname(f)] || "application/octet-stream" }); errs.push("404 " + u); return r.fulfill({ status: 404, body: "" }); }
      return r.fulfill({ status: 204, body: "" });
    });
    await p.goto("https://bookhomes.co.uk" + url, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(sc && sc[0] === "slow" ? 600 : 700);
    if (sc && sc[4]) await sc[4](p);
    const sw = await p.evaluate(() => { const els = [document.documentElement, document.querySelector(".bb-box"), document.querySelector(".bb-bd")].filter(Boolean); return els.map((e) => e.scrollWidth - e.clientWidth); });
    const small = await p.evaluate(() => Array.from(document.querySelectorAll(".bb-m button, .bb-m a, .bb-m select, .bb-m input[type=text], .bb-m textarea, .bb-m label.bb-sg, .bb-m .bb-tog label")).filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 44 && getComputedStyle(e).visibility !== "hidden"; }).map((e) => (e.className || e.tagName) + ":" + Math.round(e.getBoundingClientRect().height) + ":" + (e.textContent || "").trim().slice(0, 24)));
    const fn = `${name}-${w}.png`;
    // Sheet: shoot the scrolled content full length by un-fixing the box for the shot.
    if (await p.$(".bb-m")) await p.addStyleTag({ content: ".bb-m{position:absolute!important;inset:0 auto auto 0!important;width:100%!important;height:auto!important;min-height:100%}.bb-box{max-height:none!important;height:auto!important}.bb-bd{overflow:visible!important;max-height:none!important}body{overflow:visible!important}" });
    await p.screenshot({ path: path.join(OUT, fn), fullPage: true });
    report.push({ shot: fn, sideways: sw, errors: errs, small: small.slice(0, 12) });
    await ctx.close();
  };
  for (const s of SCEN) await run(s[0], "/ai/app" + (s[6] || ""), [s[1], s[2], s[3], null, s[4], s[5]]);
  for (const u of PAGES) await run("page" + u.replace(/\//g, "_"), u, null);
}
await browser.close();
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
for (const r of report) console.log(r.shot, "sw:" + r.sideways.join("/"), r.errors.length ? "ERR " + r.errors.join(" | ").slice(0, 200) : "", r.small.length ? "small:" + r.small.length : "");
