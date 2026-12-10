// Tests for supabase/functions/_shared/bh_gsc.ts (Search Console, read only). No network: fetch is mocked.
// Run: node --experimental-strip-types scripts/test_gsc.mjs
import assert from "node:assert/strict";
import { generateKeyPairSync, createVerify } from "node:crypto";
import * as G from "../supabase/functions/_shared/bh_gsc.ts";

// config: optional, skipped when absent or broken
assert.equal(G.gscConfig(() => undefined), null);
assert.equal(G.gscConfig((k) => (k === "GSC_SERVICE_ACCOUNT_JSON" ? "{not json" : undefined)), null);
assert.equal(G.gscConfig((k) => (k === "GSC_SERVICE_ACCOUNT_JSON" ? '{"client_email":"a@b"}' : undefined)), null);
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" });
const saJson = JSON.stringify({ client_email: "boost@x.iam.gserviceaccount.com", private_key: pem });
const cfg = G.gscConfig((k) => (k === "GSC_SERVICE_ACCOUNT_JSON" ? saJson : undefined));
assert.equal(cfg.site, "sc-domain:bookhomes.co.uk");
assert.equal(G.gscConfig((k) => ({ GSC_SERVICE_ACCOUNT_JSON: saJson, GSC_SITE_URL: "https://bookhomes.co.uk/" })[k]).site, "https://bookhomes.co.uk/");

// range and once a day
const now = new Date("2026-12-10T11:00:00Z");
assert.deepEqual(G.gscRange(now), { start: "2026-11-10", end: "2026-12-07" });
assert(G.gscDue(null, now)); assert(G.gscDue({ day: "2026-12-09" }, now)); assert(!G.gscDue({ day: "2026-12-10" }, now));

// body: guide pages only; AI scope has no `type`
const web = G.gscBody({ start: "a", end: "b" }, ["page"]);
assert.equal(web.type, "web"); assert(!("scope" in web));
assert.equal(web.dimensionFilterGroups[0].filters[0].expression, "/guide/");
const ai = G.gscBody({ start: "a", end: "b" }, ["page"], "generativeAi");
assert.equal(ai.scope, "generativeAi"); assert(!("type" in ai));

// paths
assert.equal(G.guidePath("https://bookhomes.co.uk/zermatt-lodge/guide/family-stay/"), "/zermatt-lodge/guide/family-stay");
assert.equal(G.guidePath("https://www.bookhomes.co.uk/Zermatt-Lodge/guide/x"), "/zermatt-lodge/guide/x");
assert.equal(G.guidePath("https://bookhomes.co.uk/zermatt-lodge"), null);
assert.equal(G.guidePath("https://evil.example/zermatt-lodge/guide/x"), null);
assert.equal(G.guidePath("https://bookhomes.co.uk.evil.example/a/guide/x"), null);
assert.equal(G.guidePath(null), null); assert.equal(G.guidePath("nope"), null);

// rows
const pages = G.pagesFromRows([
  { keys: ["https://bookhomes.co.uk/a/guide/x"], clicks: 2, impressions: 40 },
  { keys: ["https://bookhomes.co.uk/a/guide/x/"], clicks: 1, impressions: 5 },
  { keys: ["https://bookhomes.co.uk/a"], clicks: 9, impressions: 9 },
  { keys: ["https://bookhomes.co.uk/a/guide/y"], clicks: -1, impressions: "7" },
]);
assert.deepEqual(pages, { "/a/guide/x": [3, 45], "/a/guide/y": [0, 0] });
assert.deepEqual(G.pagesFromRows(undefined), {});
const qs = G.queriesFromRows([
  { keys: ["https://bookhomes.co.uk/a/guide/x", "family house liverpool"], clicks: 1, impressions: 30 },
  { keys: ["https://bookhomes.co.uk/a/guide/x", "Family  House Liverpool"], clicks: 1, impressions: 2 },
  { keys: ["https://bookhomes.co.uk/a/guide/x", "parking anfield"], clicks: 0, impressions: 50 },
  { keys: ["https://bookhomes.co.uk/a/guide/x", "jo@mail.com house"], clicks: 5, impressions: 5 },
  { keys: ["https://bookhomes.co.uk/a/guide/x", "ref 12345678"], clicks: 5, impressions: 5 },
  { keys: ["https://bookhomes.co.uk/a/guide/y", ""], clicks: 5, impressions: 5 },
]);
assert.deepEqual(qs, { "/a/guide/x": [["family house liverpool", 2, 32], ["parking anfield", 0, 50]] });

