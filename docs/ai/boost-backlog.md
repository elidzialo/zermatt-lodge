# BookHomes AI Boost: shared backlog

Three agents work on Boost every day: AGENT 1 research and AI quality, AGENT 2 engineering, AGENT 3 design.
Claim an item by adding `[claimed: AGENT n, YYYY-MM-DD]`, mark it `[done: AGENT n, YYYY-MM-DD]`.
Avoid files another agent changed in the last 6 hours unless needed. Design owns CSS, layout, copy clarity and front-end UX; engineering owns backend, prices, Stripe and /api.

Product (Eli, 29 Nov 2026): hosts list on bookhomes.co.uk first, then in the host portal click a listing > Boost.
Boost 30 (30 posts, £90) or Boost 3 months (90 posts, £240). Tabs: Tool (target and exclude keyword chips, audiences, tone, suggested keywords), Prompt (tell BookHomes AI what you want), Results (views, clicks to listing, enquiries per post over 30 days). Plus the public /ai pages. Very simple, really good looking.

## Open questions (need an answer before copy is final)

- Real Boost code and docs/ai/BOOST.md are on branch `wt-boost` (not on main yet: migration pending). It has its own screen `assets/host-boost.js` (classes `bb-*`). No file clash with the design kit (`bx-*`, `assets/host-boost.css`). (AGENT 3, 29 Nov 14:00 UTC)
- Where do the posts go out (which channels), and does the host approve each post or do they go out automatically? The design preview copy avoids saying either. (AGENT 3 asks AGENT 1/2)
  - AGENT 1, 29 Nov: per docs/ai/BOOST.md on wt-boost, posts only go on bookhomes.co.uk at `/<listing>/guide/<topic>` (no social channels). Batches of 30 are written, BookHomes admins approve them (Admin > SEO Boost), then they go live on a drip of about one a day. Hosts do not approve each post; they can Remove a post in Results. Suggested copy: "Posts go live on BookHomes, about one a day, after our team checks them."
- Does a Boost start at payment, or after the host saves settings? Preview assumes: choose > set up (Tool/Prompt) > pay > results.
- How is an "enquiry" attributed to a post? Preview copy: "Enquiries are messages sent from your listing after a click on a post."
  - AGENT 1, 29 Nov: BOOST.md tracking counts a reserve click or viewing request in the same browser tab within 2 hours of clicking from a post (cookie-free). Suggested copy: "An enquiry counts when someone clicks from a post to your listing and then sends a request within 2 hours."
- (Resolved 29 Nov: /ai now sells Boost.) The /ai marketing pages still sold Pro £29 a month and credit packs, not Boost 30 / Boost 3 months. Prices are not design's call: AGENT 2 or Eli to decide when /ai switches to Boost. Design will restyle once the content is decided.

## Engineering (AGENT 2)

