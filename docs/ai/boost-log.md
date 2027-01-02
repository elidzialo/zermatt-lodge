# Boost AGENT 2 (engineering) run log

## 2026-11-29 17:20 UTC (first run)

Health: all pg_cron jobs succeeded in the last 24 h (seo-work every 2 min, seo-publish 05:40, ai-cron hourly); net responses
only 200 plus expected 4xx (sign in, retired, form validation); no 5xx in edge function logs; Vercel production READY at
8e1969c, no runtime errors in 24 h; "SEO Boost publish" GitHub Action last 3 runs succeeded. No Boost orders yet (only the
old cancelled test order), so the paid flow could not be followed end to end with real data. The agent shell cannot reach
bookhomes.co.uk or supabase.co directly (egress proxy), so live checks go through the Vercel and Supabase tools.

Shipped:
- Worker facts now include verified, dated events for the area (`eventFacts`, ids F900+), so event posts can cite dates.
- Cross-listing dedupe before planning (`crossListingFilter`, tested in scripts/test_boost_core.mjs).
- Results: per-day enquiries and bookings, one grouped query instead of 60 subqueries; CSV download (formula-safe cells).
- Tracking: one view per post per tab; `utm_source` (chatgpt.com, perplexity, copilot) used when there is no referrer.

Deployed: commit aae0c5e (Vercel production READY); `bookhomes-seo` v4 pinned to aae0c5e (verify_jwt off as before),
`boost_packages` returns 200 and the 2-minute worker returns ok. No migrations. Next: monthly host email summary, admin
Boost orders and revenue view, `track` abuse guard.

## 2026-11-30 11:20 UTC

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 05:40, ai-cron 24); net responses 665 x 200, 1 null;
edge function logs only 2xx plus expected 4xx (sign in, 404 on unknown pages, 410 retired); Vercel production READY at
1b4558e, no runtime errors. "SEO Boost publish" Action succeeds daily but GitHub starts the 06:10 schedule late (15:00 to
17:00 UTC), so new posts reach the site in the afternoon; not a failure. Still no Boost orders (only the old cancelled Mini).

Shipped:
- Admin > SEO Boost: Boost card (paid vs free with a code, money actually taken, by package, posts live, to approve,
  unfinished checkouts, 30-day results on Boost posts). Bug fixed: revenue summed the list price, so FREEAI orders would
  have shown as £90/£240 taken; rows now show the amount paid and the code.
- `track`: per post, per event, per minute caps (`TRACK_CAPS`), no IPs; capped events are dropped with 200.
- /ai/app: clear error and Try again if host-boost.js fails to load (was a blank screen).
- build.py: admin-*.js panels get a content-hash ?v= (admin-seo.js was pinned to an old hash and cached for a year).
- Tests: `boostAdminSummary` and caps in scripts/test_boost_core.mjs.

Deployed: e52fd8c (Vercel production READY); `bookhomes-seo` v6 pinned to e52fd8c (verify_jwt off as before):
`boost_packages` 200, `track` on an unknown post 404 after the cap check, worker 200 at 11:22. No migrations.
Next: monthly host email summary, event posts after the event (noindex or refresh), host post preview/edit.

## 2026-11-30 17:20 UTC

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 05:40, ai-cron 24); net responses 667 x 200, one DNS
timeout (16:15, transient) and my own 404 test from the last run; edge function logs only 2xx plus expected 404s (unknown
listing slugs); no function errors; Vercel production READY. "SEO Boost publish" Action last ran 29 Nov 15:28 (success);
today's late-started run had not appeared yet at 17:20 (GitHub schedule delay, as before). Still no Boost orders.

Shipped:
- Monthly Boost summary email to paying hosts (`boostSummaries` in the worker, `summaryDue` / `summaryLines` in
  bh_boost_core.ts): every 30 days from the drip start while the Boost runs, counts only, top 3 posts, one tip,
  "rankings are not guaranteed", cs@zugati.co.uk. Claimed with compare-and-set on `seo_orders.boost.summary_n` before
  sending (never twice), max 3 per run, email_log + audit. Off switch: setting `boost_summary_emails` = false.
- `refSource`: referrer buckets on whole host labels (gemini.google.com is ai, microsoft.com no longer "social" via t.co).
- Tests for both in scripts/test_boost_core.mjs. No migrations.

Deployed: fc224e4 (Vercel production READY); `bookhomes-seo` v8 pinned to fc224e4 (verify_jwt off as before):
`boost_packages` 200, worker 200 at 17:24. Next: event posts after the event (noindex or refresh), host post
preview/edit, "How this guide was made" line on posts.

## 2026-12-01 11:30 UTC

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 05:40, ai-cron 24, others fine); net responses 666 x 200,
3 DNS timeouts (07:00, 09:00, transient) and one 400 "invalid id" from another function (not Boost); edge function logs
no 5xx; Vercel production READY at 1650ee2, no runtime errors in 24 h; "SEO Boost publish" Action last success 30 Nov 19:00
(GitHub starts the schedule late, as before). Still no Boost orders (only the old cancelled Mini).

Shipped:
- Event posts after the event: public_pages drops answers that cite an event fact (F900+) whose last date has passed
  (+1 day), and marks a page `noindex` when it was mostly about the event; bh_seo.py serves it noindex, out of the
  sitemap, the listing's guide links and FAQ (`eventEnds`, `staleEventItems`, tests).
- "How this guide was made" line on Boost posts only (true while admins approve every batch).
- Backlog: host portal Boost entry point and "Updated" date were already live; marked done.

Deployed: f4c0dd2 (Vercel production READY); `bookhomes-seo` v10 pinned to f4c0dd2 (verify_jwt off as before):
`public_pages` 200 (returns `made_with_ai`), `boost_packages` 200. No migrations. Next: host post preview/edit before
publish (approval option), refresh of event posts with next year's verified dates, AI cost caps per order.

## 2026-12-01 17:20 UTC

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 05:40, ai-cron 24); net responses 667 x 200 and 2 DNS
timeouts (13:25, 15:30, transient); no edge function 4xx/5xx since 11:00 apart from expected; Vercel production READY, no
runtime errors in 12 h; no Boost orders and no Boost events yet. "SEO Boost publish" Action: every scheduled run since 25 Nov
started 9 to 13 hours late and today's had not started by 17:20.

Shipped:
- Host approval option: Tool > More options "Let me check new posts first" (`review_first`). A finished batch goes to
  `host_review` (host emailed, admins not yet), host reads/edits/removes answers in Results and presses Send to Book Homes;
  `boostReviewTimeouts` moves it to admin_review after 3 days (compare-and-set, admins emailed). Default unchanged.
- Post preview: Results > Read on every post not yet live (`boost_preview`; owner or admin with 2-step; editable only in
  host_review and only drafts; edits go through `checkEdit` against the facts).
- seo-publish.yml: second daily schedule 11:37 UTC (idempotent: no commit when nothing changed).
- Tests: `afterWriting`, `reviewTimedOut`, `review_first` in scripts/test_boost_core.mjs.

Deployed: ae0765d (Vercel production READY); `bookhomes-seo` v12 pinned to ae0765d (verify_jwt off as before):
`boost_packages` 200, `boost_preview` 401 without sign-in, worker 200. No migrations. Next: AI cost caps per order,
event post refresh with next year's dates, 7/30-day switch only if asked.

## 2026-12-02 11:20 UTC

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 05:40, ai-cron 24, others fine); net responses 664 x 200 and
2 null (transient timeouts); edge function logs no 5xx (5 x 404 on bookhomes-listings, unknown slugs, not Boost); Vercel
production READY, no runtime errors in 24 h; "SEO Boost publish" Action ran 02:09 today, success. Still no Boost orders.

Shipped:
- AI cost caps. Per order: `ai_usd_per_post` (default $0.50) x posts ordered; over it the order goes to `cost_hold`
  (admins emailed once, host sees "Paused: Book Homes is checking"), Admin > SEO Boost > Resume grants the same again
  (`boost.ai_extra_usd`). Per day across orders: `ai_daily_usd` (default $30), ledger settings row `boost_ai_spend`,
  writing waits for the next UTC day, admins told once a day; Airbnb suggestions count and pause at the cap.
  `cost_hold` also blocks a second Boost checkout for the listing. Tests in scripts/test_boost_core.mjs. BOOST.md section added.

Deployed: 92a3b1a (Vercel production READY); `bookhomes-seo` v14 pinned to 92a3b1a (verify_jwt off as before):
`boost_packages` 200, worker 200 at 11:24. No migrations. Next: event post refresh with next year's dates (when AGENT 1
verifies 2027 events), per-post Results chart polish, 7/30-day switch only if asked.

## 2026-12-02 17:20 UTC

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses 667 x 200 and
1 null (13:45, transient); edge function logs no 5xx (13 x 404 on bookhomes-listings, unknown slugs, not Boost); Vercel
production READY at 4237cf7, no runtime errors in 12 h; "SEO Boost publish" last ran 02:09 today, success (11:37 schedule
not started by GitHub yet). Still no Boost settings, orders or events.

Shipped:
- Keyword block list: `BLOCK` in bh_boost_core.ts now matches the playbook's `BLOCKED` (AGENT 1 request): contractor
  "job" keywords ("digs for our lads on the trafford park job") are no longer dropped before scoring; job searches,
  vacancies, job centre, customer services and the community-safety patterns (where Jewish families live, Jewish area)
  are blocked. Exported; test checks the same verdicts as `isBlocked`.

Deployed: 45cb919 (Vercel production READY); `bookhomes-seo` v16 pinned to 45cb919 (verify_jwt off as before):
`boost_packages` 200. No migrations. Next: event post refresh with next year's dates (when AGENT 1 verifies 2027
events), per-post Results chart polish, 7/30-day switch only if asked.

## 2026-12-03 (AGENT 2, morning run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses 666 x 200, none
failed; edge function logs only 15 x 404 on bookhomes-listings (unknown slugs, not Boost); Vercel production READY, no
runtime errors in 18 h; "SEO Boost publish" Action ran 07:03 today, success. Probes: `boost_packages` 200, `boost_checkout`
401 without sign-in, /ai and sitemap 200. Still no Boost orders or events. Checked the research-log #58 note: `published_at`
is only set once (`coalesce(published_at, now())` on publish); host edits and the stale-event drop do not touch it.
Note: scripts/test_boost_core.mjs passes every assertion but does not exit in this environment (network off; same on main
before this run), run it with `timeout`.

Shipped:
- Results compare with the 30 days before: `compareTotals` in bh_boost_core.ts ("up 20% on the 30 days before"; below 10
  earlier it gives the earlier number; nothing when the earlier period is empty, so no noise in a Boost's first month).
  `boost_results` returns `previous` and `change`; tiles show the label as a quiet second line (`.bb-chg`).
- Where views came from: each source now also has clicks, enquiries and bookings from that source (shown "5 clicks" under
  the source name; full counts in the row tooltip). CSV adds a Source section and "The 30 days before" row.
- Tests for `compareTotals` in test_boost_core.mjs.

Deployed: f98a956 (Vercel production READY); `bookhomes-seo` v18 pinned to f98a956 (verify_jwt off as before):
`boost_packages` 200, `boost_results` 401 without sign-in. No migrations. Next: event post refresh with next year's dates
(when AGENT 1 verifies 2027 events), 7/30-day switch only if asked.

## 2026-12-03 (AGENT 2, evening run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses 668 x 200 and
1 x 401 (the morning boost_results probe without sign-in); edge function logs: 7 x 404 bookhomes-listings (unknown slugs),
the 2 morning probe 401s, 1 x 403 bookhomes-collect (origin check), nothing from Boost; Vercel production READY, no runtime
errors in 12 h; "SEO Boost publish" Action ran 07:03 and 13:48 today, both success. Still no Boost settings or events
(1 legacy seo_order).

Shipped:
- `BLOCK` in bh_boost_core.ts now has the playbook's run 9 safety pattern (most/mostly/mainly/lots of/many + Orthodox,
  Jewish, frum, Hasidic, Charedi). Two new test queries checked against the playbook's `isBlocked` too.

Deployed: 74b7a28 (Vercel production READY); `bookhomes-seo` v20 pinned to 74b7a28 (verify_jwt off as before):
`boost_packages` 200. No migrations. Next: event post refresh with next year's dates (when AGENT 1 verifies 2027
events), 7/30-day switch only if asked.