// snapshot helpers
const snap = { day: "2026-12-10", ok_day: "2026-12-10", start: "s", end: "e", site: "x", web: pages, ai: { "/a/guide/x": [1, 12] }, queries: qs };
assert.deepEqual(G.postSearch(snap, "/a/guide/x"), { google_clicks: 3, google_impressions: 45, ai_clicks: 1, ai_impressions: 12 });
assert.deepEqual(G.postSearch(snap, "/a/guide/z"), { google_clicks: 0, google_impressions: 0, ai_clicks: 0, ai_impressions: 0 });
assert.deepEqual(G.postSearch({ ...snap, ai: undefined }, "/a/guide/x"), { google_clicks: 3, google_impressions: 45 });
assert.equal(G.postSearch(snap, null), null);
assert.equal(G.postSearch({ day: "2026-12-10" }, "/a/guide/x"), null, "a claimed day with no data shows nothing");
assert.equal(G.postSearch(null, "/a/guide/x"), null);
assert.deepEqual(G.listingQueries(snap, ["/a/guide/x", "/a/guide/y"]), ["family house liverpool", "parking anfield"]);
assert.deepEqual(G.listingQueries(snap, ["/b/guide/x"]), []);
assert.deepEqual(G.listingQueries({ day: "x" }, ["/a/guide/x"]), []);

// merge: a failed day keeps the last good numbers
const bad = { day: "2026-12-11", start: "s", end: "e", site: "x", web: {}, ai: {}, queries: {}, error: "token 400" };
const kept = G.gscMerge(snap, bad);
assert.equal(kept.day, "2026-12-11"); assert.equal(kept.ok_day, "2026-12-10"); assert.equal(kept.error, "token 400");
assert.deepEqual(kept.web, pages);
assert.deepEqual(G.gscMerge(null, bad), bad);
const good = { ...snap, day: "2026-12-12", ok_day: "2026-12-12" };
assert.deepEqual(G.gscMerge(kept, good), good);

// network: token (RS256 JWT verifies with the public key), three queries, AI scope refused -> web still saved
const calls = [];
const fakeFetch = async (url, init) => {
  calls.push({ url, body: init?.body });
  if (url.startsWith("https://oauth2.googleapis.com/token")) {
    const jwt = decodeURIComponent(new URLSearchParams(init.body).get("assertion"));
    const [h, p, sig] = jwt.split(".");
    const v = createVerify("RSA-SHA256"); v.update(h + "." + p);
    assert(v.verify(publicKey, Buffer.from(sig, "base64url")), "JWT signature verifies");
    const claims = JSON.parse(Buffer.from(p, "base64url").toString());
    assert.equal(claims.iss, "boost@x.iam.gserviceaccount.com");
    assert.equal(claims.scope, "https://www.googleapis.com/auth/webmasters.readonly");
    return new Response(JSON.stringify({ access_token: "T" }), { status: 200 });
  }
  assert(url.includes("/sites/sc-domain%3Abookhomes.co.uk/searchAnalytics/query"));
  assert.equal(init.headers.Authorization, "Bearer T");
  const b = JSON.parse(init.body);
  if (b.scope === "generativeAi") return new Response(JSON.stringify({ error: { message: "Invalid scope" } }), { status: 400 });
  if (b.dimensions.length === 2) return new Response(JSON.stringify({ rows: [{ keys: ["https://bookhomes.co.uk/a/guide/x", "q one"], clicks: 1, impressions: 3 }] }), { status: 200 });
  return new Response(JSON.stringify({ rows: [{ keys: ["https://bookhomes.co.uk/a/guide/x"], clicks: 4, impressions: 9 }] }), { status: 200 });
};
const s1 = await G.gscSnapshot(cfg, now, fakeFetch);
assert.equal(calls.length, 4);
assert.equal(s1.ok_day, "2026-12-10"); assert(!s1.error);
assert.deepEqual(s1.web, { "/a/guide/x": [4, 9] });
assert.deepEqual(s1.queries, { "/a/guide/x": [["q one", 1, 3]] });
assert(!("ai" in s1)); assert.match(s1.ai_error, /query 400 Invalid scope/);
assert.deepEqual(G.postSearch(s1, "/a/guide/x"), { google_clicks: 4, google_impressions: 9 });

// token refused -> error, no ok_day, nothing thrown
const s2 = await G.gscSnapshot(cfg, now, async () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }));
assert.match(s2.error, /token 400 invalid_grant/); assert(!s2.ok_day);
// network down -> error, nothing thrown
const s3 = await G.gscSnapshot(cfg, now, async () => { throw new Error("offline"); });
assert.equal(s3.error, "offline");

console.log("gsc ok");
