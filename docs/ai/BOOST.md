# BookHomes AI Boost (29 Nov 2026): how it works

Owner rule (Eli): BookHomes AI = Boost for BookHomes listings. You list your home on BookHomes first, then boost it.
Short stays and long-term lets both count; drafts and listings waiting for approval cannot be boosted until they are live.

## Status (read first)

- LIVE since 29 Nov 2026: migration `20261129150000_bookhomes_boost.sql` applied (16:33), `wt-boost` merged to main,
  `bookhomes-seo`, `bookhomes-ai-billing` and `bookhomes-stripe-webhook` redeployed, old Pro / Autopilot / credit-pack
  Stripe products archived.
- Stripe live products (account acct_1TOiZcCx01zZQBn5, metadata app=bookhomes_boost):
  Boost 30 `prod_ViY7Y7S1WdOkIt` / `price_1Uh70qCx01zZQBn5nco20Q6S` (£90), Boost 3 months `prod_ViY7hYrV3Fi28y` /
  `price_1Uh70rCx01zZQBn5GDGtOK4M` (£240).

## Promo code FREEAI (Eli, 29 Nov 2026: "Code to get boost free is FREEAI")

Stripe coupon "FREEAI - free Boost" (100% off, once, only the two Boost products, metadata app=bookhomes_boost) and
promotion code `FREEAI` (active, no expiry, no limit: every batch still needs admin approval). The Boost screen has
"Have a code?": `boost_checkout` takes `code`, looks it up (active promotion codes only) and applies it with
`discounts`; without a code the Stripe page shows its own code box (`allow_promotion_codes`). A free checkout ends with
amount_total 0 and payment_status `no_payment_required`; `boost_confirm`, the worker's reconcile and the webhook treat a
completed session like that exactly like a paid one. The code, amount and promotion code id are kept on the order in
`seo_orders.boost.payment` ({amount_total, payment_status, promo_code, promo_id}); the receipt then says "nothing to pay".
To stop the code: deactivate the promotion code in Stripe (no deploy needed).

## What the host sees