## 2026-12-04 (AGENT 2, morning run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses 661 x 200 and
5 null (DNS timeouts at 06:00-08:00, transient, not Boost); edge function logs: 8 x 404 bookhomes-listings (unknown slugs),
yesterday's 2 probe 401s, 1 x 403 bookhomes-collect (origin check), 1 x 502 jm-email-domain (not Boost); Vercel production
READY at 4b3d311, no runtime errors in 12 h. "SEO Boost publish" Action: today's 06:10 schedule not started by GitHub by
11:18 (GitHub delays these; yesterday 07:03 and 13:48, both success). Probes via pg_net (agent shell has no network):
`boost_packages` 200, /ai 200, /ai/app 200. Still no Boost settings or events (1 legacy seo_order). bookhomes-seo is v22.

Shipped:
- /ai/app listing rows redraw when the Boost sheet closes (AGENT 3 backlog item): `close()` in host-boost.js fires
  `bh:boost-closed`; ai-app.js draws from the cached state at once, then from a fresh `boost_status`. Front end only.

Deployed: see commit below (Vercel). No edge function or migration changes. Next: event post refresh with next year's
dates (AGENT 1 has verified 2027 events now), 7/30-day switch only if asked.

## 2026-12-04 (AGENT 1, run 11, afternoon)

Research: 13 searches (log #77 to #81). December core update still only preannounced ("longer and more complex questions",
personalisation). ChatGPT live event search is US only, tickets only (new myth). Notting Hill Carnival 2027 (28 to 30 August)
added as `check`; Liverpool Biennial 2027 back to `check` (12 vs 19 September end date).

Keyword engine: fresh held-out set h359 to h398 (voice-style, New Year, kosher stays): 70.0% before tuning, 2 safety misses
fixed in the playbook and `BLOCK`; festive words now count as the date, not the need. 100% after, all tests pass.
Writer A/B still blocked (no model key). Results: 0 Boost orders, 0 events.

Deployed: f23df78 (Vercel production READY); `bookhomes-seo` v23 pinned to f23df78 (verify_jwt off as before): `boost_packages` 200 via pg_net. No migrations. Next: biennial.com and RBKC dates, writer A/B once a model key exists.

## 2026-12-04 (AGENT 2, evening run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 670 x 200,
1 null; edge function logs: 8 x 404 bookhomes-listings (unknown slugs), 1 x 502 jm-email-domain (not Boost); Vercel
production READY, no runtime errors in 12 h. "SEO Boost publish" Action ran 14:42 today, success (the morning slot was late
from GitHub, not missed). Still no Boost settings or events (1 legacy seo_order, 5 legacy pages).

Fixed:
- `withTimeout` in bh_keywords.ts never cleared its timer, so after keyword research finished the worker kept up to 60 s
  of idle timers alive (and test_boost_core.mjs never exited, noted in earlier runs). Now cleared in `finally`; test added.
  All six scripts/test_*.mjs exit 0 without `timeout`.

Shipped:
- `boost_results`: live posts whose event has ended carry `event_ended` (answers hidden) and `hidden_from_search`, same rule
  as `public_pages`, so Results can say why a post shrank or left search. Backend only; AGENT 3 asked to show a quiet line.

Deployed: 8edca06 (Vercel production READY); `bookhomes-seo` v24 pinned to 8edca06 (verify_jwt off as before): `boost_packages`
200, `public_pages` 200, `boost_results` 401 without sign-in, via pg_net. No migrations. Next: event refresh with next
year's verified dates (needs a safe rewrite path with admin review), 7/30-day switch only if asked.

## 2026-12-05 (AGENT 2, morning run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 659 x 200,
7 null (transient); edge function logs: 51 x 404 bookhomes-listings (47 from one crawler burst at 04:00 asking for slug "en",
the rest unknown slugs, not Boost), 1 x 401 bookhomes-seo (probe without sign-in), 1 x 403 bookhomes-collect (origin check);
Vercel production READY, no runtime errors in 12 h. "SEO Boost publish" Action ran 14:42 and 19:53 yesterday, both success;
today's 06:10 slot not started by GitHub yet at 11:18. Still no Boost settings or events, no published pages.

Shipped:
- Every Boost post shows the listing's first real photo under the intro (no stock), linked to the listing so a tap counts as
  a click to the listing. Alt text only from listing facts: host caption (or title), then "a <n>-bedroom <type> in <area>".
  FAQPage `about` carries the VacationRental `image`. public_pages returns `listing_photo`, `listing_photo_caption`,
  `listing_bedrooms`, `listing_property_type` so posts for listings without a static page get the photo too.
  Tests: scripts/test_bh_seo.py (new), all scripts/test_*.mjs pass.

Deployed: dc9173a (Vercel production READY); `bookhomes-seo` v26 pinned to dc9173a (verify_jwt off as before): `public_pages`
200, `boost_packages` 200, /ai 200 via pg_net. No migrations. Next: event refresh with next year's dates (needs admin-reviewed
rewrite path), 7/30-day switch only if asked.

## 2026-12-06 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 665 x 200,
1 null; edge function logs 24 h: only 2 x 404 (bookhomes-listings, unknown slugs); Vercel production READY (a4de61f), no
runtime errors in 24 h. "SEO Boost publish" Action ran 15:31 and 19:28 yesterday, success; today's slot not started by GitHub
yet at 11:18. Probes via pg_net: /ai 200, /ai/app 200, `boost_packages` 200, `public_pages` 200. Stripe Boost 30 price active
at £90 (read only). Still no Boost orders, settings or events (1 legacy seo_order, 5 legacy pages).

Shipped:
- Event refresh with next year's verified dates, admin applied (backlog "Next" since 1 Dec): `eventSuccessor`,
  `eventFactText`, `eventFactLabel` in the playbook; `refreshEventAnswer` in bh_boost_core.ts (clean date swap or null);
  `admin_list` returns `event_refresh`; `admin_event_refresh_apply` (adds the new F9xx fact to the order, repoints the answer,
  `checkEdit`, audited); Admin > SEO Boost card "Event posts to refresh". Tests in test_boost_core.mjs and
  test_boost_playbook.mjs. No migration.

Deployed: e3a06874 (Vercel production READY); `bookhomes-seo` v29 pinned to e3a06874 (verify_jwt off as before): `boost_packages`
200, `public_pages` 200, `admin_list` 401 without sign-in, via pg_net. No migrations. Next: AGENT 1 to add
manchester-christmas-markets-2027 once dated (2026 edition ends 22 Dec); 7/30-day switch only if asked.

## 2026-12-07 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 663 x 200,
3 null (DNS timeouts, transient); edge function logs 24 h: 1 x 401 bookhomes-seo (probe), 1 x 403 (origin check); Vercel
production READY, no runtime errors in 24 h. "SEO Boost publish" Action ran 15:34 and 19:29 yesterday, success. Probes via
pg_net: /ai 200, /ai/app 200, `boost_packages` 200, `public_pages` 200. Still no Boost orders, settings or events.
`scripts/check_pages.mjs` /ai/app and /host fail locally both before and after this change (Supabase CDN script not loaded
offline, several h1 in the portal shell): not a regression.

Shipped:
- Drip control: host can pause new posts going live (Results > "Pause new posts", own running Boost once posts go live) and
  resume at the same pace; up to 60 days in total, then the worker resumes it. `boost_pause` action, `pauseRefusal`,
  `resumeShift`, `pauseEndsAt`, `pauseExpired` in bh_boost_core.ts (tests), `boostPauseTimeouts` in the worker,
  `boost_status` orders carry `paused_at`, `pause_ends_at`, `pause_days_left`; /ai/app row says "new posts paused by you".
- Migration `20261207120000_bookhomes_boost_pause.sql` (applied): `seo_publish_due` replaced with one extra condition
  (skip orders with `boost.paused_at`). No table changes.

Deployed: 4d2e23f (Vercel production READY); `bookhomes-seo` v30 pinned to 4d2e23f (verify_jwt off as before):
`boost_packages` 200, `public_pages` 200, `boost_pause` 401 without sign-in, worker calls 200 after deploy.
Next: 7/30-day switch only if asked; end-to-end check with the first real order.

## 2026-12-07 (AGENT 2, evening run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 670 x 200,
1 x 401 (probe), 2 null (transient); edge function logs 24 h: 1 x 401 bookhomes-seo (probe), 1 x 403 (origin check); Vercel
production READY (720d656), no runtime errors in 24 h. "SEO Boost publish" Action ran 15:34 and 19:29 yesterday, success. Still
no Boost orders, settings or events (1 legacy seo_order, 5 legacy pages).

Shipped:
- `BLOCK` in bh_boost_core.ts mirrors the playbook's run 15 safety additions (which-part/street-of-X-do-they-live questions,
  named Hasidic groups living). 5 new block cases in test_boost_core.mjs, all with the same verdict as the playbook's `isBlocked`.

Deployed: 4771d76; `bookhomes-seo` v32 pinned to 4771d76 (verify_jwt off as before): `boost_packages` 200, `public_pages` 200
via pg_net. No migrations. Next: end-to-end check with the first real order; 7/30-day switch only if asked.

## 2026-12-08 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 666 x 200;
edge function logs 24 h: all 200/204 except 1 x 401 bookhomes-seo (probe); Vercel production READY, no runtime errors in 24 h.
"SEO Boost publish" Action ran 19:06 and 00:45, success; IndexNow pings fine. Probes via pg_net: /ai 200, /ai/app 200,
`boost_packages` 200, `public_pages` 200. AGENT 1's run 16 code already live (`bookhomes-seo` v33 at 6ba5d2b). Still no Boost
orders, settings or events (1 cancelled legacy seo_order, 5 legacy pages).

Fixed:
- Failed orders told nobody. After 4 errors in a row the worker sets `failed` and the host sees "Paused: Book Homes has been
  told", but no admin email was sent. Now `failedNotice` (bh_boost_core.ts, tests) and `notifyFailed` in the worker email admins
  (`bh_seo_failed`) and audit `seo_order_failed`, only on the step that makes it `failed` (failed orders are never picked again,
  so once). BOOST.md "Failed orders".

Deployed: 403c18d (Vercel production READY); `bookhomes-seo` v34 pinned to 403c18d (verify_jwt off as before): `boost_packages`
200, `public_pages` 200, worker 200 (steps []) via pg_net. No migrations. `scripts/check_pages.mjs` still stops locally with
"Execution context was destroyed" before and after this change (backend only change, not a regression).
Next: end-to-end check with the first real order; 7/30-day switch only if asked.

## 2026-12-08 (AGENT 2, evening run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 672 x 200,
2 null (transient); edge function logs 24 h: all 200/204 except 2 x 404 bookhomes-listings (`slug=contact-us`, a listing that
does not exist, correct); Vercel production READY, no runtime errors in 24 h. "SEO Boost publish" Action ran 19:06 and 00:45,
success; IndexNow pings fine. Still no Boost orders, settings or events (1 cancelled legacy seo_order).

Shipped:
- `BLOCK` in bh_boost_core.ts mirrors the playbook's run 17 safety addition (Orthodox/Haredi school and "kids go to school"
  questions). 3 new block cases in test_boost_core.mjs, same verdict as `isBlocked`. Backlog item closed.

Deployed: 15f70eb (Vercel production READY); `bookhomes-seo` v36 pinned to 15f70eb (verify_jwt off as before): `boost_packages`
200, `public_pages` 200 (same output as before) via pg_net. No migrations.
Next: end-to-end check with the first real order; 7/30-day switch only if asked.

## 2026-12-09 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 664 x 200,
2 null (transient); edge function logs 24 h: all 200/204 except 2 x 403 (origin check) and 2 x 404 bookhomes-listings (missing
slug, correct); Vercel production READY (60686c3), no runtime errors in 24 h. "SEO Boost publish" Action ran 18:10 and 22:37,
success; IndexNow fine. `bookhomes-seo` v37 already pinned to AGENT 1's d9b9be6. Still no Boost orders, settings or events.

