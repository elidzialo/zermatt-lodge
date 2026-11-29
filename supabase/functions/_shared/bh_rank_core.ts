// Book Homes listing ranking (29 Nov 2026): pure scoring, no database. bh_rank.ts gathers the signals and stores the result
// in bookhomes.listing_rank. Explained to guests on /how-we-rank and to the owner in docs/RANKING.md: keep all three in step.
// Tests: node --experimental-strip-types scripts/test_rank_core.mjs
//
// Order: 1. Featured (BookHomes' own homes, plus any home an admin features), labelled "Featured"
//        2. everyone else by rank_score = quality/relevance score (0-100) + a "new" boost for the first 30 days + a tiny daily shuffle
// Paid products (Boost, BookHomes AI) are not an input.

export const WEIGHTS = { conversion: 25, bookings: 10, reviews: 20, quality: 20, price: 10, response: 8, calendar: 7 } as const;
export type Part = keyof typeof WEIGHTS;
export const NEW_DAYS = 30;          // "New" badge and boost window after approval
export const NEW_BOOST = 20;         // points on day 0, falling in a straight line to 0 on day 30
export const SHUFFLE = 1.5;          // at most this many points of daily shuffle, so near-equal homes swap places day to day
export const VIEW_PRIOR = 100;       // Bayesian smoothing: every home starts as if it had 100 page views at the site's average rate
export const BASE_RATE = 0.02;       // assumed booking rate (bookings per page view) before the site has much data
export const REVIEW_PRIOR = 5;       // ... and 5 reviews at the site's average rating
export const BASE_RATING = 4.6;

export interface Signals {
  id: number;
  featured: boolean;                 // own host or admin-featured
  rental_type: "short" | "long";
  approved_days: number | null;      // days since approval
  views90: number;                   // listing page views, last 90 days
  bookings90: number;                // paid bookings made in the last 90 days
  review_count: number;
  review_avg: number | null;
  photos: number;
  description_len: number;
  amenities: number;
  house_rules_len: number;
  has_location: boolean;
  has_times: boolean;                // check-in and check-out times set
  type_fields: number;               // 0-1: crew/business fields (short stays) or let details (long-term lets) filled in
  optimiser_score: number | null;    // 0-100 from the BookHomes AI listing score, when the home has one
  price: number | null;              // short: lowest bookable nightly price in the next 90 days (else base price); long: rent pcm
  town: string;                      // cleaned town, lower case
  bedrooms: number;
  threads: number;                   // guest enquiries (older than 24h, or already answered), last 180 days
  replied: number;
  reply_hours_median: number | null;
  calendar_days: number | null;      // days since the calendar was last synced (iCal) or updated, or the listing edited
  ical_error: boolean;               // a connected calendar feed is failing
  host_cancels: number;              // confirmed bookings cancelled because of the host, last 365 days
}

export interface Ranked {
  id: number;
  position: number;
  featured: boolean;
  is_new: boolean;
  score: number;                     // 0-100 quality/relevance score
  rank_score: number;                // score + new boost + shuffle (featured homes are placed first regardless)
  components: Record<string, unknown>;
}

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const r2 = (x: number) => Math.round(x * 100) / 100;