Host portal (`assets/host-boost.js`, no changes to host.js): "Boost with AI" on every live listing card (#lcards),
in the listing editor (under #edStatus), a Today card, the "BookHomes AI" tab and Menu row (all open `#boost`), and
links `#boost=<listing id>`. `/ai/app` (`assets/ai-app.js`) signs in with the same accounts, lists the host's listings
with one "Boost with AI" button and opens the same Boost screen; no listings = "List your home first (2 minutes)"
(-> `/host/#wizard=new`). The training-data notice and the Settings opt-out are kept (bookhomes-ai `me`, `data_set`).

Boost screen: listing picker on top (admins with 2-step: "All listings"), three tabs, one primary button:
- Tool: package (Boost 30 £90, 30 posts over 30 days / Boost 3 months £240, 90 posts, "Save £30"), target
  keywords, exclude keywords (chips), guests (families, contractors, kosher, groups, long-term), tone, suggested
  keywords with a tick to include (keyword engine below; says which sources it used). Primary: "Boost for £X".
- Prompt: "Tell BookHomes AI what you want", 4 example prompts to tap, saved per listing and used by the writer
  (as instructions AND as a host fact). Optional: paste your own Airbnb text for suggestions (never logs in to Airbnb).
- Results (30 days): views, clicks to the listing, enquiries, bookings, a 30-day chart, per post, with Remove.
  Posts not yet live have Read (preview, `boost_preview`). Optional "Let me check new posts first" (Tool > More options,
  `settings.review_first`): each new batch goes to `host_review`, the host edits or removes answers and presses Send to
  Book Homes (`host_submit` -> `admin_review`); after 3 days (`REVIEW_WAIT_DAYS`) it moves on by itself.
Settings save by themselves (`boost_save`, debounced). Checkout: Stripe Checkout (one-off, no VAT) and back to
`?boost=paid&order=<id>#boost=<listing>`; the app calls `boost_confirm` (retrieves the session server-side).

## Backend (`supabase/functions/bookhomes-seo`, reuses the SEO Boost pipeline)

Actions: `boost_packages` (public), `track` (public, via `/api/boost`), `boost_status`, `boost_save`,
`boost_research` (cached 6 h, 10 a day), `boost_checkout`, `boost_confirm`, `boost_results`, `boost_airbnb` (5 a day).
`boost_airbnb` output goes through `airbnbOut` (core, 26 Dec): sentences or tips with phone numbers, emails, links or
"book direct / contact us outside Airbnb" pushes are left out (Airbnb's rules and ours), rating promises dropped; a
reply that is not JSON or has nothing left gets a 502 "please try again" (`AIRBNB_RETRY_MSG`), never a 500 or empty box.
Admins with 2-step can read and edit any listing; only the owner can buy.
`boost_results` posts carry `event_ended` (answers hidden because the event they cite has ended) and
`hidden_from_search` (the post is noindex and out of the sitemap, same rule as `public_pages`) only when that happens.

Orders are `bookhomes.seo_orders` rows with package `boost30` / `boost90` (`period_days` 30 / 90). Worker
(`?action=work`, pg_cron every 2 min) per batch of 30: paid -> facts -> researching (keyword engine) -> planning
(`boostPlanPrompt`: guide or Q&A posts, every post a different intent, no repeats of existing pages, the host's
targets, guests, excludes, tone and prompt) -> writing (one Claude call per post; `validatePage` keeps only answers
that cite real facts; exclude hits and near-duplicate questions are dropped) -> `admin_review` (admins emailed; Admin >
SEO Boost > Approve). Approve sets `drip_start`; `bookhomes.seo_publish_due()` (05:40 UTC) keeps live posts on schedule
(posts x days since start / period, at most 3 a day to catch up, first one at approval), then the "SEO Boost publish"
GitHub Action (06:10 UTC) builds `/<listing>/guide/<topic>`. When about a week of posts is left the worker plans the
next batch (`boostNextBatch`); if a batch came out short, it plans again after the host adds detail in Tool/Prompt.

Facts = listing data (`buildFacts`), long-term let facts (rent pcm, deposit, term...), BookHomes area guide facts
(`data/focus-areas.json`, fetched from the repo), and the host's prompt. Nothing else may be stated.

## Keyword engine (`_shared/bh_keywords.ts` + `_shared/bh_boost_core.ts`)

Works with zero optional keys: Google autocomplete (UK) + our listing/area data + Claude (if ANTHROPIC_API_KEY;
also Claude web search for "people also ask" style questions). Optional secrets, each used only when set:
`KEYWORDS_PROVIDER` = `dataforseo` | `serpapi` with `KEYWORDS_API_KEY` (DataForSEO "login:password": UK volume and
competition + PAA; SerpApi: PAA, related searches, Google Trends related queries), `BING_WEBMASTER_API_KEY`
(GetRelatedKeywords), `OPENAI_API_KEY` / `GEMINI_API_KEY` / `PERPLEXITY_API_KEY` (asked what guests search for).
`GOOGLE_TRENDS_API_KEY`: the official Trends API is invite-only, noted and skipped. Search Console: Results only for now (see "Search Console" below).
Scoring: intent (stay words high, area words medium) 38%, relevance (area, nearby, chosen guests, targets) 40%, low
competition 14%, plus volume and multi-source bonuses; deduped by word set; excludes, community-safety terms
(seo/next-posts.md), junk and kosher terms (unless Kosher is ticked) are dropped.
Seeds (`seedsFor`) and our own site phrases (`siteCandidates`) always name the listing's area or city; a listing with
neither gets only the host's targets and "stay near <nearby>" (27 Dec 2026), never half phrases like "where to stay in".
Host text sent to the model between """ marks (prompt, Airbnb paste) goes through `inQuotes` so it cannot close the quote
and read as our instructions; a test fails if a new """ embed skips it.

## Tracking (`assets/bh-track.js`, table `bookhomes.boost_events`)

Cookie-free, no personal data: no IP, no visitor id. Post pages have `main[data-boost-post]`; the browser sends
`view`, `click` (link to the listing), then `enquiry` (reserve click or viewing request) or `booking` (booked page)
in the same tab within 2 hours, using only the post id in sessionStorage. Honours Do Not Track / GPC. Referrer is
reduced to google / bing / ai / social / bookhomes / other / direct (`refSource` in bh_boost_core.ts, whole host labels:
gemini.google.com is ai, microsoft.com is not t.co). A click from Google that carries `googsrc=ai-uk` (Google adds it for UK
users clicking from AI Overviews, AI Mode and Discover AI features, since 1 Dec 2026) is sent as `google-ai-uk` and counted as
ai; the tag alone, without a Google Referer, is ignored because tagged links get reshared (research-log #82, #83).
Bookings are checked (28 Dec 2026): booked.js sends the Stripe Checkout session id (`s`) with `booking`, and `track`
stores the event only when that session is a `paid` BookHomes booking of the post's own listing, paid within the last
3 hours (`bookingCredit`, `BOOKING_CREDIT_HOURS` in core), once per booking (rate key = booking id). The session id is
only looked up, never stored. A booking event without a valid session (old cached script, the Zermatt
/booking-confirmed page, a script) is answered 200 `counted: false` and not stored, so Results never show a booking
that did not happen. Views, clicks and enquiries stay as before (capped per post per minute).

## Monthly summary email (`boostSummaries` in the worker)

Transactional, to the paying host about their own Boost only: every 30 days from the drip start while the Boost runs
(Boost 30: day 30; Boost 3 months: days 30, 60, 90; `summaryDue`). Posts live, 30-day views, clicks, enquiries, bookings,
top 3 posts, one tip, "rankings are not guaranteed". Totals include posts the host took down (as Results does); top posts and "posts live" are live posts only. "Posts live: N of target" counts this order's posts (`summaryLiveCount`, 1 Jan 2027), so a second Boost on the same listing no longer reads "45 of 30"; traffic and top posts stay listing-wide. Claimed before sending with a compare-and-set on
`seo_orders.boost.summary_n` (never twice), at most 3 per worker run, logged in email_log (`bh_boost_summary`) and audit.
Off switch: `bookhomes.settings` key `boost_summary_emails` = false.

## AI cost controls (2 Dec 2026, `aiGuard` in the worker, `aiCaps` / `costHold` / `spendToday` in bh_boost_core.ts)

- Per order: AI spend may reach `ai_usd_per_post` x posts ordered (default $0.50, so $15 for Boost 30, $45 for Boost 3 months;
  expected is about $0.10 a post). Over it, the order goes to `cost_hold` (host sees "Paused: Book Homes is checking", admins
  emailed once). Admin > SEO Boost > Resume adds the same allowance again (`boost.ai_extra_usd`) and carries on.
- Per day, all orders: `ai_daily_usd` (default $30). Over it, nothing changes on the orders, writing waits until the next UTC
  day, admins emailed once a day. Ledger: settings row `boost_ai_spend` = { day, usd, told }. Airbnb suggestions count too
  and pause for the day at the cap. `airbnbGate` (20 Dec) checks writer off and the daily cap before the host's 5-a-day
  Airbnb allowance is counted, so a try that cannot run never uses one up.
- Both live in settings `seo_boost`; 0 switches a guard off. No migration (no status check constraint on seo_orders).

## Event refresh (6 Dec 2026, admin applies)

When an event a live Boost answer cites has ended, `public_pages` hides that answer (and may mark the post noindex). If the
playbook `EVENTS` list has the next **verified** edition of the same event (same id without the year, or the same name;
starts after the old one ended, not over yet: `eventSuccessor`), Admin > SEO Boost shows a card "Event posts to refresh"
(from `admin_list.event_refresh`). It offers a clean date swap (`refreshEventAnswer`: every old full date maps to a new one,
no old year, old day-and-month, weekday or old venue left) or asks the admin to write the answer. "Apply new dates"
(`admin_event_refresh_apply`, audited) adds the new event fact to the order (next free F9xx, reused if already added),
points the answer at it and runs `checkEdit`; the answer shows again after the next site build. `published_at` is not
touched. Nothing changes without an admin. AGENT 1: add next year's edition to `EVENTS` as `verified` (e.g.
`manchester-christmas-markets-2027`) and it appears here.

## Host pause (7 Dec 2026, drip control)

Results shows "Pause new posts" under the progress bar once posts are going live (own listing, running Boost). `boost_pause`
{order_id, paused} (owner only, `pauseRefusal` in bh_boost_core.ts) sets `seo_orders.boost.paused_at`; `seo_publish_due`
skips paused orders (migration `20261207120000_bookhomes_boost_pause.sql`). Live posts stay live; writing and checks carry
on. Resume moves `drip_start` forward by the paused time (`resumeShift`), adds it to `boost.paused_days`, so the pace and
the monthly summaries continue where they stopped and the host still gets every post. At most `MAX_PAUSE_DAYS` (60) in total;
the worker resumes it by itself after that (`boostPauseTimeouts`, audited `boost_resume_timeout`). `boost_status` orders carry
`paused_at`, `pause_ends_at`, `pause_days_left`. Both resume paths compare-and-set on the `paused_at` they read.

## Listing offline (24 Dec 2026)

If a boosted listing stops being live (host pauses it, archived, deleted, rejected), its posts are already hidden from the
site (`public_pages` needs an approved listing). Before 24 Dec the drip still "published" them, the AI still wrote new
batches and the paid period ran out, so a host who paused the listing for two weeks lost two weeks of posts. Now the worker
(`boostOfflineHolds`, every 2 minutes) sets `seo_orders.boost.offline_at` on any running Boost (`HOLDABLE`) whose listing
is not live, audits `boost_offline_hold` and emails admins once. Held orders are skipped by the worker claim,
`boostNextBatch`, the monthly summaries and `seo_publish_due` (migration `20261224120000_bookhomes_boost_offline_hold.sql`,
which also skips any order whose listing is not live, in case the worker has not run yet). When the listing is live again
the worker moves `drip_start` forward by the offline time, adds it to `boost.offline_days` (not the host's 60 pause days)
and audits `boost_offline_release`. If the host's own pause overlaps, that time is shifted once only (`offlineStep`,
`pauseShiftEnd`, tested in test_boost_core.mjs). `boost_status` orders carry `offline_at`; the host sees "Boost on hold".

## Failed orders (8 Dec 2026)

A worker step that throws adds 1 to `attempts`; at `MAX_ATTEMPTS` (4) in a row the order becomes `failed` (host label "Paused:
Book Homes has been told"). That change, and only that one, emails admins (`bh_seo_failed`, `failedNotice` in bh_boost_core.ts:
listing, stage, last error cut to 200 characters) and is audited as `seo_order_failed`. Admin > SEO Boost > Retry starts again
from the same stage; nothing is charged again.

## Waiting digest (25 Dec 2026, admins only)

Each state that needs Book Homes emails admins once when it starts (admin review, cost hold, failed, offline hold), then
never again, so a batch nobody approved could sit for weeks while the paying host waits. Now the worker (`waitingDigestSend`)
sends one admin email per UTC day, from 08:00 UTC (`WAITING_HOUR`), listing every paid order that has waited at least a day
in `paid`, `needs_setup` (writer key missing), `admin_review`, `cost_hold` or `failed`, and offline holds older than 7 days
(`waitingDigest` / `waitingDue` in bh_boost_core.ts, tests in test_boost_core.mjs). Waiting time = `updated_at`. Longest
first, 10 lines, then "And N more". The day is claimed with one conditional upsert on settings row `boost_waiting_told`
({day, count}) before sending, so overlapping runs send once; a day with nothing waiting is stamped too, so the query runs
once a day. Audit `boost_waiting_digest`, email template `bh_seo_waiting`. Hosts get nothing new. Off switch: settings key
`boost_waiting_emails` = false.

## Checkout safety (9 Dec 2026)

Never two payable Stripe pages for one listing. When `boost_checkout` opens a new page it expires older `checkout` rows for the
listing in Stripe first; a row is only marked `expired` once Stripe has expired it (`oldCheckoutStep` in bh_boost_core.ts, tests).
If Stripe still shows the old page open after a failed expire, or the old row is under 2 minutes old with no session yet, the
host gets 409 "A payment page for this listing is already opening" instead. Unique index `seo_orders_one_boost_checkout`
(migration `20261209120000_bookhomes_boost_one_checkout.sql`) allows one Boost `checkout` row per listing, so two tabs racing
get one page and a 409. If a row was expired while its Stripe page was still being created, that page is expired at once.
A late payment on an `expired` row still counts (`settlePaid` accepts it), so money is never lost.
Writer off (19 Dec 2026): while `ANTHROPIC_API_KEY` is not set, `boost_checkout` saves the host's settings and then answers
503 `WRITER_OFF_MSG` ("Boost is not taking payments for a few days while we switch on the post writer. You have not been
charged...") instead of opening a payment page, because a paid order could only wait in `needs_setup`. A typed code whose
Stripe coupon is 100% off (e.g. FREEAI) still goes through (nothing is charged). Each refusal is audited as
`boost_checkout_writer_off`. Setting the secret switches payments back on with no deploy (`writerOffCheckout`, tests).
No second payment (30 Dec 2026): `boost_checkout` answers 409 while the listing has a Boost still owed posts
(`BLOCKS_NEW_BOOST` = running, held or paused statuses plus `failed` after payment; `newBoostRefusal`, tests). Before, a paid
`failed` order did not block, so a host could pay again while Book Homes was fixing the first. Refunded, cancelled, expired
and finished (`published`) orders never block.

## Search Console (10 Dec 2026, read only, waiting for Eli's access)

`supabase/functions/_shared/bh_gsc.ts`, tests `scripts/test_gsc.mjs`. Off until both are set as edge function secrets:
`GSC_SERVICE_ACCOUNT_JSON` (a Google Cloud service account key; add the service account email as a Restricted user on the
bookhomes.co.uk property) and optionally `GSC_SITE_URL` (default `sc-domain:bookhomes.co.uk`; use `https://bookhomes.co.uk/`
for a URL-prefix property). Scope `webmasters.readonly`. Without them nothing runs and Results look as before.
Once a UTC day the worker (`gscRefresh`) saves settings row `boost_gsc`: last 28 days ending 3 days ago, Boost post URLs only
(`/<listing>/guide/<topic>`): clicks and impressions per post (web), top 10 queries per post (queries with @, long digit runs
or links dropped), and the same per post for Google AI Overviews and AI Mode (`scope: "generativeAi"`, no queries). If Google
refuses the AI scope, web data is still saved (`ai_error`); if the token or query fails, the last good numbers stay (`error`),
one try a day. `boost_results` then adds `search` per live post (`google_clicks`, `google_impressions`, `ai_clicks`,
`ai_impressions`), fills `queries` (top 10 strings for the listing, already shown as chips) and `search_range`. Counts only.

## Funnel (14 Dec 2026, admin only)

Why: 33 live listings, but no Boost settings were ever saved and no order placed, and nothing showed where hosts stop.
Settings row `boost_funnel` (admin-only RLS, like every `bookhomes.settings` row) = `{ "YYYY-MM-DD": { step: [listing ids] } }`,
UTC days, 40 days kept (older days dropped in the same upsert). Steps, each counted once per listing per day, only for the
listing's owner and never for Book Homes admins (`isAdminEmail`):
`offered` (17 Dec 2026: `boost_status` listed the host's own live listings, so a Boost button was shown in the host portal
or /ai/app; `offeredIds` in core; tells "hosts do not sign in" apart from "hosts see Boost and do not open it"),
`seen` (Boost screen drawn for a live listing: host-boost.js `seen()` calls `boost_seen` once per listing per page load),
`saved` (`boost_save`), `research` (`boost_research`, fresh run only), `buy` (21 Dec 2026: owner pressed Buy, counted
in `boost_checkout` after settings are saved and before the writer-off refusal or any Stripe call, so refused demand still
shows; admin row "Pressed Buy"), `checkout` (Stripe page created), `paid`
(`settlePaid` on a Boost order). Listing ids only: no user ids, emails or IPs. A failed count never fails the request.
One upsert per call can add several ids (`funnelIds`: positive integers, deduped, at most 200); a step value that is not an
array is replaced, not an error. Admin card first row: "Shown Boost".
Admin > SEO Boost > Boost card: "Host listings, last 30 days" (distinct listings per step, `funnelSummary` in
bh_boost_core.ts, tests in test_boost_core.mjs), returned as `boost.funnel_30d` by `admin_list`.

## Prices (the one config)

`BOOST_PACKAGES` in `supabase/functions/_shared/bh_boost_core.ts` (price, posts, days, Stripe price). The build reads
them from `?action=boost_packages` and caches `data/boost-packages.json` (a test checks they match).
Changing a price: create a new Stripe Price, edit BOOST_PACKAGES and the cache, redeploy.

## Retired (29 Nov 2026)

Pro £29/month, Agent Autopilot and credit packs (`bookhomes-ai-billing` refuses new checkouts with 410 `RETIRED`;
verify, portal and webhook stay), old SEO Boost Mini £30 / Max £150 (refused unless `seo_boost.legacy_sale` is true;
existing orders keep running). Old BookHomes AI accounts still sign in.

## Rules for the daily agents

No em or en dashes. No phone numbers. Contact cs@zugati.co.uk. Never promise rankings. No fake stats, reviews or
urgency. Zermatt Lodge is only ever "a 4-bedroom house in Liverpool". Never log in to or edit Airbnb. Approve batches
in Admin > SEO Boost only after reading them. Tests: `node --experimental-strip-types scripts/test_boost_core.mjs`, `scripts/test_gsc.mjs` and `scripts/test_boost_track.mjs` (runs bh-track.js in a fake browser: view once per tab, click only on the post's own listing link, enquiry and booking once and only within 2 hours, nothing with Do Not Track; booked.js credits a booking only when paid).
Before deploying any edge function: `node scripts/check_edge_names.mjs` (must say ok; it catches a call to a function that
does not exist, which TypeScript-free Deno only finds at run time). The "Edge function checks" GitHub Action runs it and the
tests on every push that touches `supabase/functions/`. After a deploy, check the next `bookhomes-seo-work` response is 200.
Shared files reach a function only when that function is redeployed (each wrapper pins one commit). Check with
`node scripts/pin_drift.mjs <function>=<pinned sha> ...` (the sha from get_edge_function): it lists the imported files that
changed since the pin. bookhomes-ai and bookhomes-ai-cron import bh_seo_core (validatePage) too: redeploy them after a validator change.

Live probe (AGENT 2, 31 Dec 2026): `.github/workflows/boost-probe.yml` runs `scripts/boost_probe.mjs` at 08:29 and 19:53 UTC
(read only, no secrets, never creates a checkout). It checks /ai, the sitemap, Boost 30 £90 / Boost 3 months £240 in
`boost_packages` (no stripe_price leak), `public_pages` (no personal fields), unsigned `boost_checkout` and
`bookhomes-ai-cron` refused with 401, and up to 5 guide pages from the sitemap. A red run means the live flow broke between
agent runs. If prices ever change on purpose, update `EXPECT_PACKAGES` in the script in the same commit.