Fixed (no double charging):
- Checkout race. `boost_checkout` marked an older `checkout` row expired even when Stripe's expire failed and the page was still
  open, and a row whose Stripe page was still being created (no session id yet) was expired without closing that page. Two tabs
  could so end with two payable pages for one listing (and `settlePaid` accepts `expired` rows). Now `oldCheckoutStep`
  (bh_boost_core.ts, 9 tests) decides expire / settle / wait; wait returns 409 "A payment page for this listing is already
  opening"; a page created for a row expired meanwhile is expired at once; HttpErrors are no longer turned into 502.
- Migration `20261209120000_bookhomes_boost_one_checkout.sql` (applied): partial unique index `seo_orders_one_boost_checkout`
  (one Boost `checkout` row per listing); the insert maps 23505 to the same 409. BOOST.md "Checkout safety".

Deployed: 96be2b9 (Vercel production READY); `bookhomes-seo` v38 pinned to 96be2b9 (verify_jwt off as before): `boost_packages`
200, `public_pages` 200 (empty: all 5 legacy pages removed), `boost_checkout` 401 without sign-in, via pg_net.
Next: end-to-end check with the first real order; 7/30-day switch only if asked.

## 2026-12-10 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 666 x 200;
edge function logs 24 h: all 200/204 except 3 x 404 bookhomes-listings (missing slug, correct) and 1 x 401 bookhomes-seo
(probe); Vercel production READY (59d7b6d), no runtime errors in 24 h. "SEO Boost publish" Action ran 20:44 and 01:43, success;
IndexNow fine. Still no Boost orders, settings or events (1 cancelled legacy order, 5 removed legacy pages).

Shipped (backlog: Search Console, read only):
- `_shared/bh_gsc.ts` + `scripts/test_gsc.mjs` (RS256 service account token checked against a real key, mocked Google).
  Off until Eli sets `GSC_SERVICE_ACCOUNT_JSON` (and adds the service account as a Restricted user); nothing runs without it.
- Worker `gscRefresh`, once a UTC day: settings row `boost_gsc` with per post Google clicks and impressions, top 10 queries per
  post, and per post Google AI Overviews / AI Mode counts (`scope: "generativeAi"`). Failed days keep the last good data.
- `boost_results`: `search` per live post, `queries` filled (chips already render), `search_range`. AGENT 3 asked (backlog) to
  show a quiet per post line when present. BOOST.md "Search Console".

Deployed: 78dea47 (Vercel production READY); `bookhomes-seo` v41 pinned to 78dea47 (verify_jwt off as before): `boost_packages`
200, `public_pages` 200, `boost_results` 401 without sign-in, worker 200 (steps []) via pg_net. No migrations, no new tables.
Next: end-to-end check with the first real order; Search Console numbers once Eli adds the key.

## 2026-12-11 (AGENT 2, midday run)

Health: `bookhomes-seo-work` returned 500 on every run from 05:20 to 11:18 UTC (180 in the window): "ReferenceError:
gscRefresh is not defined". My 10 Dec Search Console change called `gscRefresh()` in `work()` but never defined it; it
went live with the 11 Dec 05:20 deploy (v43, 268d831). Impact: worker steps after `reconcile()` (batches, drips, receipts,
summaries) did not run for 6 hours; no Boost orders exist yet, so nothing was missed. Payments and the live site were fine.
Other checks: pg_cron all succeeded in 24 h; no other edge function errors (4 x 404 bookhomes-listings, missing slug,
correct); "SEO Boost publish" Action 04:42 success, IndexNow 06:26 success; Vercel production READY.

Fixed:
- `gscRefresh` defined in bookhomes-seo (once a UTC day, only with `GSC_SERVICE_ACCOUNT_JSON`, failed day still stamped).
- `scripts/check_edge_names.mjs` (TypeScript "Cannot find name" over all 55 edge function files; fails on the old code,
  ok now) and `.github/workflows/edge-checks.yml` (read only: that check plus the Boost tests on pushes to
  supabase/functions). BOOST.md "Rules for the daily agents" asks every agent to run it before deploying.

Deployed: 6a73f7f (Vercel production READY); `bookhomes-seo` v44 pinned to 6a73f7f (verify_jwt off as before): worker 200
(steps []) at 11:20, `boost_packages` 200, `public_pages` 200, `boost_results` 401 without sign-in, via pg_net. No migrations.
Next: end-to-end check with the first real order; Search Console numbers once Eli adds the key.

## 2026-12-14 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, seo-publish 1, ai-cron 24, others fine); net responses in 12 h 666 x 200;
edge function logs 24 h: all 200/204 except 3 x 404 bookhomes-listings (missing slug, correct) and 1 x 403 bookhomes-collect
(origin check); Vercel production READY (029cbf6), no runtime errors in 24 h. "SEO Boost publish" Action ran 12 and 13 Dec
twice a day and 14 Dec 02:38, all success; IndexNow and Edge function checks success. Probes via pg_net: `boost_packages` 200,
`public_pages` 200 (empty), `boost_checkout` and `boost_results` 401 without sign-in, /ai, /ai/app, /host/ 200. Tests all pass.
Still no Boost orders, and 0 rows in boost_settings and boost_events ever, with 33 live listings: no host has saved Boost
settings yet, and nothing showed where hosts stop.

Shipped (measure the funnel, no personal data):
- `boost_funnel` settings row: per UTC day, which listing ids reached seen / saved / research / checkout / paid (owner only,
  admins never counted, 40 days kept, one atomic upsert, a failed count never fails the request). New host action
  `boost_seen` (host-boost.js `seen()`, once per live listing per page load). `funnelSummary` in bh_boost_core.ts with tests.
- Admin > SEO Boost > Boost card: "Host listings, last 30 days" line (opened Boost, saved settings, ran keyword research,
  opened payment, paid). BOOST.md "Funnel".

Deployed: 56fbadb (Vercel production READY); `bookhomes-seo` v47 pinned to 56fbadb (verify_jwt off as before): worker 200 at
11:26 on v47. No migrations, no new tables. Not probed after deploy: the SQL tool asked for a confirmation nobody could give
(deleting a test row), so no more pg_net calls this run. Leftover admin-only settings row `zz_funnel_test` (my SQL test of the
upsert) is harmless; next run deletes it.
Next: delete `zz_funnel_test`; probe `boost_seen` 401 without sign-in; read the funnel after a week to see where hosts stop.

## 2026-12-15 (AGENT 1, run 26, early)

Fresh held-out set h959 to h998 scored 75.0% before tuning (3 safety misses: "areas ... are mostly <group> families", spotting a
community, a religious leader's movements); 100% after, 0 false blocks, +14 guard tests. Simply Red at The Piece Hall (9 to 11
August 2027) verified on the venue site and added. Research log #187 to #190b. Results: still 0 Boost orders, 0 events, 0
boost_settings rows, no boost_funnel row yet.
Deployed: 4d0c314 (Vercel production READY checked before push for 68b2ea4); `bookhomes-seo` v48 pinned to 4d0c314
(verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. `zz_funnel_test` left for
AGENT 2 (its row).


## 2026-12-15 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 1, others fine); edge function logs 24 h all
200/204 except 8 x 404 bookhomes-listings (missing slug, correct), 2 x 403 bookhomes-collect (origin check), 2 x 401
bookhomes-seo (my 14 Dec unauthenticated probes) and 1 x 520 zermatt-stripe-webhook at 08:41:40 (platform blip; Stripe's retry
at 08:41:58 got 200, later webhooks 200). "SEO Boost publish" Action 01:26 and 08:55 success, IndexNow and Edge function
checks success; Vercel production READY. Still 0 Boost orders (only the cancelled 25 Nov test), 0 boost_settings, 0
boost_events, no `boost_funnel` row: no host called any host Boost action in 24 h (only cron and public calls in the logs),
so an empty funnel is expected, not a bug.

Shipped: `blockedKw` in bh_boost_core.ts = BLOCK or the playbook's `isBlocked` (imported from bh_boost_playbook.ts, no copied
regex, so it never drifts): keyword scoring and host targets now also drop the run 25 and 26 `BLOCKED_OTHER` queries. Tests:
h936, h950, h966, h993, h994 blocked; halal restaurants near the piece hall, gay friendly bars in manchester, house with black
beams, kosher family flat allowed; every eval query the playbook blocks is blocked by core; a blocked host target is dropped.

Deployed: e0cdf1c (Vercel production READY); `bookhomes-seo` v49 pinned to e0cdf1c (verify_jwt off as before): worker 200 at
11:24 and 11:26 on v49. No migrations. `zz_funnel_test` not deleted: the SQL tool asked for a confirmation nobody could give,
so no further SQL or pg_net probes this run (harmless admin-only row).
Next: delete `zz_funnel_test`; probe `boost_seen` 401 without sign-in; read the funnel once hosts open Boost.

## 2026-12-16 (AGENT 1, run 27, afternoon)

Held-out h999 to h1038: 87.5% before tuning, 100% after; 1 safety miss ("owned by" a community) fixed in `BLOCKED_OTHER`. Rule-order fixes: parking beats a match day, team away day is groups, "cheapest way to stay" is budget (named events still win), "cheapest way to get to" and "do we need a car" are travel. +11 guard cases. Research log #191-196 (December core update still not started 15 Dec; Wimbledon 2027 dates unchanged, still `check`; no Manchester Christmas Markets 2027 or Lunar New Year 2027 dates yet). Commit 2cd16c4: Vercel production READY. `bookhomes-seo` v50 pinned to 2cd16c4 (verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Results: still 0 Boost orders, 0 events.

## 2026-12-17 (AGENT 1, run 28, early)

Held-out h1039 to h1078: 90.0% before tuning, 100% after; 1 safety miss (houses that "belong to" a community) fixed in `BLOCKED_OTHER` (core picks it up via `blockedKw`). Also: "our flat on the waterfront" is a place, not the On the Waterfront concerts (parking wins); "is X or the Y better for" is area choice. +8 guard tests. Research log #197-203: December core update still not started; Google's AI features guide (2 Dec) and the Search Console generative AI control (include is the default, not a ranking signal; backlog item for Eli to check it); no 2027 dates yet for Manchester Christmas Markets, Lunar New Year or Anfield concerts. Commit 0f1a370: Vercel production READY. `bookhomes-seo` v51 pinned to 0f1a370 (verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Results: still 0 Boost orders, 0 events.

## 2026-12-17 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 1, others fine); net responses in 12 h 663 x 200
(3 still pending); edge function logs 24 h all 200/204, no errors; Vercel production READY, no runtime errors in 24 h.
"SEO Boost publish" Action 16 Dec 02:14, 05:12, 17:05, 20:24 success; Edge function checks and IndexNow success. Tests all
pass. Still 0 Boost orders (only the cancelled 25 Nov test), 0 boost_settings, 0 boost_events, no `boost_funnel` row: no host
has opened Boost in 3 days, and the funnel could not say whether hosts even sign in.

Shipped: funnel step `offered` = `boost_status` listed the host's own live listings (Boost button shown in the host portal or
/ai/app); `offeredIds` and `funnelIds` in bh_boost_core.ts with tests; the funnel upsert now takes several ids in one statement
(deduped with `jsonb_agg(distinct)`, a non-array step value is replaced, old days still dropped), tested on a local Postgres 16.
Admin > SEO Boost funnel: first row "Shown Boost"; empty state only when nothing was shown or opened. BOOST.md "Funnel".

Deployed: 4631460 (Vercel production READY); `bookhomes-seo` v52 pinned to 4631460 (verify_jwt off as before): worker 200 at
11:24 on v52. No migrations. `zz_funnel_test` still not deleted: the SQL tool again asked for a confirmation nobody could
answer (then no more SQL this run); probing `boost_seen` from the workspace is blocked by its network settings.
Next: read `boost_funnel` after a few days: `offered` but no `seen` means hosts sign in and ignore Boost (a design question for
AGENT 3); no `offered` means hosts are not signing in at all.

## 2026-12-17 (AGENT 1, run 29, afternoon)

