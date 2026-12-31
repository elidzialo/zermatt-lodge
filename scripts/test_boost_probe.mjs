// Tests for the pure checks in scripts/boost_probe.mjs (no network).
import assert from "node:assert/strict";
import { checkPackages, checkPublicPages, guideUrls } from "./boost_probe.mjs";

let n = 0; const t = (name, fn) => { fn(); n++; };
const good = { packages: [{ key: "boost30", posts: 30, price_pence: 9000 }, { key: "boost90", posts: 90, price_pence: 24000 }] };
t("packages ok", () => assert.deepEqual(checkPackages(good), []));
t("price drift caught", () => assert.match(checkPackages({ packages: [{ ...good.packages[0], price_pence: 9900 }, good.packages[1]] }).join(), /boost30 price 9900/));
t("missing package caught", () => assert.match(checkPackages({ packages: [good.packages[0]] }).join(), /boost90 missing/));
t("stripe price leak caught", () => assert.match(checkPackages({ packages: [{ ...good.packages[0], stripe_price: "price_x" }, good.packages[1]] }).join(), /leaks/));
t("bad json", () => assert.equal(checkPackages(null).length, 2));
t("public pages ok", () => assert.deepEqual(checkPublicPages({ pages: [{ id: 1, listing_slug: "a", topic_slug: "b" }] }), []));
t("public pages empty ok", () => assert.deepEqual(checkPublicPages({ pages: [] }), []));
t("public pages personal data caught", () => assert.match(checkPublicPages({ pages: [{ id: 1, listing_slug: "a", topic_slug: "b", email: "x" }] }).join(), /exposes email/));
t("public pages no array", () => assert.equal(checkPublicPages({}).length, 1));
const xml = "<url><loc>https://bookhomes.co.uk/</loc></url><url><loc>https://bookhomes.co.uk/x/guide/parking</loc></url><url><loc>https://bookhomes.co.uk/guides/y</loc></url>";
t("guide urls only", () => assert.deepEqual(guideUrls(xml), ["https://bookhomes.co.uk/x/guide/parking"]));
t("guide urls capped", () => assert.equal(guideUrls(Array(9).fill("<loc>https://s/a/guide/b</loc>").join(""), 5).length, 5));
console.log(`boost_probe: ${n} tests passed`);
