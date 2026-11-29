// Tests for the listing ranking: supabase/functions/_shared/bh_rank_core.ts (pure, no database).
// Run: node --experimental-strip-types scripts/test_rank_core.mjs
import assert from "node:assert/strict";
import * as R from "../supabase/functions/_shared/bh_rank_core.ts";

// A typical, complete short-stay listing; fixtures override what each test is about
const base = {
  id: 0, featured: false, rental_type: "short", approved_days: 90, views90: 200, bookings90: 4, review_count: 6, review_avg: 4.7,
  photos: 15, description_len: 900, amenities: 12, house_rules_len: 80, has_location: true, has_times: true, type_fields: 1,
  optimiser_score: null, price: 150, town: "prestwich", bedrooms: 2, threads: 4, replied: 4, reply_hours_median: 2,
  calendar_days: 1, ical_error: false, host_cancels: 0,
};
const L = (id, o = {}) => ({ ...base, id, ...o });
const DAY = "2026-11-29";
const byId = (rs) => Object.fromEntries(rs.map((r) => [r.id, r]));

// weights add up to 100 and every score stays in 0-100
assert.equal(Object.values(R.WEIGHTS).reduce((a, b) => a + b, 0), 100);
{
  const best = L(1, { views90: 50, bookings90: 20, review_count: 80, review_avg: 5, photos: 40, optimiser_score: 100, price: 60 });
  const worst = L(2, { views90: 5000, bookings90: 0, review_count: 30, review_avg: 1, photos: 0, description_len: 0, amenities: 0, house_rules_len: 0,
    has_location: false, has_times: false, type_fields: 0, price: 900, threads: 20, replied: 0, reply_hours_median: null, calendar_days: 400,
    ical_error: true, host_cancels: 9 });
  const peers = [L(3, { price: 150 }), L(4, { price: 160 })];
  for (const r of R.rankAll([best, worst, ...peers], DAY)) { assert(r.score >= 0 && r.score <= 100, `score in range ${r.score}`); }
  const s = byId(R.rankAll([best, worst, ...peers], DAY));
  assert(s[1].score > 80, "a strong listing scores high: " + s[1].score);
  assert.equal(s[2].score, 0, "penalties floor at 0");
}

// 1. Featured (own / admin-featured) always first, even with a low score
{
  const rs = R.rankAll([L(1, { bookings90: 20 }), L(2, { featured: true, photos: 1, description_len: 10, bookings90: 0 }), L(3)], DAY);
  assert.equal(rs[0].id, 2, "featured first");
  assert.equal(rs[0].position, 1);
  assert(rs[0].featured && !rs[1].featured);
}

// 2. New listings: boost decays from NEW_BOOST to 0 over 30 days, "New" only inside the window, below featured
{
  assert.equal(R.newBoost(0), R.NEW_BOOST);
  assert.equal(R.newBoost(15), R.NEW_BOOST / 2);
  assert.equal(R.newBoost(30), 0);
  assert.equal(R.newBoost(null), 0);
  const fresh = L(5, { approved_days: 2, views90: 3, bookings90: 0, review_count: 0, review_avg: null, threads: 0, replied: 0, reply_hours_median: null });
  const rs = R.rankAll([L(1, { featured: true }), L(2), L(3), fresh], DAY);
  assert.equal(rs[0].id, 1, "featured still above new");
  assert.equal(rs[1].id, 5, "a new listing lands near the top");
  assert(rs[1].is_new && !rs[2].is_new);
  const old = byId(R.rankAll([L(1, { approved_days: 40 })], DAY));
  assert.equal(old[1].is_new, false);
  assert.equal(old[1].components.new_boost, 0);
}

// 3. Bayesian smoothing: a brand-new listing with no views is average on conversion, not punished
{
  const pr = R.priors([L(1)]);
  const empty = R.scoreOne(L(9, { views90: 0, bookings90: 0 }), [L(1)], pr).components.conversion;
  assert(Math.abs(empty.v - 0.5) < 1e-9, "no data = site average (0.5)");
  // one lucky booking from 2 views does not beat a steady 10 from 300 views
  const lucky = R.scoreOne(L(10, { views90: 2, bookings90: 1 }), [L(1)], pr).components.conversion.v;
  const steady = R.scoreOne(L(11, { views90: 300, bookings90: 10 }), [L(1)], pr).components.conversion.v;
  assert(steady > lucky, `steady ${steady} > lucky ${lucky}`);
  // lots of views and no bookings scores below average
  const cold = R.scoreOne(L(12, { views90: 800, bookings90: 0 }), [L(1)], pr).components.conversion.v;
  assert(cold < 0.5);
}

// reviews: one 5-star review does not beat many 4.9s; no reviews sits near the site average
{
  const all = [L(1)];
  const one = R.scoreOne(L(2, { review_count: 1, review_avg: 5 }), all).components.reviews.v;
  const many = R.scoreOne(L(3, { review_count: 40, review_avg: 4.9 }), all).components.reviews.v;
  const none = R.scoreOne(L(4, { review_count: 0, review_avg: null }), all).components.reviews.v;
  assert(many > one, `many ${many} > one ${one}`);
  assert(none > 0.5 && none < one);
}

// quality: completeness counts; the optimiser score is blended in when present
{
  const all = [L(1)];
  const thin = R.scoreOne(L(2, { photos: 2, description_len: 50, amenities: 2, house_rules_len: 0, type_fields: 0 }), all).components.quality.v;
  const full = R.scoreOne(L(3), all).components.quality.v;
  assert(full > thin);
  assert.equal(full, 1);
  const withAi = R.scoreOne(L(4, { optimiser_score: 40 }), all).components.quality.v;
  assert.equal(withAi, 0.7, "half completeness (1), half optimiser (0.4)");
}

