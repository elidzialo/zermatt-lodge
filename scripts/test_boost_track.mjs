// Boost attribution in the browser (assets/bh-track.js, BOOST.md "Tracking"), AGENT 2, 22 Dec 2026.
// Runs the real script in a small fake browser (node:vm) and checks what it sends to /api/boost:
// one view per post per tab, a click only on the post's own listing link, enquiry and booking once per tab and only
// within 2 hours of that click, referrer host or utm_source only (no ids), nothing at all with Do Not Track or off-site.
// Run: node scripts/test_boost_track.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { webcrypto } from "node:crypto";

const SRC = fs.readFileSync(new URL("../assets/bh-track.js", import.meta.url), "utf8");
const BOOKED = fs.readFileSync(new URL("../assets/booked.js", import.meta.url), "utf8");

function store(map) {
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}
function el(tag, attrs = {}) {
  return {
    tag, id: attrs.id || "", attrs,
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    closest(sel) {
      const parts = sel.split(",").map((s) => s.trim());
      return parts.some((s) => (s === "a[href]" && tag === "a" && "href" in attrs) || s === "#" + this.id) ? this : null;
    },
  };
}

// One "page load" in a tab. The tab (sessionStorage, localStorage, clock) is shared between loads.
function load(tab, { url, referrer = "", post = null, dnt = false, stay = null }) {
  const u = new URL(url);
  const sent = [];
  const listeners = {};
  const winListeners = {};
  const main = post ? el("main", { "data-boost-post": String(post.id), "data-listing-url": post.listing }) : null;
  const document = {
    readyState: "complete", visibilityState: "visible", referrer,
    querySelector: (s) => (s === "main[data-boost-post]" ? main : null),
    addEventListener: (t, f) => (listeners[t] = listeners[t] || []).push(f),
  };
  const navigator = {
    doNotTrack: dnt ? "1" : null, language: "en-GB",
    sendBeacon: (to, body) => { sent.push({ to, body: JSON.parse(body) }); return true; },
  };
  const window = {
    STAY: stay, innerWidth: 390,
    addEventListener: (t, f) => (winListeners[t] = winListeners[t] || []).push(f),
  };
  const ctx = {
    window, document, navigator, location: { hostname: u.hostname, pathname: u.pathname, search: u.search },
    localStorage: store(tab.local), sessionStorage: store(tab.session), crypto: webcrypto,
    screen: { width: 390 }, performance: { getEntriesByType: () => [] },
    URL, URLSearchParams, JSON, Math, Uint8Array, String, Array,
    setTimeout: () => 0, setInterval: () => 0, clearInterval: () => {},
    fetch: () => Promise.resolve({}), __now: () => tab.now,
  };
  window.window = window; window.crypto = webcrypto; window.localStorage = ctx.localStorage; window.sessionStorage = ctx.sessionStorage;
  window.fetch = ctx.fetch;
  vm.createContext(ctx);
  vm.runInContext("Date.now = function () { return __now(); };", ctx);
  vm.runInContext(SRC, ctx);
  const fire = (type, target) => (listeners[type] || []).forEach((f) => f({ target }));
  const boost = () => sent.filter((s) => s.to === "/api/boost").map((s) => s.body);
  return { sent, boost, fire, window };
}
const newTab = () => ({ local: new Map(), session: new Map(), now: Date.UTC(2026, 11, 22, 12) });
const SITE = "https://bookhomes.co.uk";
const POST = { id: 77, listing: "/stays/flat-in-salford" };

// 1. A view on a post page, once per tab (reload does not count again); referrer host only.
{
  const tab = newTab();
  const a = load(tab, { url: SITE + "/flat-in-salford/guide/parking", referrer: "https://www.google.co.uk/search?q=x", post: POST });
  assert.deepEqual(a.boost(), [{ e: "view", p: 77, r: "www.google.co.uk" }]);
  const b = load(tab, { url: SITE + "/flat-in-salford/guide/parking", post: POST });
  assert.equal(b.boost().length, 0, "reload counted a second view");
  // the post id travels, never a visitor or session id
  assert.ok(a.boost().every((x) => !("vid" in x) && !("sid" in x)));
}