export function bedroomBand(n: number): string {
  return n <= 1 ? "0-1" : n === 2 ? "2" : n === 3 ? "3" : "4+";
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Site-wide averages the smoothing pulls towards (fall back to the fixed priors while there is little data). */
export function priors(all: Signals[]) {
  const V = all.reduce((a, s) => a + s.views90, 0), B = all.reduce((a, s) => a + s.bookings90, 0);
  const rate = clamp((B + BASE_RATE * 500) / (V + 500), 0.002, 0.2);
  const N = all.reduce((a, s) => a + s.review_count, 0);
  const sum = all.reduce((a, s) => a + (s.review_avg ?? 0) * s.review_count, 0);
  const rating = clamp((sum + BASE_RATING * 20) / (N + 20), 1, 5);
  return { rate, rating };
}

/** Peers for price: same kind of let, same town and same bedroom band (not the home itself). */
export function peerMedian(s: Signals, all: Signals[]): number | null {
  const p = all.filter((o) => o.id !== s.id && o.rental_type === s.rental_type && o.town === s.town &&
    bedroomBand(o.bedrooms) === bedroomBand(s.bedrooms) && o.price !== null && o.price > 0).map((o) => o.price as number);
  return p.length >= 2 ? median(p) : null;
}

/** Each part scores 0-1; the score is the weighted sum (0-100) less penalties. */
export function scoreOne(s: Signals, all: Signals[], pr = priors(all)) {
  // conversion: bookings / page views with Bayesian smoothing; 0.5 = site average, so a new home with no traffic is average, not last
  const rate = (s.bookings90 + VIEW_PRIOR * pr.rate) / (s.views90 + VIEW_PRIOR);
  const conversion = rate / (rate + pr.rate);
  const bookings = 1 - Math.exp(-s.bookings90 / 4);
  // reviews: smoothed average (pulled towards the site average until a home has several reviews) plus a little for the count
  const bayes = (REVIEW_PRIOR * pr.rating + s.review_count * (s.review_avg ?? pr.rating)) / (REVIEW_PRIOR + s.review_count);
  const reviews = 0.85 * clamp((bayes - 3) / 2) + 0.15 * (1 - Math.exp(-s.review_count / 10));
  // listing completeness
  const own = 0.3 * clamp(s.photos / 15) + 0.2 * clamp(s.description_len / 800) + 0.2 * clamp(s.amenities / 12) +
    0.1 * (s.house_rules_len >= 40 ? 1 : s.house_rules_len > 0 ? 0.5 : 0) + 0.05 * (s.has_location ? 1 : 0) + 0.05 * (s.has_times ? 1 : 0) +
    0.1 * clamp(s.type_fields);
  const quality = s.optimiser_score === null ? own : 0.5 * own + 0.5 * clamp(s.optimiser_score / 100);
  // price vs similar homes nearby: at the median = 0.5, 20% cheaper = 0.66, 60%+ dearer = 0; neutral with fewer than 2 peers
  const med = peerMedian(s, all);
  const ratio = med && s.price ? s.price / med : null;
  const price = ratio === null ? 0.5 : clamp(0.5 - 0.8 * (ratio - 1));
  // host responsiveness: reply rate (smoothed towards 90%) and median reply time
  const rr = (s.replied + 3 * 0.9) / (s.threads + 3);
  const rt = s.reply_hours_median === null ? 0.7 : Math.exp(-s.reply_hours_median / 24);
  const response = 0.6 * rr + 0.4 * rt;
  // calendar freshness: long-term lets have no nightly calendar, so only how recently the listing was updated counts, more gently
  const cd = s.calendar_days ?? 365;
  const calendar = Math.exp(-cd / (s.rental_type === "long" ? 120 : 30));
  const parts: Record<Part, number> = { conversion, bookings, reviews, quality, price, response, calendar };
  const penalties: Record<string, number> = {};
  if (s.host_cancels > 0) penalties.host_cancellations = Math.min(30, 8 * s.host_cancels);
  if (s.rental_type === "short" && cd > 45) penalties.stale_calendar = 5;
  if (s.ical_error) penalties.calendar_feed_failing = 3;
  let total = 0;
  const components: Record<string, unknown> = {};
  for (const k of Object.keys(WEIGHTS) as Part[]) {
    const pts = WEIGHTS[k] * parts[k];
    total += pts;
    components[k] = { v: r3(parts[k]), pts: r2(pts), max: WEIGHTS[k] };
  }
  const pen = Object.values(penalties).reduce((a, b) => a + b, 0);
  (components.conversion as Record<string, unknown>).info = `${s.bookings90} bookings / ${s.views90} views (site ${r3(pr.rate * 100)}%)`;
  (components.bookings as Record<string, unknown>).info = `${s.bookings90} paid bookings in 90 days`;
  (components.reviews as Record<string, unknown>).info = s.review_count ? `${s.review_count} reviews, ${s.review_avg} average` : "no reviews yet";
  (components.quality as Record<string, unknown>).info = `${s.photos} photos, ${s.amenities} amenities` + (s.optimiser_score === null ? "" : `, AI score ${s.optimiser_score}`);
  (components.price as Record<string, unknown>).info = ratio === null ? "fewer than 2 similar homes nearby" : `${Math.round(ratio * 100)}% of the median for similar homes`;
  (components.response as Record<string, unknown>).info = s.threads ? `${s.replied}/${s.threads} answered` + (s.reply_hours_median === null ? "" : `, median ${r2(s.reply_hours_median)}h`) : "no enquiries yet";
  (components.calendar as Record<string, unknown>).info = s.calendar_days === null ? "never updated" : `updated ${Math.round(cd)} days ago`;
  components.penalties = penalties;
  return { score: r2(clamp(total - pen, 0, 100)), components };
}

/** FNV-1a hash of "id:day" as a number in [0, 1): the same shuffle all day, a new one tomorrow. */
export function dailyJitter(id: number, day: string): number {
  let h = 0x811c9dc5;
  const t = `${id}:${day}`;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h / 4294967296;
}

export function newBoost(days: number | null): number {
  return days === null || days < 0 || days >= NEW_DAYS ? 0 : NEW_BOOST * (1 - days / NEW_DAYS);
}

/** Score and order every listing. day = UK date (YYYY-MM-DD) for the daily shuffle. */
export function rankAll(all: Signals[], day: string): Ranked[] {
  const pr = priors(all);
  const out = all.map((s) => {
    const { score, components } = scoreOne(s, all, pr);
    const boost = newBoost(s.approved_days), jit = SHUFFLE * dailyJitter(s.id, day);
    components.new_boost = r2(boost);
    components.shuffle = r2(jit);
    const isNew = s.approved_days !== null && s.approved_days >= 0 && s.approved_days < NEW_DAYS;
    return { id: s.id, position: 0, featured: s.featured, is_new: isNew, score, rank_score: r2(score + boost + jit), components };
  });
  out.sort((a, b) => Number(b.featured) - Number(a.featured) || b.rank_score - a.rank_score || a.id - b.id);
  out.forEach((r, i) => { r.position = i + 1; });
  return out;
}
