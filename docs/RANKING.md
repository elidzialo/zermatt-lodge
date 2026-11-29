# Listing ranking (29 Nov 2026)

One shared order for every place listings are listed: the home page grid (and /kosher-homes), search with dates, `/stays-in/<town>` hubs,
`/contractors` and `/long-term-lets`. Guests see the plain-English version on **/how-we-rank** (linked from the results header and the
footer). Keep this file, `/how-we-rank` (`bh_pages.how_we_rank()`, which reads the weights from the TS file) and the code in step.

## Order

1. **Featured** first, with a small "Featured" badge on the card:
   - BookHomes' own homes: listings whose host is the host of Zermatt Lodge (listing 1) or a host id in `bookhomes.settings`
     `rank_own_hosts` (seeded with the owner's second host account, "Elimelech Dzialoszynski"). Add another own host account by adding
     its `bookhomes.hosts.id` to that array.
   - Plus any listing an admin features (Admin > Listings > Feature, stored in `settings.featured_listings`, as before).
   - Hosts cannot pay for this.
2. **Everyone else by `rank_score`** = score (0 to 100) + new boost + daily shuffle.
   - **New**: approved in the last 30 days. Badge "New" and a boost of 20 points on day 0 falling in a straight line to 0 on day 30.
   - **Daily shuffle**: up to 1.5 points from a hash of listing id + UK date, so near-equal homes swap places day to day but the
     order is stable all day. It cannot overturn a clear gap.
3. **With dates**: only homes available for those dates and guests (the client filters on `/api/bh/listings?action=search`), in the
   same order. Search results are also returned available-first in rank order.

Boost (paid SEO guide pages), BookHomes AI and commission are **not** inputs. Boost pages can bring views and bookings, which count
like any others.

## Score (0 to 100)

| Part | Weight | Signal | 0 to 1 |
|---|---|---|---|
| conversion | 25 | paid bookings made in 90 days / `listing_view` events in 90 days | Bayesian: `(b + 100 * p) / (v + 100)` where p = site rate (`(B + 0.02*500)/(V + 500)`), then `r / (r + p)`, so 0.5 = average and a home with no data is average |
| bookings | 10 | paid bookings, 90 days | `1 - exp(-n / 4)` |
| reviews | 20 | published Book Homes reviews | smoothed average `(5 * m + n * avg) / (5 + n)` (m = site average, prior 4.6), scaled 3 to 5 stars, 85%, plus 15% for count `1 - exp(-n/10)` |
| quality | 20 | photos (15), description (800 chars), amenities (12), house rules, location, check-in/out times, type fields | weighted completeness; crew fields (desk, wifi_mbps, separate_beds, van_parking) for short stays, let fields (rent, deposit, available from, furnished, EPC, council tax, max occupants) for long lets. If the BookHomes AI listing score (`ai_listings.score` with `bh_listing_id`) exists, quality = half completeness, half AI score |
| price | 10 | lowest bookable nightly price next 90 days (else base price); rent pcm for long lets | vs the median of at least 2 peers with the same rental type, town and bedroom band (0-1, 2, 3, 4+): `0.5 - 0.8 * (ratio - 1)` clamped; neutral 0.5 without peers |
| response | 8 | threads: first guest message, first host reply after it (180 days; unanswered only counts after 24h) | `0.6 * (replied + 2.7)/(threads + 3) + 0.4 * exp(-median_hours / 24)` (0.7 time part with no data) |
| calendar | 7 | days since the freshest of: iCal fetched OK (Zermatt: `zermatt.ical_sources`), availability updated, listing edited/approved | `exp(-days / 30)`; long lets `exp(-days / 120)` |

Penalties (points off): host cancellations of paid bookings (cancel reason mentions the host, 365 days) 8 each, max 30; short-stay
calendar older than 45 days 5; a failing connected iCal feed 3. Score is clamped to 0 to 100.

## Where it runs

- Pure scoring: `supabase/functions/_shared/bh_rank_core.ts` (tests: `node --experimental-strip-types scripts/test_rank_core.mjs`).
- Signals + storage: `supabase/functions/_shared/bh_rank.ts` writes `bookhomes.listing_rank` (listing_id, position, score, rank_score,
  featured, is_new, components jsonb, computed_day, computed_at) under an advisory lock. Migration
  `supabase/migrations/20261129170000_bookhomes_listing_rank.sql` (additive; RLS on, no anon/authenticated access).
- Nightly: pg_cron `bookhomes-listing-rank` (02:47 UTC) posts to `bookhomes-listings?action=rank_refresh` with `x-cron-secret`.
- On change: every `/api/bh/listings` list/get/search checks `rankStale()` (a live listing without a row, a removed one, an approved
  listing or the featured settings updated since the last run, or a new UK day) and recomputes first. Ranking errors are logged and
  never break the API.
- API: `action=list` returns listings in rank order and adds `rank` (1 = first), `is_new`, and `featured` (now also true for own
  homes). The existing fields are unchanged.
- Static build: `build_listings.rank_key()` / `ranked()` (Featured, then `rank`, then id) for the home page, kosher page, hubs
  (`bh_areas`, a hub's own `featured_listing` still first), `bh_contractors` and `bh_longlet`. `card_badge()` adds the badge;
  `assets/stays.js` (`badgeHtml`, `rankSort`) and `assets/bh-area.js` mirror it for homes that arrive from the live API.
- Admin: Admin > Listings > **Ranking** chip: every live listing in order with score, rank score, each part's points and the reason
  (views, bookings, reviews, price ratio, reply rate, calendar age), new boost, shuffle and penalties. "Recalculate now" calls
  `bookhomes-admin` `rank_refresh`; `rank_list` reads.

## Tuning

Change `WEIGHTS`, `NEW_DAYS`, `NEW_BOOST`, `SHUFFLE` or the priors in `bh_rank_core.ts`, run the tests, rebuild (the /how-we-rank
table reads the weights), and redeploy `bookhomes-listings` and `bookhomes-admin` pinned to the new commit. Update /how-we-rank text
if a parameter is added or removed: UK platform rules require the main parameters to be described.