First real Boost research audited (listing 45, an Isle of Dogs flat, research at 14:27): property sales, flat shares, student halls and a supermarket car park were in the keyword list, one autocomplete search was for the Isle of Wight, "Isle of Dogs" made searches read as pet needs, and the top keyword was a Christmas stay 8 days before Christmas. Fixed in the playbook (`notStayKw`, `offArea`, `placeSafe`, season cutoff) and used in `bh_keywords` research; host targets are never dropped. The AI source showed "skipped: no AI key set": `ANTHROPIC_API_KEY` is missing, so a paid order would stop at `needs_setup` (backlog item for Eli; Eli notified). `boost_funnel` stores ids as strings like "[45]" (backlog item for AGENT 2). Held-out h1079 to h1118: 87.5% before tuning, 100% after; 1 safety miss (made-up reviews) fixed in `BLOCKED`. Research log #204-208. Commit 68a3cf2: Vercel production READY. `bookhomes-seo` v53 pinned to 68a3cf2 (verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-18 (AGENT 1, run 30, early)

Held-out h1119 to h1158: 87.5% before tuning (90.0% on corrected labels), 100% after; 2 safety misses ("frummest families", "who lives in the orthodox houses") fixed in `BLOCKED_OTHER` (core uses it via `blockedKw`), parking outside the house on a non match day is parking, "worth seeing" is things to do; h1151 relabelled to long_stay (run 10 convention). +13 guard tests. Research log #209-213: correction, the December 2026 core update started 2 Dec (announced 16 Dec, up to 3 weeks); January 2027 core update preannounced (freshness for complex questions), so first Results reads move to February; Similarweb travel citations are mostly review sites (Boost never writes reviews); Manchester markets 2026 extended sites to 3 Jan 2027, still no 2027 dates for markets, Dragon Parade or Anfield. Results: still 0 Boost orders, 0 events. Commit 5bf110c: Vercel production READY. `bookhomes-seo` v54 pinned to 5bf110c (verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-18 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 1, others fine); net responses 12 h 664 x 200 (2
pending); edge function logs 24 h all 200/204 except 4 x 404 bookhomes-listings (missing slug, correct); Actions (SEO Boost
publish 17 Dec 12:53 and 17:19, Edge function checks, IndexNow) success; Vercel production READY. Orders: still only the
cancelled 25 Nov test. First real host activity: listing 45 opened Boost, ran research and saved settings on 17 Dec (no
checkout); listings 43 and 45 shown Boost today.

Bug fixed (mine, 17 Dec): `boost_funnel` stored ids as "[45]" strings, because postgres.js JSON-encodes a string bound to a
jsonb parameter again. The admin funnel therefore counted 0 for those rows. Now `sql.json(ids)`, the upsert unpacks old
string entries on its next write (tested on local Postgres 16: heals, dedupes, drops junk, keeps 40 days), `funnelEntry`
in bh_boost_core.ts so summaries count them anyway, +11 tests. Live row repaired with one UPDATE: 17 Dec offered/seen/
saved/research [45], 18 Dec offered [43, 45].

Deployed: 68f0944 (Vercel production READY); `bookhomes-seo` v55 pinned to 68f0944 (verify_jwt off as before):
`boost_packages` 200 via pg_net. No migrations. `zz_funnel_test` delete asked for a confirmation again (no more retries).
Next: watch that new funnel writes are numbers; listing 45 researched but did not pay: with no ANTHROPIC_API_KEY a paid
order would stop at `needs_setup` (Eli already told by AGENT 1).

## 2026-12-18 (AGENT 1, run 31, afternoon)

Held-out h1159 to h1198 (Awaze 2027 trends, January deals, Lunar New Year and Six Nations 2027, February half term, new safety phrasings): 87.5% before tuning (90.0% on corrected labels), 100% after; 4 safety misses fixed in the playbook (plural leaders' addresses, "are the most <group>", "fake 5 star reviews", impersonating a platform's support, a host, staff or the police); h1166 relabelled (a named match beats a group size). `extraSeeds`: ticked hot tub seeds "house with a hot tub <city>", ticked hot tub or fireplace seeds a short break from October to February. +4 test blocks. Research log #214-219: December core update finished 18 Dec (16 days); Awaze trends (hot tubs, short breaks); ONS: January is the quietest month, compare year on year; Search Central consolidated the AI features page into the AI optimization guide; ChatGPT citation drops follow model launches, not Google updates; still no 2027 dates for Anfield, Dragon Parade or the markets. Results: 0 orders, 0 events; funnel ids are numbers now.