// price: compared with the same town and bedroom band only, neutral with fewer than 2 peers
{
  const peers = [L(1, { price: 100 }), L(2, { price: 100 }), L(3, { price: 100 })];
  const cheap = R.scoreOne(L(4, { price: 80 }), [...peers, L(4, { price: 80 })]).components.price;
  const dear = R.scoreOne(L(5, { price: 150 }), [...peers, L(5, { price: 150 })]).components.price;
  const atMed = R.scoreOne(L(6, { price: 100 }), [...peers, L(6, { price: 100 })]).components.price;
  assert(cheap.v > atMed.v && atMed.v > dear.v);
  assert.equal(atMed.v, 0.5);
  const otherTown = R.scoreOne(L(7, { price: 300, town: "salford" }), [...peers, L(7, { price: 300, town: "salford" })]).components.price;
  assert.equal(otherTown.v, 0.5, "no peers in its town = neutral");
  const otherBand = R.scoreOne(L(8, { price: 300, bedrooms: 4 }), [...peers, L(8, { price: 300, bedrooms: 4 })]).components.price;
  assert.equal(otherBand.v, 0.5, "different bedroom band = not a peer");
  const longLet = R.scoreOne(L(9, { rental_type: "long", price: 1500 }), [...peers, L(9, { rental_type: "long", price: 1500 })]).components.price;
  assert.equal(longLet.v, 0.5, "long-term lets are only compared with long-term lets");
  assert.equal(R.bedroomBand(0), "0-1"); assert.equal(R.bedroomBand(1), "0-1"); assert.equal(R.bedroomBand(5), "4+");
  assert.equal(R.median([3, 1, 2]), 2); assert.equal(R.median([1, 2, 3, 4]), 2.5); assert.equal(R.median([]), null);
}

// host responsiveness
{
  const all = [L(1)];
  const fast = R.scoreOne(L(2, { threads: 10, replied: 10, reply_hours_median: 0.5 }), all).components.response.v;
  const slow = R.scoreOne(L(3, { threads: 10, replied: 4, reply_hours_median: 40 }), all).components.response.v;
  const none = R.scoreOne(L(4, { threads: 0, replied: 0, reply_hours_median: null }), all).components.response.v;
  assert(fast > none && none > slow, `${fast} > ${none} > ${slow}`);
}

// calendar freshness and penalties
{
  const all = [L(1)];
  const fresh = R.scoreOne(L(2, { calendar_days: 0 }), all);
  const stale = R.scoreOne(L(3, { calendar_days: 60 }), all);
  assert(fresh.components.calendar.v > stale.components.calendar.v);
  assert.equal(stale.components.penalties.stale_calendar, 5);
  assert.equal(fresh.components.penalties.stale_calendar, undefined);
  const longStale = R.scoreOne(L(4, { rental_type: "long", calendar_days: 60 }), all);
  assert.equal(longStale.components.penalties.stale_calendar, undefined, "long-term lets have no nightly calendar");
  const cancels = R.scoreOne(L(5, { host_cancels: 2 }), all);
  assert.equal(cancels.components.penalties.host_cancellations, 16);
  assert.equal(R.scoreOne(L(6, { host_cancels: 10 }), all).components.penalties.host_cancellations, 30, "capped");
  assert(R.scoreOne(L(7), all).score - cancels.score > 15);
  assert.equal(R.scoreOne(L(8, { ical_error: true }), all).components.penalties.calendar_feed_failing, 3);
}

// daily shuffle: deterministic for a day, changes between days, small, and never reorders clearly different scores
{
  assert.equal(R.dailyJitter(7, DAY), R.dailyJitter(7, DAY));
  assert.notEqual(R.dailyJitter(7, DAY), R.dailyJitter(7, "2026-11-30"));
  for (let i = 0; i < 200; i++) { const j = R.dailyJitter(i, DAY); assert(j >= 0 && j < 1); }
  const twins = Array.from({ length: 12 }, (_, i) => L(i + 1));
  const orders = new Set(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"].map((d) => R.rankAll(twins, d).map((r) => r.id).join(",")));
  assert(orders.size > 1, "identical listings swap places between days");
  assert.equal(R.rankAll(twins, DAY).map((r) => r.id).join(","), R.rankAll(twins, DAY).map((r) => r.id).join(","), "same order all day");
  const rs = R.rankAll([L(1, { photos: 0, description_len: 0, amenities: 0 }), L(2)], DAY);
  assert.equal(rs[0].id, 2, "a clearly better listing stays ahead whatever the shuffle");
  for (const r of rs) assert(r.rank_score - r.score <= R.SHUFFLE + 1e-9);
}

// positions are 1..n with no gaps, and components carry an explanation for the admin view
{
  const rs = R.rankAll([L(3), L(1, { featured: true }), L(2, { approved_days: 1 })], DAY);
  assert.deepEqual(rs.map((r) => r.position), [1, 2, 3]);
  for (const k of Object.keys(R.WEIGHTS)) { assert(rs[0].components[k].max === R.WEIGHTS[k]); assert.equal(typeof rs[0].components[k].info, "string"); }
  assert(!JSON.stringify(rs).match(/[\u2013\u2014]/), "no en or em dashes in explanations");
}
console.log("rank core: all tests passed");