// 2. Click: only a link to the post's own listing counts (query and hash ignored), and it starts the 2-hour window.
{
  const tab = newTab();
  const p = load(tab, { url: SITE + "/flat-in-salford/guide/parking", post: POST });
  p.fire("click", el("a", { href: "/stays/other-home" }));
  assert.equal(p.boost().filter((x) => x.e === "click").length, 0, "click on another listing counted");
  assert.equal(tab.session.get("bh_boost"), undefined);
  p.fire("click", el("a", { href: POST.listing + "?from=guide#book" }));
  assert.deepEqual(p.boost().filter((x) => x.e === "click"), [{ e: "click", p: 77, r: "" }]);
  assert.equal(JSON.parse(tab.session.get("bh_boost")).p, 77);

  // 3. Enquiry on the listing page (Reserve), once per tab.
  const l = load(tab, { url: SITE + POST.listing, stay: { slug: "flat-in-salford" } });
  l.fire("click", el("button", { id: "reserveBtn" }));
  l.fire("click", el("button", { id: "mbookBtn" }));
  assert.deepEqual(l.boost(), [{ e: "enquiry", p: 77, r: "" }]);
  // the site's own analytics still gets reserve_click both times (not the Boost counter)
  assert.equal(l.sent.filter((s) => s.to === "/api/collect" && s.body.e === "reserve_click").length, 2);

  // 4. Booking (booked.js calls bhBoost("booking") after Stripe confirms), once per tab.
  tab.now += 30 * 60e3;
  const k = load(tab, { url: SITE + "/stays/booked/?session_id=cs_test_abc" });
  k.window.bhBoost("booking", "cs_test_abc123XYZ"); k.window.bhBoost("booking", "cs_test_abc123XYZ");
  // the Stripe session id travels with a booking only, so the server can check the booking is real and paid
  assert.deepEqual(k.boost(), [{ e: "booking", p: 77, r: "", s: "cs_test_abc123XYZ" }]);
  const k2 = load(tab, { url: SITE + "/stays/booked/" });
  k2.window.bhBoost("enquiry", "cs_test_abc123XYZ");
  assert.equal(k2.boost().length, 0, "enquiry already counted in this window");

  // A new click from the post opens a fresh window for one more enquiry.
  const p2 = load(tab, { url: SITE + "/flat-in-salford/guide/parking", post: POST });
  p2.fire("click", el("a", { href: POST.listing }));
  const l2 = load(tab, { url: SITE + POST.listing, stay: { slug: "flat-in-salford" } });
  l2.fire("click", el("button", { id: "reserveBtn" }));
  assert.equal(l2.boost().filter((x) => x.e === "enquiry").length, 1);
}

// 5. After 2 hours the click no longer earns an enquiry or booking.
{
  const tab = newTab();
  const p = load(tab, { url: SITE + "/flat-in-salford/guide/parking", post: POST });
  p.fire("click", el("a", { href: POST.listing }));
  tab.now += 2 * 3600e3 + 1;
  const k = load(tab, { url: SITE + "/stays/booked/?session_id=cs_test_abc" });
  k.window.bhBoost("booking"); k.window.bhBoost("enquiry");
  assert.equal(k.boost().length, 0, "stale click still attributed");
}

// 5b. A booking with a malformed session id is sent without it (the server then does not count it); an enquiry
// never carries one.
{
  const tab = newTab();
  const p = load(tab, { url: SITE + "/flat-in-salford/guide/parking", post: POST });
  p.fire("click", el("a", { href: POST.listing }));
  const k = load(tab, { url: SITE + "/stays/booked/" });
  k.window.bhBoost("booking", "cs_test_<script>"); k.window.bhBoost("enquiry", "cs_test_abc123XYZ");
  assert.deepEqual(k.boost(), [{ e: "booking", p: 77, r: "" }, { e: "enquiry", p: 77, r: "" }]);
}

// 6. No post click in this tab: a booking is not credited to Boost.
{
  const tab = newTab();
  const k = load(tab, { url: SITE + "/stays/booked/?session_id=cs_test_abc" });
  k.window.bhBoost("booking");
  assert.equal(k.boost().length, 0);
}

// 7. Source: utm_source when there is no referrer; Google AI (googsrc=ai-uk) only from a Google host.
{
  let t = load(newTab(), { url: SITE + "/flat-in-salford/guide/parking?utm_source=chatgpt.com", post: POST });
  assert.equal(t.boost()[0].r, "chatgpt.com");
  t = load(newTab(), { url: SITE + "/flat-in-salford/guide/parking?googsrc=ai-uk", referrer: "https://www.google.com/", post: POST });
  assert.equal(t.boost()[0].r, "google-ai-uk");
  t = load(newTab(), { url: SITE + "/flat-in-salford/guide/parking?googsrc=ai-uk", referrer: "https://example.org/", post: POST });
  assert.equal(t.boost()[0].r, "example.org", "shared googsrc link counted as Google AI");
  t = load(newTab(), { url: SITE + "/flat-in-salford/guide/parking?utm_source=" + "x".repeat(200), post: POST });
  assert.ok(t.boost()[0].r.length <= 60);
}

// 8. Nothing at all with Do Not Track, off the live domain, or on host/admin pages.
{
  for (const o of [
    { url: SITE + "/flat-in-salford/guide/parking", dnt: true },
    { url: "https://zermatt-lodge-abc.vercel.app/flat-in-salford/guide/parking" },
    { url: SITE + "/host/#boost=45" },
  ]) {
    const t = load(newTab(), { ...o, post: POST });
    t.fire("click", el("a", { href: POST.listing }));
    t.window.bhBoost("booking");
    assert.equal(t.sent.length, 0, "sent with tracking off: " + o.url);
  }
}

// 9. booked.js credits a Boost booking only after the server says the booking is paid.
{
  const i = BOOKED.indexOf('bhBoost("booking", sid)');
  assert.ok(i > 0, "booked.js no longer calls bhBoost(\"booking\", sid)");
  assert.equal(BOOKED.split('bhBoost("booking"').length, 2, "booked.js calls bhBoost(\"booking\") more than once");
  const paid = BOOKED.indexOf('j.status === "paid"');
  assert.ok(paid > 0 && paid < i && i - paid < 200, "bhBoost(\"booking\") is not inside the paid branch");
}

console.log("boost track ok");