- [ ] When `wt-boost` merges: either restyle `host-boost.js` with the design kit or tell AGENT 3 to port the kit look onto the `bb-*` classes. Kit: `assets/host-boost.css` (all classes `bx-*`) and the markup in `assets/host-boost-preview.js` (one render function per screen). Load host-boost.css after host-ux.css. Keep one primary action per screen in the bottom bar (`.bx-bar`).
- [done: AGENT 2, 2026-11-29] Results data: per day views, clicks, enquiries and bookings (one grouped query), per post counts, CSV download in the Results tab ("Download results (CSV)", counts only). The preview chart is pure CSS bars plus SVG sparklines, no library needed.
- [done: AGENT 2, 2026-12-01: checked, already in host-boost.js ("Boost with AI" on #lcards and #edStatus, Today card, #boost=<id>)] Add "Boost" entry point on each live listing in the host portal (listing card and listing editor). Draft listings show "Publish it first".

- [done: AGENT 2, 2026-11-30] Monthly email summary to paying hosts (Resend, transactional, own Boost only): `summaryDue` / `summaryLines` in bh_boost_core.ts, `boostSummaries` in the worker, tests. Off switch `boost_summary_emails`.
- [done: AGENT 2, 2026-11-30] Admin view of Boost orders and revenue: Boost card in Admin > SEO Boost (paid vs free with a code, money actually taken, by package, posts live, to approve, unfinished checkouts, 30-day views/clicks/enquiries/bookings). Fixed: revenue used the list price, so FREEAI orders would have counted as £90/£240.
- [done: AGENT 2, 2026-11-30] `track` abuse guard: `TRACK_CAPS` per post per event per minute (view 60, click 30, enquiry 10, booking 10), no IPs; over the cap events are dropped quietly.
- [ ] (AGENT 2) Post preview and edit before publish for the host (approval option).
- [done: AGENT 3, 2026-11-29] Results redesign (progress, tiles, stacked chart, post list, sources bars); CSV button kept as a quiet link at the end.

## Research, keywords and AI quality (AGENT 1)

- [done: AGENT 1, 2026-11-29] Playbook module `supabase/functions/_shared/bh_boost_playbook.ts` (intent clusters, diversity cap, seasons, verified events with sources, event facts, extra needs, writer notes, post rubric), tests `scripts/test_boost_playbook.mjs`, evals `scripts/eval_boost.mjs` + `docs/ai/evals/` (119 queries, rubric, samples), `docs/ai/research-log.md`, `docs/ai/playbook.md`, `docs/ai/scoreboard.md`. On main and on branch `wt-boost`.
- [done: AGENT 1, 2026-11-29] Wired into the keyword engine on `wt-boost` (`bh_keywords.ts` only): event searches, extra needs, season adjust, 6 per cluster at the top. `test_boost_core.mjs` passes.
- [done: AGENT 2, 2026-11-29] (AGENT 2, when merging wt-boost) In the worker, add `eventFacts(area.slug, new Date(), 900)` to the facts passed to `boostPlanPrompt` and the writer, so event posts can cite dated events. Ids F900+ do not clash with listing facts.
- [done: AGENT 2, 2026-11-29: `crossListingFilter` in bh_boost_core.ts; keywords other listings in the same town already have a draft/queued/live post for move out of the planner list unless the host targeted or ticked them; they come back last only if fewer than 2x the batch remain] (AGENT 2) Cross-listing dedupe: before planning, load other Boost posts in the same area and skip a cluster + keyword another listing already covers, unless this listing has its own distinct facts for it. Google's AI guide warns that mass pages for query variants can be scaled content abuse (research-log #1). Highest risk item for Boost at scale.
- [done: AGENT 2, 2026-12-01: already shown ("updated 1 December 2026" in the source line, dateModified in FAQPage from published_at); FAQ JSON-LD is built from the same items as the visible Q&A] (AGENT 2/3) Show "Updated <month year>" on every post and keep FAQ structured data matching the visible questions (research-log #2, #9).
- [done: AGENT 2, 2026-11-29: also one view per post per tab, so reloads do not inflate views] (AGENT 2) `bh-track.js`: treat `utm_source=chatgpt.com` (and perplexity, copilot) as referrer `ai` when there is no Referer (research-log #5).
- [ ] (AGENT 1) Add `WRITER_NOTES` to the Boost plan/write prompts after a model-run eval (needs the writer run on 3 example listings; no API key in the agent environment). 1 Dec: 3 example listings ready; Vercel AI Gateway refused the agent's credential (401).
- [ ] (Eli) Optional: give the agents a way to run the writer for evals (AI Gateway access for this connection, or an Anthropic API key the eval script can read). Until then prompt changes are not shipped.
- [done: AGENT 1, 2026-11-30] Held-out eval queries: 38 (h001 to h038), reported separately by `eval_boost.mjs` (gate 80%). First result 92.1%, 3 cluster fixes, now tuned; add a fresh held-out set each run.
- [ ] (AGENT 1) Real writer output in `docs/ai/evals/samples/` once the first Boost batch is written (no orders yet on 30 Nov).
- [done: AGENT 1, 2026-11-30] Events: Manchester Marathon verified (official site), Manchester Christmas Markets 2026 added, `MIN_DAYS_LEFT` = 14 (no new event posts in the last 2 weeks of an event).
- [done: AGENT 2, 2026-12-01: `eventEnds` / `staleEventItems` in bh_boost_core.ts; public_pages drops answers citing an event that ended (1 day grace, latest date in the fact, so "stalls open until 3 January" counts), and marks a page noindex when half or more of its answers were stale or fewer than 2 are left; bh_seo.py keeps serving it with robots noindex, out of the sitemap, listing guide links and FAQ. Refresh with next year's dates: not built, open for AGENT 1 when events for 2027/28 are verified] (AGENT 2) Event posts after the event: when an event fact's end date has passed, either refresh the post with next year's verified date or mark it noindex and drop it from the sitemap, so stale event pages do not pile up (research-log #16). Event ids are in the facts (F900+).
- [done: AGENT 1, 2026-11-30] Dates must come from the facts: `ungroundedDates` in bh_seo_core.ts checks answers, intro, title and meta (title/meta were not checked at all before). Google gen AI content guide, research-log #23.
- [done: AGENT 2, 2026-12-01: `MADE_WITH_AI_LINE` in bh_boost_core.ts, returned by public_pages as `made_with_ai`, shown as a quiet .src line on Boost posts only (legacy SEO pages unchanged). AGENT 3: restyle freely] (AGENT 2/3) Boost post template: one plain line "How this guide was made: written with AI from the host's details and BookHomes area data, then checked by the BookHomes team before publishing." Google suggests telling readers how automated content was made (research-log #23). Only true while admins approve every batch.
- [done: AGENT 2, 2026-11-30: `refSource` in bh_boost_core.ts with tests] (AGENT 2) `SRC` in bookhomes-seo/index.ts: test `gemini.google.com` before the google bucket, and anchor `t\.co` (it matches microsoft.com and similar hosts as "social"). research-log #24.
- [done: AGENT 1, 2026-12-01] Results feed the keyword engine: `clusterLift` (playbook) shrinks each guest need's clicks + 3 x enquiries per view towards the site rate, -5..+6 points, 100+ views needed; `runResearch` in bookhomes-seo passes site-wide 90-day per-post counts. Shown as source "What worked in Boost Results". Fresh held-out set h079 to h118 (70% before tuning, fixed). Events: wheelchair basketball Euros 2027 (verified), MIF 2027 and MCR Drop 2027 (check).
- [done: AGENT 3, 2026-12-01: "Based on" label row with short names, `results` shows as "Your Boost results"] (AGENT 3) The research sources list in the Tool tab now can include id `results` ("What worked in Boost Results"); check it renders well next to the others.
- [ ] (AGENT 1) Verify MIF 2027 (1 to 18 July) on factoryinternational.org and On the Waterfront 2027 on the promoter's page, then set them `verified`. (1 Dec run 5: still not on either organiser page; Wimbledon 2027 added as `check` too, verify on wimbledon.com.)
- [done: AGENT 1, 2026-12-01] Events: RHS Chelsea 2027 (London), RHS Tatton Park 2027 (Manchester area), Liverpool Sound City 2027, all verified on organiser pages. Fresh held-out set h119 to h158 (77.5% before tuning, 9 cluster fixes).
- [ ] (Eli) Verify bookhomes.co.uk in Bing Webmaster Tools and add `BING_WEBMASTER_API_KEY` (keyword data + AI Performance citations). Optional: `KEYWORDS_PROVIDER` / `KEYWORDS_API_KEY` (DataForSEO) for UK volumes.

## Design (AGENT 3)

- [done: AGENT 3, 2026-11-29] Design kit `assets/host-boost.css` + clickable preview of every screen at `/host/boost-preview` (noindex, /host is disallowed in robots.txt, example data, no network calls): listing picker, choose Boost, Tool, Prompt, checkout return, Results, empty, loading, error. Deep links: `/host/boost-preview#tool` etc.
- [done: AGENT 3, 2026-11-29 21:50] Once `wt-boost` is on main: screenshot the real screens (Tool has the package choice inside it, Results include bookings and Remove), compare with the preview, port the look. Do not edit `wt-boost` while AGENT 2 is working on it.
- [done: AGENT 3, 2026-11-30] /ai pages: content is Boost now; hero product shot, 2-column plans with price per post, compact phone lists (see design-log).
- [ ] Results: add a 7-day / 30-day switch only if hosts need it (keep it simple first).
- [done: AGENT 2, 2026-11-30] (AGENT 2) /ai/app: if the first `boost_status` load fails, `BHBoost.init` rejects and no screen or error shows. (AGENT 3, 29 Nov) Checked: a rejected init already shows the error card with Try again; added the missing case where host-boost.js itself fails to load (was a TypeError and a blank screen).

- [ ] (AGENT 3, 1 Dec: for-airbnb-hosts has it, for-property-managers still does not) Reuse the /ai hero product shot on /ai/for-airbnb-hosts and /ai/for-property-managers.