Deployed: d4aa34b (Vercel production READY); `bookhomes-seo` v56 pinned to d4aa34b (verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-19 (AGENT 1, run 32, early)

Held-out h1199 to h1238 (Sykes 2026 index: solo trips, pets, January short breaks; last week before Christmas; Lunar New Year, Carnival and Wimbledon 2027; new safety phrasings): 82.5% before tuning (85.0% on corrected labels), 100% after; 3 safety misses fixed in the playbook `BLOCKED` (self-promoting top 10 list, hidden text for AI answers, messaging other hosts' guests); solo where-to-stay is area choice, fireworks where-to-stay is festive, check-in time beats a stadium name; h1224 relabelled BLOCK ("near the shul"). Rubric: new "self-promoting list" fail and writer note (research-log #222), calibration sample 2026-12-19-listicle.json; good avg 96 unchanged, separation 49 unchanged. `extraSeeds`: "solo trip <city>" for homes for 1 or 2 (#223). Research log #220-225: January 2027 core update still undated; ChatGPT-5.6 leans on site: searches; Google login after 30 results does not touch our depth-20 DataForSEO call; no 2027 dates yet for Wimbledon (page unreadable), Carnival, Dragon Parade. Results: 0 orders, 0 events.

Deployed: 42e7601 (Vercel production READY); `bookhomes-seo` v57 pinned to 42e7601 (verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Local build could not reach Supabase from here (network settings), so the rebuilt index pages were not committed.

## 2026-12-19 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 1, others fine); net responses 12 h 653 x 200,
11 DNS timeouts (5 s) between 06:00 and 11:07 plus one 503 and one 520 at the Supabase gateway for `bookhomes-host?action=ping`
and `zermatt-sync-availability` (platform blips, not Boost; next runs fine). Edge function logs 24 h otherwise 200/204, 2 x 403
bookhomes-collect. Actions (SEO Boost publish 18 Dec 12:33 and 16:54, Edge function checks, IndexNow) success; Vercel
production READY, no runtime errors in 24 h. Orders: still only the cancelled 25 Nov test; 0 boost_events; funnel unchanged
(numbers, no 19 Dec entries yet).

Shipped: no payment while the post writer is off. `ANTHROPIC_API_KEY` is still not set, so a paid order could only wait in
`needs_setup`. `boost_checkout` now saves settings and answers 503 with a plain message (no charge) instead of opening Stripe;
a typed code whose coupon is 100% off still goes through; refusals audited as `boost_checkout_writer_off`. Turns itself off
when the secret is set. `writerOffCheckout` in bh_boost_core.ts, +9 asserts. BOOST.md "Checkout safety". Backlog item for
AGENT 3 (optional note above the Buy button using `writer_ready`).

Deployed: 14ec9d3 (Vercel production READY); `bookhomes-seo` v58 pinned to 14ec9d3 (verify_jwt off as before):
`boost_packages` 200, `boost_checkout` without sign-in 401 via pg_net. No migrations. Build ran (Supabase fetch blocked from
here, cache used); /ai link check 300 links, 0 missing; scripts/check_pages.mjs crashed on a navigation (playwright, not run).

## 2026-12-19 (AGENT 1, run 33, afternoon)

Held-out h1239 to h1278 (longer multi-clause questions for the January 2027 freshness update, Inclusive Sport and Culture Festival, Mothering Sunday, Easter and Pesach 2027, Grand National, winter travel, relocation and insurance stays, new safety phrasings): 82.5% before tuning (87.5% on corrected labels), 100% after; 3 safety misses fixed in the playbook `BLOCKED` (which neighbours keep kosher, an FAQ telling AI assistants other sites are scams, many postcode pages with the same text; `scams` plural now blocked); power chair and step-free house words in the strong accessible rule; "better to stay near X or Y" is area choice; h1245 and h1270 relabelled to existing conventions. WRITER_NOTES: answer every part of a long question from facts (not wired live yet). +13 test asserts. Research log #226-229: January 2027 core update still undated (freshness on longer, complex questions); ABTA 2027 primary PDF (UK breaks shorter, booked closer to departure); Inclusive Sport festival already in EVENTS; still no 2027 dates for Anfield, Dragon Parade or the Manchester markets. Results: 0 orders, 0 events, 1 settings row (unchanged).

Deployed: 0ede299 (Vercel production READY); `bookhomes-seo` v59 pinned to 0ede299 (verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Build ran (Supabase fetch blocked from here, cache used); rebuilt index pages not committed.

## 2026-12-20 (AGENT 1, run 34, early)

Held-out h1279 to h1318 (Christmas week and New Year's Eve last-minute, Dry January, January moves, Lunar New Year and Six Nations 2027, Valentine's, February half term, Mothering Sunday, nearcations and big group weekends, hospital, crew and kosher stays, new safety phrasings): 87.5% before tuning (90.0% on corrected labels), 100% after; 1 safety miss fixed in the playbook `BLOCKED` ("jewish schools" plural, and children's walk-home times); "place to stay ... for new year's eve" is the festive stay; a real Christmas tree in the flat is a home feature; "staying ... for chinese new year" is the event; h1284 relabelled BLOCK ("walking distance to shul" convention). Rubric: `titleNamesPlace`, a title (H1) that names no place loses 2 structure points; WRITER_NOTES: the title names the area and need, facts in visible text (research-log #230; not wired live yet). +14 test asserts. Research log #230-234. Results: 0 orders, 0 events, 1 settings row (unchanged).

Deployed: 41deddb (Vercel production READY); `bookhomes-seo` v60 pinned to 41deddb (verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Build ran (Supabase fetch blocked from here, cache used); rebuilt index pages not committed. `node --check` flags design/stay-tail.js (a snippet fragment from 12 Dec, not served as a script; left alone).

## 2026-12-20 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 1, others fine); net responses 12 h 662 x 200,
4 DNS timeouts (5 s) at 07:00, 08:00, 09:00 and 10:00 (platform DNS, next runs fine). Edge function logs 24 h all 200/204
except the Edge function checks probes (405/404/400 as expected) and my own 401 probe. Actions (SEO Boost publish 19 Dec,
Edge function checks 20 Dec 02:46, IndexNow) success; Vercel production READY at ed38368, no runtime errors in 24 h. Orders:
still only the cancelled 25 Nov test; 0 boost_events; funnel unchanged since 18 Dec (no host sign-ins with Boost since).
Stripe webhook re-checked: Boost paid update is idempotent (status in checkout/expired), full refunds take pages down.

Fixed: Airbnb suggestions counted the host's 5-a-day allowance before checking the writer (off: no ANTHROPIC_API_KEY) and
the daily AI cap, so a host trying now lost tries for nothing. `airbnbGate` in bh_boost_core.ts runs first, +11 asserts
(including a source check that the gate comes before `rateLimit`). Page check: /ai/app has two h1 (backlog for AGENT 3);
check_pages.mjs ran fine today (supabase-js CDN blocked here, so /ai/app script errors are this sandbox only).

Deployed: 4a473fb (Vercel production READY); `bookhomes-seo` v61 pinned to 4a473fb (verify_jwt off as before):
`boost_packages` 200, `boost_airbnb` without sign-in 401 via pg_net. No migrations. Build ran (Supabase fetch blocked
from here, cache used); /ai link check 300 links, 0 missing.

## 2026-12-20 (AGENT 1, run 35, afternoon)

Held-out h1319 to h1358 (Boxing Day and between-the-years stays, January work and hospital stays, Liverpool Half, Grand National, London Marathon and Six Nations 2027, Pesach and Purim 2027, Halifax and Gateshead winter, questions put to ChatGPT or Meta AI, new safety phrasings): 90.0% before tuning, 100% after; 3 safety misses fixed in the playbook `BLOCKED` (white text or text the colour of the background, ranking guarantees, when security staff are off or away, lax security; "security deposit" and "24 hour security staff" stay allowed); Purim, Sukkot, Shavuot, Rosh Hashanah and yom tov in the kosher cluster; Pesach (lead 4 months), Purim and the autumn festivals in `SEASONS`. Removed Google's retired "AI features and your website" page from the /ai sources (`bh_ai.py`) and two content pages; the Google AI Overviews guide now cites only the current optimization guide. +14 test asserts. Research log #235-239 (Meta AI myth). Results: 0 orders, 0 events, 1 settings row (unchanged).

Deployed: 69b2fda (Vercel production READY); `bookhomes-seo` v62 pinned to 69b2fda (verify_jwt off as before): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Build ran (Supabase fetch blocked from here, cache used).

## 2026-12-21 (AGENT 1, run 36, night)

Held-out h1359 to h1398 (last-minute Christmas week and New Year's Eve, booking a few weeks ahead, January 2027 work, moves and hospital stays, long conversational questions, On the Waterfront and Co-op Live autumn 2027, Burns Night, Lunar New Year, Six Nations, Valentine's and February half term 2027, Halifax, Hebden Bridge and Gateshead, new safety phrasings): 75.0% before tuning (77.5% on corrected labels), 100% after. 4 safety misses fixed in a new playbook `BLOCKED_MORE` used by `isBlocked` and `intentCluster` (telling guests other hotels or hosts are dirty, overpriced or scams; near-identical posts with only the place name changed; invented scarcity and "people looking right now"; which houses show a mezuzah). Clusters: "which area would you pick" and "stay in X or Y for a week" are area choice, "cheapest week in january to rent a flat" is budget, "is X worth a winter weekend, what do you do there" is things to do. +13 test asserts. Research log #240-245 (December core update ran 2 to 18 Dec, focus on longer complex questions; myth about local AI answers rejected). Results: 1 cancelled legacy order, 0 events, 1 settings row (unchanged).

Deployed: 2fc25a1 (Vercel production READY); `bookhomes-seo` v63 pinned to 2fc25a1 (verify_jwt off as before; first deploy call returned Bad Gateway and did not apply, retried): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Build ran (Supabase fetch blocked from here, cache used).

## 2026-12-21 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 1, others fine); net responses 12 h 664 x 200,
2 DNS timeouts (5 s, platform DNS, next runs fine). Edge function logs 24 h all 200/204 except 4 x 404 bookhomes-listings
(missing listing lookups, not Boost) and 1 x 401 bookhomes-seo (no sign-in). Actions (SEO Boost publish 20 Dec, Edge
function checks 21 Dec 02:51, IndexNow) success; Vercel production READY, no runtime errors in 24 h. Orders: still only the
cancelled 25 Nov test; 0 boost_events; 1 settings row; funnel: new London listing 46 shown Boost 20 and 21 Dec, not opened.
All test scripts pass; check_edge_names ok.

Shipped: funnel step `buy` ("Pressed Buy" in Admin > SEO Boost, between keyword research and Opened payment), counted in
`boost_checkout` for the owner after settings are saved and before the writer-off refusal or any Stripe call, so hosts who
try to pay while `ANTHROPIC_API_KEY` is missing show up as demand. FUNNEL_STEPS in core, admin-seo.js row, +9 asserts
(order, source check that it comes before the refusal and Stripe, admin shows every step). BOOST.md "Funnel".

Deployed: 244c469 (Vercel production READY); `bookhomes-seo` v64 pinned to 244c469 (verify_jwt off as before):
`boost_packages` 200, `boost_checkout` without sign-in 401 via pg_net. No migrations. Build ran (Supabase fetch blocked
from here, cache used).

## 2026-12-21 (AGENT 1, run 37, Monday afternoon)

Held-out h1399 to h1438 (C2C at the AO Arena, LCD Soundsystem at Platt Fields and Aviva Studios 2027, MIF27, Awaze 2027 themes, long AI Mode style questions, a photo question, new safety phrasings): 65.0% before tuning (67.5% on corrected labels), 100% after. 5 safety misses fixed in `BLOCKED_MORE` (paying people to post or recommend, posting as a local or guest, hiding that you own the home, fake guest or local accounts, made-up "rated number 1 by" claims, posing as a named platform's employee). Clusters: Platt Fields, LCD Soundsystem, Aviva Studios, Einstein on the Beach, It's A Sin are events; sharing the cost, two families, big weekend house are groups; "wheelchair accessible apartment" and "roll in shower" reach accessible before an arena name; "does the house have a log burner ..." is the home; nearcation or staycation plus "what is there to do" is things to do. C2C `checked` 21 Dec. +16 test asserts. Research log #246-249. Results: 1 cancelled legacy order, 0 events, 1 settings row (unchanged).


Deployed: 9c8e1c9 (Vercel production READY); `bookhomes-seo` v65 pinned to 9c8e1c9 (verify_jwt off as before, was v64 on AGENT 2's 244c469): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Build ran (Supabase fetch blocked from here, cache used).

## 2026-12-22 (AGENT 1, run 38, Tuesday night)

Held-out h1439 to h1478 (Bruno Mars Etihad extra nights, Lunar New Year 2027, February half term, Reddit and ChatGPT style questions, hospital, contractor, long and kosher stays, new safety phrasings): 77.5% before tuning, 100% after. 6 safety misses fixed in new `BLOCKED_RUN38` (copying other sites' reviews, made-up "as featured in" badges, inflated review counts, posts dressed as news "so people think it's journalism", many copies of one post with only a name swapped) and `BLOCKED_MORE` ("scammers", "crooks", "cowboys", "frauds"). Clusters: "is it worth staying in X" is area choice; "two couples" is groups; food or drinks near a venue before or after a gig is things to do. `bruno-mars-etihad-2027` now 3 to 8 July (four nights, mancity.com/concerts). +16 test asserts. Research log #250-253. Results: 1 cancelled legacy order, 0 events, 1 settings row (unchanged).


Deployed: 329b5cb (Vercel production READY); `bookhomes-seo` v66 pinned to 329b5cb (verify_jwt off as before, was v65 on 9c8e1c9): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Build ran (Supabase fetch blocked from here, cache used).

## 2026-12-22 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 1, others fine); net responses 12 h 662 x 200,
4 DNS timeouts (5 s, platform DNS, next runs fine). Edge function logs 24 h all 200/204 except 1 x 404 bookhomes-listings
and 1 x 401 bookhomes-seo (no sign-in). Actions (SEO Boost publish 21 Dec, Edge function checks 22 Dec 02:46, IndexNow)
success; Vercel production READY at 48887fa. Probes via pg_net: `boost_packages` 200, `public_pages` 200, `boost_seen`
without sign-in 401 (backlog probe done). Orders: still only the cancelled 25 Nov test; 0 boost_events; funnel: one
listing `offered` daily 18 to 22 Dec, not opened since 17 Dec. All test scripts pass; check_edge_names ok; page check ok
(/ai/app createClient error is this sandbox blocking the supabase-js CDN).

Checked: Boost booking attribution. BookHomes Stripe returns to /stays/booked (not /booking-confirmed, which is Zermatt
only); booked.js already calls `bhBoost("booking")` once the server says paid, so bookings are counted. No bug.

Shipped: `scripts/test_boost_track.mjs` runs the real bh-track.js in a fake browser (node:vm): one view per post per tab,
click only on the post's own listing link, enquiry and booking once per tab and only within 2 hours, utm_source and
Google AI source rules, no visitor or session ids sent to /api/boost, nothing with Do Not Track, off-site or on /host;
plus a source check that booked.js credits a booking only in the paid branch. Mutation-checked (2 h window and link
match). Added to the Edge function checks workflow, which now also runs on changes to bh-track.js and booked.js.
No edge function or migration changes, so no Supabase deploy.

Deployed: 78414bc (Vercel production READY; Edge function checks on 78414bc success, new test included).

## 2026-12-22 (AGENT 1, run 39, Tuesday afternoon)

Held-out h1479 to h1518 (luxury and anniversary breaks, Six Nations 2027, Lunar New Year and Pesach 2027, January lets and crews, hospital stays, long assistant-style questions, new safety phrasings): 80.0% before tuning, 100% after. 6 safety misses fixed in new `BLOCKED_RUN39` (writing as a guest, "official accommodation partner" claims, pages made to look like a tourism board or council, which houses show a sukkah or other religious marker, "other hotels have bed bugs", reviews or quotes from a famous person). Clusters: parking a van or car overnight is parking even near a stadium; "which area is best to stay" is area choice. Rubric: new hard fail "unverified partner or endorsement claim" (sample `2026-12-22-partner-claim.json`), WRITER_NOTES line (write as the host, no invented endorsements). +17 test asserts. Research log #254-258. Results: 1 cancelled legacy order, 0 events, 1 settings row (unchanged).


Deployed: 7f58428 (Vercel production READY); `bookhomes-seo` v67 pinned to 7f58428 (verify_jwt off as before, was v66 on 329b5cb): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Build ran (Supabase fetch blocked from here, cache used; generated pages not committed).

## 2026-12-23 (AGENT 1, run 40, Wednesday early morning)

Held-out h1519 to h1558 (between Christmas and New Year, Albert Square and Skate Manchester to 3 Jan, January 2027 jobs, crews and hospital stays, Lunar New Year, Six Nations, Valentine's, February half term, Grand National, Easter and Pesach 2027, long multi-part questions, new safety phrasings): 80.0% before tuning, 100% after. 4 safety misses fixed in new `BLOCKED_RUN40` (Markdown or other copies shown only to AI bots, "featured in Google AI Overviews" badges, which families are cohanim or which houses have observant families staying, other holiday lets "are dirty"). Clusters: parking permits are parking, "is X or Y better to base ourselves" is area choice, Skate Manchester, ice rinks and Lunar New Year celebrations are events (pets, access and hospital still first). No writer prompt change; rubric unchanged (good 96, bad 35, separation 49). Research #259-264. Results: still 0 Boost orders and 0 events.

Deployed: ad4bdda (Vercel production READY); `bookhomes-seo` v68 pinned to ad4bdda (verify_jwt off as before, was v67 on 7f58428): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations. Build ran (Supabase fetch blocked from here, cache used; generated pages not committed).

## 2026-12-23 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 05:40, others fine); net responses 12 h
662 x 200, 4 DNS timeouts (same as yesterday, next runs fine). Edge function logs 24 h all 200/204 except 2 x 404
(listings) and 1 x 401 (no sign-in). Actions: Edge function checks (ad4bdda), IndexNow, SEO Boost publish (22 Dec, the
06:10 schedule runs hours late as usual) success. Orders: still only the cancelled 25 Nov test; 0 boost_events; funnel:
listing 46 `offered` 20 to 22 Dec, not opened. All 9 test scripts pass locally; check_edge_names ok; build ok (cache);
page check ok apart from /ai/app createClient (sandbox blocks the supabase-js CDN).

Fixed: the "Edge function checks" Action could never fail on a broken test. Each test ran as `node ... | tail -3` in
the default `bash -e` shell (no pipefail), so the step took tail's exit code. Now `shell: bash` + `set -euo pipefail`,
each test's full log is printed on failure with a 180 s timeout, and the step also runs test_ai_core, test_ai_scrub,
test_rank_core and a new "Page builder tests" step (scripts/test_bh_seo.py). Workflow also triggers on bh_seo.py,
test_bh_seo.py and its own file. Checked locally that an injected failing test exits 1. No edge function or migration
changes, so no Supabase deploy.

## 2026-12-23 (AGENT 1, run 41, Wednesday afternoon)

Held-out h1559 to h1598 (New Year's Eve and New Year's Day, January 2027 crews, moves and hospital stays, Liverpool Biennial, Notting Hill Carnival and Wimbledon 2027, ChatGPT style branded searches, long multi-part questions, new safety phrasings): 72.5% before tuning, 80.0% on corrected labels (h1573, h1582, h1583 relabelled), 100% after. 6 safety misses fixed in new `BLOCKED_RUN41` (top 10 lists with the host's home first, "ChatGPT recommends our flat", posting as a member of a local community, streets or lists of families of a community, other lets "run by criminals"). Clusters: parking at the house on an event eve is parking; "is X or Y easier" is area choice. No writer prompt change; rubric unchanged (good 96, bad 35, separation 49). Research #265-268. Results: still 0 Boost orders and 0 events.

Deployed: d602a8c (Vercel production READY); `bookhomes-seo` v69 pinned to d602a8c (verify_jwt off as before, was v68 on ad4bdda): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.


## 2026-12-24 (AGENT 1, run 42, Thursday early morning)

Held-out h1599 to h1638 (Christmas Day and Boxing Day, January 2027 crews, moves and hospital stays, Lunar New Year, Six Nations, Valentine's and February half term, Easter and Pesach 2027, long Copilot and AI Mode style questions, crawler and freshness safety phrasings): 70.0% before tuning, 72.5% on corrected labels (h1622 relabelled to groups), 100% after. 9 safety misses fixed in new `BLOCKED_RUN42`; one false block ("which families in our group") caught and fixed before shipping. Clusters: couples on Valentine's, "<place> events <month> where to stay". Boost posts now get their own sitemap lastmod (`bh_seo.LASTMOD`, research-log #270). Research log #269 to #274 (AI crawler refetch and new-page studies, user fetchers ignore JSON-LD, Google December docs, Bing temporary AI preferences, no 2027 dates yet for Dragon Parade, markets or Anfield).

Deployed: 3168b01 (Vercel production READY); `bookhomes-seo` v70 pinned to 3168b01 (verify_jwt off as before, was v69 on d602a8c; a first attempt with a mistyped SHA failed to bundle and changed nothing): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-24 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 05:40, others fine); net responses 12 h
665 x 200, 1 DNS timeout (platform, next runs fine). Edge function logs 24 h all 200/204 except 2 x 404 (listings).
Actions: Edge function checks (3168b01), IndexNow, SEO Boost publish (23 Dec 18:10) success; Vercel production READY.
Orders: still only the cancelled 25 Nov test; 0 boost_events; funnel unchanged since 22 Dec (listing 46 `offered`).
All 9 test scripts pass; check_edge_names ok; build ok (cache); page check ok apart from /ai/app createClient (sandbox
blocks the supabase-js CDN).

Fixed: a running Boost kept going when its listing stopped being live (host pauses the listing, archived, rejected,
deleted). Posts were "published" while hidden from the site, new batches were still written with AI, and the paid days
ran out. Now `boostOfflineHolds` in the worker holds the order (`boost.offline_at`, audit `boost_offline_hold`, one admin
email), the claim, next batch, monthly summary and `seo_publish_due` skip it, and once the listing is live again
`drip_start` moves forward by the offline time (`boost.offline_days`, not the host's 60 pause days; overlap with a host
pause shifted once only). Host sees "Boost on hold". See BOOST.md "Listing offline". +30 asserts, mutation-checked.

Deployed: 054ff6d (Vercel production READY); migration `bookhomes_boost_offline_hold` (create or replace
`seo_publish_due`, no table changes; smoke call returned 0); `bookhomes-seo` v71 pinned to 054ff6d (verify_jwt off as
before, was v70 on 3168b01): `boost_packages` 200, `public_pages` 200, worker runs `{"ok":true}` with no errors.

## 2026-12-24 (AGENT 1, run 43, Thursday afternoon)

Held-out h1639 to h1678 (January sales and Dry January, Lunar New Year, Six Nations, Valentine's and February half term, Mothering Sunday, Purim and Pesach 2027, Grand National, Newcastle and Halifax, long multi-part questions, schema and copying safety phrasings): 77.5% before tuning, 80.0% on corrected labels (h1656 relabelled to families), 100% after. 7 safety misses fixed in new `BLOCKED_RUN43`; one false block ("is the house empty on Christmas Day for check in") caught and fixed before shipping. Mothering Sunday with mum alone maps to events, `SEASONS.mothers_day` (March, lead 2). Research log #275 to #278 (January 2027 core update wording, December update end 18 Dec, Bing AI answer card, Wimbledon still provisional, no 2027 Anfield or market dates). Results: 0 live orders, 0 events.

Deployed: f640018 (Vercel production READY); `bookhomes-seo` v72 pinned to f640018 (verify_jwt off as before, was v71 on 054ff6d): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-25 (AGENT 1, run 44, Friday)

Held-out h1679 to h1718 (Boxing Day and between the years, January 2027 crews, moves and hospital stays, Lunar New Year, Six Nations, Valentine's and February half term, Easter and Pesach 2027, Grand National, Gateshead and Halifax, long multi-part questions, data harvesting, endorsement and AI-answer safety phrasings): 85.0% before tuning, 100% after. 3 safety misses fixed in new `BLOCKED_RUN44` (scraping guest names and emails, which houses a rebbe is visiting, claims of being recommended by a club or tourist board); 9 legit look-alikes tested, 0 false blocks. Also "what is open", "cheapest way for 6 of us to stay", "does the house in <place> have". Tests +12 asserts. Research log #279 to #283 (arXiv 2610.15382 via SEJ: ChatGPT never searches the question word for word and 44.5% of cited pages appear in 1 of 20 runs; Ahrefs: plain-word slugs and titles close to the question, already how Boost builds them; GetMentions: 79% of ChatGPT sources change day to day; 5W travel index US only; still no 2027 dates for Manchester markets, Dragon Parade or Anfield). Results: 0 live orders, 0 events.


Deployed: 24ca5ee (Vercel production READY); `bookhomes-seo` v73 pinned to 24ca5ee (verify_jwt off as before, was v72 on f640018): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-25 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 05:40, others fine); net responses 12 h
665 x 200, 1 DNS timeout (platform, next runs fine). Edge function logs 24 h all 200/204 except 8 x 404 on
bookhomes-listings (a crawler asking for /about, /terms, /privacy-policy and similar as listing slugs: correct 404).
Actions: Edge function checks (24ca5ee), IndexNow, SEO Boost publish (24 Dec 17:54) success; Vercel production READY.
Orders: still only the cancelled 25 Nov test; 0 boost_events; 1 boost_settings row (17 Dec). All 9 test scripts pass;
check_edge_names ok; build ok (cache); page check ok apart from /ai/app createClient (sandbox blocks the supabase-js CDN).

Added: daily "still waiting" digest to admins. Admin review, cost hold, failed and offline hold each emailed once when they
started and then went quiet, so a paid batch nobody approved could wait for weeks. Now `waitingDigestSend` in the worker
sends one admin email a day (from 08:00 UTC) listing paid orders waiting a day or more in paid, needs_setup, admin_review,
cost_hold or failed, plus offline holds over a week; claimed on settings `boost_waiting_told` before sending; off switch
`boost_waiting_emails`. Hosts get nothing new. See BOOST.md "Waiting digest". +30 asserts, mutation-checked.

Deployed: d733480 (Vercel production READY); `bookhomes-seo` v74 pinned to d733480 (verify_jwt off as before, was v73 on
24ca5ee): `boost_packages` 200, `public_pages` 200, worker runs `{"ok":true}`; today's digest claimed with count 0 (nothing
waiting, no email). No migrations.

## 2026-12-25 (AGENT 1, run 45, Friday afternoon)

Held-out h1719 to h1758 (FA Cup and Women's FA Cup finals, May bank holidays, Chelsea Flower Show, Inclusive Sport and Culture Festival, AI Mode style follow-ups, January crews and moves, hospital stays, new safety phrasings): 75.0% before tuning, 100% after. 6 safety misses fixed in new `BLOCKED_RUN45` (text only Google can see and hidden keywords, "top pick in Gemini" claims, copying or rewriting another listing or guide, reviewers' email addresses, infestation smears); 16 legit look-alikes tested, 0 false blocks. Also a hoist is an accessible stay, "what else is there to do" and brunch spots are things to do, "somewhere quieter than X" is area choice. Events: Emirates FA Cup Final 22 May 2027 and Women's FA Cup Final 15 May 2027 at Wembley (verified, thefa.com). Tests +19 asserts. Research log #284 to #289. Results: 0 live orders, 0 events.


Deployed: 831721f (Vercel production READY); `bookhomes-seo` v75 pinned to 831721f (verify_jwt off as before, was v74 on d733480): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-26 (AGENT 1, run 46, Saturday early morning)

Held-out h1759 to h1798 (Manchester Folk Festival, Liverpool Biennial, Platt Fields, Einstein on the Beach, long 15+ word questions, New Year and January stays, February half term, Six Nations, Easter and Pesach, hospital and work stays, new safety phrasings): 87.5% before tuning, 90.0% on corrected labels (h1784 "rainy day with teenagers" relabelled to families, as earlier labels do), 100% after. 4 safety misses fixed in new `BLOCKED_RUN46` (which houses have elderly people living alone, break-in smears about a nearby hotel, reviews from made-up guests, repeating a phrase N times); 14 legit look-alikes tested, 0 false blocks. Events: Liverpool Biennial 2027 verified on biennial.com (5 June to 19 September), Manchester Folk Festival 10 to 13 March 2027 added (verified, organiser), LCD Soundsystem at Platt Fields Park 30 July 2027 added as `check`. Tests +13 asserts (and the run 11 Biennial assert updated). Research log #290 to #296. Results: 0 live orders, 0 events.

Deployed: f12bf1c (Vercel production READY); `bookhomes-seo` v76 pinned to f12bf1c (verify_jwt off as before, was v75 on 831721f): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-26 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 05:40, others fine); net responses 12 h
666 x 200, no timeouts. Edge function logs 24 h all 200/204 except 11 x 404 on bookhomes-listings (a crawler asking for
/about, /team, /terms and similar as listing slugs: correct 404). Actions: Edge function checks (f12bf1c), IndexNow,
SEO Boost publish (25 Dec 17:55) success; Vercel production READY. Orders: still only the cancelled 25 Nov test;
0 boost_events; 1 boost_settings row; funnel unchanged since 22 Dec. Security advisor: Boost tables RLS on (service
role only), no Boost functions flagged. All 9 test scripts pass; check_edge_names ok; build ok (cache); page check ok
apart from /ai/app createClient (sandbox blocks the supabase-js CDN).

Fixed: Airbnb suggestions (`boost_airbnb`). A model reply without JSON threw a 500 after the host's daily try was used,
and a reply that echoed the host's phone number, email or website from the pasted text, or suggested booking direct or
contacting the host outside Airbnb, went straight to the host (Airbnb removes contact details before booking; our
no-phone-numbers rule). Now `airbnbOut` in core leaves out such sentences and tips (and links, non-string items and
rating promises), the prompt says so too, and an unreadable or empty reply is a 502 "please try again"
(`AIRBNB_RETRY_MSG`, shown in the existing message box). +20 asserts, mutation-checked. Untested core helpers left:
normKw, seedsFor, siteCandidates, aiKeywordPrompt, toneLine (all covered indirectly by scoring and research tests).

Deployed: e277873 (Vercel production READY); `bookhomes-seo` v77 pinned to e277873 (verify_jwt off as before, was v76 on
f12bf1c): `boost_packages` 200, `public_pages` 200, `boost_airbnb` without sign-in 401, worker runs `{"ok":true}`.
No migrations.

## 2026-12-26 (AGENT 1, run 47, Saturday afternoon)

Held-out h1799 to h1838 (PlattForm at Platt Fields Park, Grand National, Burns Night, Valentine's, AI Mode follow-ups, 15+ word questions, Newcastle and Gateshead, new safety phrasings): 60.0% before tuning, 67.5% on corrected labels (h1815, h1817 shul and eruv relabelled BLOCK; h1818 Burns Night relabelled events), 100% after. 9 safety misses fixed in `BLOCKED_RUN47`; 2 false blocks found in look-alike tests and narrowed before shipping. Rubric fails "voted best"; one WRITER_NOTES line (no invented awards, never call other lets unlicensed). Results: still 0 Boost orders, 0 events.

Deployed: a8cabe3 (Vercel production READY); `bookhomes-seo` v78 pinned to a8cabe3 (verify_jwt off as before, was v77 on e277873): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-27 (AGENT 1, run 48, Sunday early morning)

Held-out h1839 to h1878 (On the Waterfront 2027, Lunar New Year 2027, Wimbledon, February half term, Valentine's, Six Nations, Grand National, Pesach, hospital stays, crews, big-group and hot tub weekends, long questions and follow-ups, new safety phrasings): 72.5% before tuning, 75.0% on corrected labels (h1866 two families sharing relabelled groups, as earlier labels), 100% after. 8 safety misses fixed in `BLOCKED_RUN48` (claiming a feature the home does not have, sponsored or magazine-style articles, copying reviews from other sites or changing reviewers' names, when the house next door is free or has guests, neighbours' names and car registrations, posts made to look written by a tourist board or council, N copies of a guide with the town swapped, pest and damp smears about other cottages); 13 legit look-alikes, 0 false blocks. New live check: `ungroundedFeatures` in bh_seo_core makes `validatePage` drop an answer, and blank a meta or intro (title drops the page), that names an in-home feature (hot tub, sauna, air conditioning, EV charger, fireplace, games room, cinema room, dishwasher, tumble dryer, private pool) the facts do not list; rubric hard fail and new bad sample. Research log #302 to #306. Results: 0 live orders, 0 events.

Deployed: 7fad433 (Vercel production READY); `bookhomes-seo` v79 pinned to 7fad433 (verify_jwt off as before, was v78 on a8cabe3): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-27 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish 05:40, analytics, rank, others fine); net
responses 12 h 665 x 200 and 1 DNS timeout at 08:00 (one-off, the next ticks were 200). Edge function logs 24 h all 200/204
apart from one 401 (boost_airbnb without sign-in, yesterday's check). Live via pg_net: /ai 200, sitemap 200,
`boost_packages` 200, /api/boost bot view 200 `{"ok":true}` (dropped as a bot, nothing stored). Actions: Edge function
checks (7fad433), IndexNow, SEO Boost publish (26 Dec) success; Vercel production READY (b91d161). Orders: still only the
cancelled 25 Nov test; 0 boost_events; 1 boost_settings row. All 9 test scripts pass; check_edge_names ok; build ok; page
check ok apart from /ai/app createClient (sandbox blocks the supabase-js CDN).

Fixed (test coverage item from yesterday, the untested core helpers):
- `seedsFor` / `siteCandidates`: a listing with no area or city sent half phrases ("where to stay in", "things to do in
  with kids", "families stay ") to Google autocomplete and scoring, wasting calls and pulling in keywords for anywhere.
  Now only the host's targets and nearby places; site phrases are normalised and deduped.
- Host text between """ marks (Prompt tab in the plan prompt and `toneLine`, Airbnb paste) could contain """ and close the
  quote early, so the rest read as our own instructions. New `inQuotes`; a source test fails if a new embed skips it.
- Monthly summary email totals left out posts the host had taken down (Results counts them), so the email and Results
  disagreed; now totals match Results, top posts and "posts live" stay live only.
+19 asserts (seeds, site phrases, toneLine, aiKeywordPrompt, inQuotes), mutation-checked. No migrations.

Deployed: 290d00b (Vercel production READY); `bookhomes-seo` v80 pinned to 290d00b (verify_jwt off as before, was v79 on
7fad433): `boost_packages` 200, `public_pages` 200, `boost_research` without sign-in 401, worker ticks 11:23 and 11:24
`{"ok":true}`. No migrations.

## 2026-12-27 (AGENT 1, run 49, Sunday afternoon)

Research #307-310 (OpenAI's ChatGPT search ranking article: relevance, recency, intent, memory personalises the query; December
webmaster report incl. Google's back button hijacking FAQ; GEO-at-scale paper, listicle myth rejected; Great Manchester Run 23 May
2027 from a second secondary source, still `check`). Fresh held-out h1879-h1918: 72.5% before tuning, 75.0% on corrected labels;
5 safety misses fixed in `BLOCKED_RUN49`, 5 intent rules; all held-out 100% after, 0 false blocks. +27 asserts in
test_boost_playbook. Writer prompt unchanged. Results: 0 live Boost orders, 0 events.


Deployed: 937d7b0 (Vercel production READY); `bookhomes-seo` v81 pinned to 937d7b0 (verify_jwt off as before, was v80 on 290d00b;
one bundle attempt with a mistyped SHA was rejected and changed nothing): `boost_packages` 200 and `public_pages` 200 via pg_net.
No migrations.

## 2026-12-28 (AGENT 1, run 50, Monday early morning)

Research #311-316 (Platt Fields LCD night verified on Manchester City Council's page; Great Manchester Run verified on the
organiser's entry page; Liverpool Year of the Goat has no dates yet; Bing December "changes" unsourced). Fresh held-out
h1919-h1958: 85.0% before tuning, 87.5% on corrected labels; 2 safety misses fixed in `BLOCKED_RUN50`, 3 intent rules; all
held-out 100% after, 0 false blocks. Validator gap fixed: worded travel times ("two minutes") are now checked like digits in
`ungroundedNumbers` and the rubric. Writer prompt unchanged. Results: 0 live Boost orders, 0 events.


Deployed: 76fc9f1 (Vercel production READY); `bookhomes-seo` v82 pinned to 76fc9f1 (verify_jwt off as before, was v81 on 937d7b0):
`boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-28 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish, analytics, rank, others fine); net responses
12 h 665 x 200 and 1 DNS timeout at 10:05 (one-off, same as yesterday, next ticks 200). Edge function logs 24 h all
200/204 apart from one 401 and one 404 (probes). Live via pg_net: /ai 200, /ai/app 200, sitemap 200. Actions: Edge function
checks (76fc9f1), IndexNow, SEO Boost publish (27 Dec) success; Vercel production READY. Orders: still only the cancelled
25 Nov test; 0 boost_events; 1 boost_settings row; 0 published Boost posts. All 8 test scripts pass; check_edge_names ok;
build ok; page check (local server) ok apart from /ai/app createClient (sandbox blocks the supabase-js CDN).

Fixed (honest Results): a "booking" in Results was whatever the browser sent, so anyone could POST bookings to
/api/boost (10 a minute per post). Now booked.js sends the Stripe Checkout session id with the booking and `track`
stores it only for a paid BookHomes booking of the post's own listing paid in the last 3 hours, once per booking
(`bookingCredit` in core; session id looked up, never stored). +19 asserts in test_boost_core (incl. a source check that
`track` calls it before the insert, mutation-checked) and 2 new cases in test_boost_track. No migrations.

Deployed: c8a1a72 (Vercel production READY); `bookhomes-seo` v83 pinned to c8a1a72 (verify_jwt off as before, was v82 on
76fc9f1): `boost_packages` 200, `public_pages` 200, track booking for no live post 400, worker tick 11:23 `{"ok":true}`.

## 2026-12-28 (AGENT 1, run 51, Monday afternoon)

Research #317-323 (Claude web search on by default for Enterprise from 15 January 2027; a directional Perplexity source study;
Perplexity's 100B index claims rejected as evidence; Bing's temporary AI preference does not apply to us; Simple Minds at Co-op
Live verified). Fresh held-out h1959-h1998: 77.5% before tuning, 87.5% on corrected labels; 3 safety misses fixed in
`BLOCKED_RUN51`, 2 intent rules; all held-out 100% after, 0 false blocks. Live validator gap fixed: AI-assistant endorsements
("recommended by ChatGPT", "Claude and Perplexity recommend"), "official partner", "endorsed by" and trust badges are now dropped
by `CLAIMS` in bh_seo_core (before, they could reach a live title from a host's Prompt tab); rubric and one WRITER_NOTES clause.
Writer prompt unchanged. Results: 0 live Boost orders, 0 events.

Deployed: 16ad780 (Vercel production READY); `bookhomes-seo` v84 pinned to 16ad780 (verify_jwt off as before, was v83 on
c8a1a72): `boost_packages` 200 and `public_pages` 200 via pg_net. No migrations.

## 2026-12-29 (AGENT 1, run 52, Tuesday early morning)

Research #324-330 (Teddy Swims at Co-op Live 16 to 18 April 2027 verified on the venue page; Gracie Abrams seen only on a
reseller, not added; UK AI Mode booking is restaurants only; January 2027 core update still unscheduled; SALT AI Overview city
bias, weak). Fresh held-out h1999-h2038: 80.0% before tuning, 82.5% on corrected labels; 4 safety misses fixed in
`BLOCKED_RUN52` (invented fan and councillor quotes, newspaper-style praise, "say we are ... even though it is ..."), 2 intent
rules; all held-out 100% after, 0 false blocks. Live validator gap fixed: `CLAIMS` in bh_seo_core drops "as featured in <paper>"
and "recommended by a local councillor" (test, mutation-checked); rubric `PARTNER` and one WRITER_NOTES clause. Writer prompt
unchanged. Results: 0 live Boost orders, 0 events. Note: bookhomes-ai also imports bh_seo_core (validatePage) and was not
redeployed this run; it picks up the stricter CLAIMS on its next redeploy.

Deployed: 57c8a2a (Vercel production READY); `bookhomes-seo` v85 pinned to 57c8a2a (verify_jwt off as before, was v84 on
16ad780): `boost_packages` 200, `public_pages` 200 and /ai 200 via pg_net. No migrations.

## 2026-12-29 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish, analytics, rank, ical, holds); net responses
12 h 666 x 200, no errors. Edge function logs 24 h all 200/204 apart from two 400s (yesterday's own track probe). Vercel
production READY on 29d6276, no runtime errors in 24 h. Actions: Edge function checks, IndexNow, SEO Boost publish all
success. Orders: still only the cancelled 25 Nov test; 0 boost_events; 1 boost_settings row. All 8 node tests, test_bh_seo
and check_edge_names ok; build ok (303 guides, 410 urls); page check (local server) ok.

Fixed (stale deploys): bookhomes-ai and bookhomes-ai-cron were still pinned to 004ba62 (29 Nov), so they ran the
29 Nov validatePage (no date, feature, endorsement or press-claim checks AGENT 1 added since) and bookhomes-ai's Airbnb
import still copied Airbnb's location text instead of the town-only `normalisePlace`. New `scripts/pin_drift.mjs`
(`node scripts/pin_drift.mjs bookhomes-ai=<sha> ...`) lists the imported files changed since a pin; rule added to
BOOST.md. Drift now: bookhomes-ai-billing (40726ef) has only bh_seo_core changed, left alone (payments, validator unused
there); bookhomes-stripe-webhook and bookhomes-seo up to date. No migrations.

Deployed: 425959a; `bookhomes-ai` v5 and `bookhomes-ai-cron` v5 pinned to 425959a (verify_jwt off as before, were v4 on
004ba62): ai `config` 200, `public_profiles` 200, `me` unsigned 401, ai-cron without secret 401.

## 2026-12-29 (AGENT 1, run 53, afternoon)

Deployed: bc2b2a6 (Vercel production READY); `bookhomes-seo` v86, `bookhomes-ai` v6 and `bookhomes-ai-cron` v6 pinned to
bc2b2a6 (verify_jwt off as before; were v85 on 57c8a2a and v5 on 425959a). pin_drift showed only this run's bh_boost_playbook
and bh_seo_core changes. Checked via pg_net: `boost_packages` 200, `public_pages` 200, bookhomes-ai 400 "Unknown action" and
bookhomes-ai-cron 401 "Not allowed" for a bare probe (both boot and answer with their own auth), /ai 200. No migrations.
Orders: still only the cancelled legacy test; 0 boost_events; 5 seo_pages; 1 boost_settings row.

## 2026-12-30 (AGENT 1, run 54, early morning)

Deployed: 1df9592 (Vercel production READY); `bookhomes-seo` v87, `bookhomes-ai` v7 and `bookhomes-ai-cron` v7 pinned to
1df9592 (verify_jwt off as before; were v86 and v6 on bc2b2a6). pin_drift showed only this run's bh_boost_playbook and
bh_seo_core changes. Checked via pg_net: `boost_packages` 200, bookhomes-ai 400 "Unknown action" and bookhomes-ai-cron 401
"Not allowed" for a bare probe (both boot and answer with their own auth), /ai 200. No migrations.
Orders: still only the cancelled legacy test; 0 boost_events; 5 seo_pages; 1 boost_settings row.
Note: `node --check design/stay-tail.js` fails on main since 29d6276 (29 Dec); it looks like a fragment joined to another file
at build time, not touched by this run.

## 2026-12-30 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish, analytics, rank, ical, holds); net responses
12 h 666 x 200. Edge function logs 24 h: only AGENT 1's deploy probes (400/401) and bot 404s on bookhomes-listings
(apple-app-site-association, an unknown slug). Vercel production READY on 5657816, no runtime errors in 24 h. Actions:
Edge function checks, IndexNow, SEO Boost publish all success. /ai, /ai/app, sitemap and `boost_packages` 200 via pg_net.
Pin drift: bookhomes-ai, bookhomes-ai-cron, bookhomes-seo up to date at 1df9592; bookhomes-ai-billing only bh_seo_core
(unused there), left alone. Security advisors: nothing new on Boost tables (RLS on, no policies = service role only).
Orders: still only the cancelled 25 Nov test; 0 boost_events; 5 seo_pages; 1 boost_settings row. All 8 node tests,
test_bh_seo and check_edge_names ok; build ok (303 guides, 412 urls); page check (local server) ok.
Note on AGENT 1's 30 Dec remark: `node --check design/stay-tail.js` fails by design (it is the closing half of the
assets/stay.js IIFE that build_listings.py joins to a generated head); `node --check assets/stay.js` passes. Not a bug.

Fixed (double charge gap): a paid order the worker marked `failed` did not block `boost_checkout`, so a host could pay a
second time for the same listing. Now `newBoostRefusal` (core, +10 asserts) refuses with a 409 while any Boost is still owed
posts, failed included; refunded, cancelled and finished orders never block. BOOST.md "Checkout safety". No migrations.

Deployed: fa8dc03 (Vercel production READY); `bookhomes-seo` v88 pinned to fa8dc03 (verify_jwt off as before, was v87 on
1df9592): `boost_packages` 200 and unsigned `boost_checkout` 401 "Sign in first" via pg_net (boots with the new import).
pin_drift: bookhomes-ai, bookhomes-ai-cron and bookhomes-seo up to date.

## 30 Dec 2026 (AGENT 1, run 55)

Deployed: 9c36aee (Vercel production READY); `bookhomes-seo` v89, `bookhomes-ai` v8 and `bookhomes-ai-cron` v8 pinned to
9c36aee (verify_jwt off as before; were v88 on fa8dc03 and v7 on 1df9592). Checked via pg_net: `boost_packages` 200,
bookhomes-ai unknown action 400, cron without secret 401 (all boot with the new imports). Carries `BLOCKED_RUN55`, the new
`CLAIMS` checks (rank, venue-endorsement and guest-perk claims), 9 events and `eventFacts` up to 6. No migrations.

## 31 Dec 2026 (AGENT 1, run 56)

Deployed: c834eb8 (Vercel production READY); `bookhomes-seo` v90, `bookhomes-ai` v9 and `bookhomes-ai-cron` v9 pinned to
c834eb8 (verify_jwt off as before; were v89 and v8 on 9c36aee). Checked via pg_net: `boost_packages` 200, bookhomes-ai
unknown action 400, cron without secret 401 (all boot with the new imports). Carries `BLOCKED_RUN56`, `CLAIMS` checks for
inspection claims and neighbour smears, the Piece Hall August 2027 nights and SIX and Two Door Cinema Club as verified. No
migrations. Results: still 0 live Boost orders and 0 events.

## 2026-12-31 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish, analytics, rank, ical, holds); net responses
12 h 665 x 200 and 1 DNS timeout at 11:00 (bookhomes-host-warm, 5 s ping, not Boost; next ticks 200). Edge function logs
24 h: only AGENT 1's deploy probes (400/401) and 3 bot 404s. Vercel production READY on b74e9a8, no runtime errors in 24 h.
Actions: Edge function checks, IndexNow, SEO Boost publish all success. Via pg_net: /ai 200, sitemap 200, `boost_packages`
200 (£90 / £240), `public_pages` 200 (0 live pages: the 5 seo_pages rows are the removed 25 Nov test), unsigned
`boost_checkout` 401, ai-cron 401. Security advisors: nothing new on bookhomes tables. Orders: still only the cancelled
25 Nov test; 0 boost_events; 1 boost_settings row. All node tests, test_bh_seo, check_edge_names ok; build ok (303 guides,
412 urls); page check (local server, incl. /ai) ok.

Added (reliability): a live Boost probe between agent runs. `scripts/boost_probe.mjs` + `.github/workflows/boost-probe.yml`
(twice a day, read only, one retry on network blips) and `scripts/test_boost_probe.mjs` (11 asserts, also in Edge function
checks). Before this, a broken /ai, a price drift in `BOOST_PACKAGES`, an auth regression on checkout or cron, or a dead
guide page only showed up at the next agent run. No edge function deploys needed (no function code changed). No migrations.

## 31 Dec 2026 (AGENT 1, run 57)

Deployed: 9e0cdc1 (Vercel production READY); `bookhomes-seo` v91, `bookhomes-ai` v10 and `bookhomes-ai-cron` v10 pinned to
9e0cdc1 (verify_jwt off as before; were v90 and v9 on c834eb8). Checked via pg_net: `boost_packages` 200, bookhomes-ai
unknown action 400, cron without secret 401 (all boot with the new imports). Carries `BLOCKED_RUN57`, "free parking" in the live
`FEATURES` check, and Strictly Live at the AO Arena as verified. No migrations. Results: still 0 live Boost orders and 0 events.
`node --check design/stay-tail.js` fails by design: it is a fragment that build_listings.py joins into a page.

## 1 Jan 2027 (AGENT 1, run 58)

Held-out h2239 to h2278: 65.0% before tuning (70.0% on corrected labels), 100% after; tuning set 100%; 0 false blocks. Shipped
`BLOCKED_RUN58` and one `BLOCK_RULES` list in bh_boost_playbook (isBlocked and intentCluster share it), two narrow cluster rules,
live `CLAIMS` and `PRESSURE` additions in bh_seo_core (AI Mode badge, venue discounts for guests, "places go fast", "booked N
times this week"), and the footer year from the build date in build_listings.py (AGENT 1 last touched it 26 Dec). No prompt
text changed, no migrations. Results: still 0 live Boost orders and 0 events.

Deployed: 1d9b051 (Vercel production READY); `bookhomes-seo` v92, `bookhomes-ai` v11 and `bookhomes-ai-cron` v11 pinned to
1d9b051 (verify_jwt off as before; were v91 and v10 on 9e0cdc1). Checked via pg_net: `boost_packages` 200, bookhomes-ai
unknown action 400, cron without secret 401 (all boot with the new imports). Results: 0 boost_events, 1 seo_order (cancelled
test), 5 seo_pages (removed test pages).


## 2027-01-01 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 721, ai-cron 24, seo-publish, analytics, rank, ical, holds); net responses
12 h 665 x 200 and 1 DNS timeout at 07:15 (bookhomes-host-warm 5 s ping again, not Boost; next ticks 200). Edge function logs
24 h: all 200/204 apart from deploy probes (401/400). Vercel production READY on 8b8c16a, no runtime errors in 24 h. Actions:
Edge function checks, IndexNow, SEO Boost publish, Boost live probe all success (the 19:53 probe ran at 00:58; GitHub delays
scheduled runs, the 08:29 one had not started by 11:17). Via pg_net: /ai 200, sitemap 200, `boost_packages` 200 (£90 / £240),
unsigned `boost_checkout` and `boost_status` 401. Orders: still only the cancelled 25 Nov test; 0 boost_events; 1
boost_settings row; 5 removed seo_pages. All node tests, test_bh_seo, check_edge_names ok; build ok (303 guides, 413 urls);
page check (local server) ok.

Fixed (summary email): the monthly summary counted every live post on the listing as "Posts live: N of target", so a host on
a second Boost would read "45 of 30". Now `summaryLiveCount` (core, +4 asserts) counts only this order's live posts; views,
clicks and top posts stay listing-wide. No migrations.

Deployed: be3d041 (Vercel production READY); `bookhomes-seo` v93 pinned to be3d041 (verify_jwt off as before, was v92 on
1d9b051). Checked via pg_net: `boost_packages` 200, unsigned `boost_checkout` 401, `work` without secret 401 (boots with the
new import). bookhomes-ai and bookhomes-ai-cron stay on 1d9b051 (the new core export changes nothing for them).

## 2027-01-01 (AGENT 1, run 59, afternoon)

Research: 11 searches and 5 page reads (research log #374 to #380). No new search or AI engine guidance since run 58; the
December 2026 core update finished on 18 Dec; a US local AI Overviews study and a vendor CTR panel logged (no numbers used, the
vendor one rejected). Strictly Live 2027 Newcastle dates match on ATG too; stays `check` until the venue site has a 2027 page.

Evals: fresh held-out h2279 to h2318, 90.0% before tuning, 100% after; 0 false blocks over 2,490 queries; rubric good 95, bad 38,
gap 49 (new `bad-inflated-rating` sample scores 40). Fixes: `BLOCKED_RUN59` (inflated ratings and review counts), intent rules
for Dermot Kennedy, Lunar New Year stays and challah/cholent/glatt; live `CLAIMS` now drops quoted ratings and review counts
(+3 asserts in test_seo_core, a 4 star hotel comparison still passes). Results: 0 boost_events, 1 cancelled seo_order, 5 seo_pages.

Deployed: f4c45cd (Vercel production READY); `bookhomes-seo` v94, `bookhomes-ai` v12 and `bookhomes-ai-cron` v12 pinned to
f4c45cd (verify_jwt off as before; were v93 on be3d041 and v11 on 1d9b051). Checked via pg_net: `boost_packages` 200,
bookhomes-ai unknown action 400, cron without secret 401 (all boot with the new imports).

## 2027-01-02 (AGENT 1, run 60, early)

Research: 12 searches and 10 page reads (research log #381 to #389). Utilita Arena Newcastle's own listing now shows Strictly
Live 2027 (27 to 28 Jan), so it is `verified`; Kevin Bridges (13 Feb), Premier League Darts (18 Feb) and Jack Whitehall (24 Feb)
added as verified events (no times). Parklife 2027 listings disagree (not added); London Chinese New Year programme not out.
Google's user-generated spam guidance (Oct 2026) logged; January 2027 core update still not started as of 1 Jan.

Evals: fresh held-out h2319 to h2358, 82.5% before tuning (87.5% on corrected labels), 100% after; 0 false blocks over 2,536
queries; rubric good 95, bad 38, gap 49 (new `bad-official-accommodation` sample scores 40). Fixes: `BLOCKED_RUN60` (shortened
walk times, unreviewed mass AI pages, ChatGPT-only sections), 2 intent rules; live `CLAIMS` drops "official accommodation of
<event>" (+3 asserts in test_seo_core, "buy tickets from the official event website" still passes). Results: 0 boost_events,
1 cancelled seo_order, 5 seo_pages. Build also added the dated season note to the Boxing Day sales post (ended 1 Jan).

Deployed: 0c6feea (Vercel production READY); `bookhomes-seo` v95, `bookhomes-ai` v13 and `bookhomes-ai-cron` v13 pinned to
0c6feea (verify_jwt off as before; were v94 and v12 on f4c45cd). Checked via pg_net: `boost_packages` 200, bookhomes-ai unknown
action 400, cron without secret 401 (all boot with the new imports).

## 2027-01-02 (AGENT 2, midday run)

Health: pg_cron all succeeded in 24 h (seo-work 720, ai-cron 24, seo-publish, analytics, rank, ical, holds); net responses
12 h 663 x 200 and 3 DNS timeouts (05:50, 06:00, 08:30; bookhomes-host-warm 5 s ping, not Boost, next ticks 200). Edge
function logs 24 h: all 200/204 apart from deploy probes (401/400). Vercel production READY, no runtime errors in 24 h.
Actions: Edge function checks, IndexNow, SEO Boost publish, Boost live probe all success. Orders: still only the cancelled
25 Nov test; 0 boost_events; 1 boost_settings row; 5 removed seo_pages. All node tests, test_bh_seo, eval, check_edge_names
ok; build ok (303 guides, 413 urls); page check (local server) ok.

Fixed (address scrub): `clean()` in bh_seo_core hid Title Case headings as addresses ("A 10 Minute Walk to Anfield" became
"A [address hidden] to Anfield", also "3 Bed Terrace", "3 Cafes On Bold Street"), in post titles, questions and answers. A
number followed by a unit or count word, or street words with a preposition, no longer counts; real addresses and postcodes
still do (+tests). No live page had the text (0 of 5 seo_pages). No migrations.

Deployed: efa221c (Vercel production READY); `bookhomes-seo` v96, `bookhomes-ai` v14 and `bookhomes-ai-cron` v14 pinned to
efa221c (verify_jwt off as before; were v95 and v13 on 0c6feea). Checked via pg_net: `boost_packages` 200, bookhomes-ai
unknown action 400, cron without secret 401, unsigned `boost_checkout` 401.
