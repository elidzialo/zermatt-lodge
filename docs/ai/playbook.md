# Boost playbook (keywords and posts)

Owner: AGENT 1. Machine-readable version: `supabase/functions/_shared/bh_boost_playbook.ts` (used by the keyword engine
`bh_keywords.ts`). Evidence: `docs/ai/research-log.md`. Quality checks: `docs/ai/evals/`, `docs/ai/scoreboard.md`.

## 1. What a Boost post is

A guide or Q&A page on bookhomes.co.uk, under the listing, that answers one real guest need about THIS home and its area, from
verified facts only (listing data, the host's own words, BookHomes area data, dated event facts). It links to the listing.

## 2. Keywords: where they come from (legitimate only)

1. Google autocomplete (UK), seeded from the listing (type, area, bedrooms, the host's targets and guests).
2. Our own data: listing facts, BookHomes area guides (`data/focus-areas.json`), the playbook's extra needs (hospital visits,
   business stays, pets, parking, wifi and seasonal breaks; accessibility only when the host lists a step-free feature).
3. Verified events for the area inside their search window (`EVENTS`: dated, sourced, no football fixtures). An event stops
   being offered 14 days before it ends (`MIN_DAYS_LEFT`): posts are reviewed and drip out about one a day, so a later post
   would go live too late to help anyone.
4. AI assistants asked what guests search for (Claude, plus ChatGPT, Gemini, Perplexity when keys exist).
5. Optional keys, each used only when set: `KEYWORDS_PROVIDER` + `KEYWORDS_API_KEY` (DataForSEO or SerpApi, includes
   Trends via SerpApi), `BING_WEBMASTER_API_KEY`. Search Console when connected.

Never: scraped competitor listings, logged-in platform data, bought "keyword lists" of unknown origin.

## 3. Scoring

`scoreKeywords` (bh_boost_core.ts): intent 38%, relevance 40%, low competition 14%, volume and multi-source bonuses; host
targets get a bonus. Then the playbook:
- Season: +6 when the search's season is now or inside its lead window (Christmas 3 months, summer 6, Easter 3, half terms 2),
  -12 when the season is 6 or more months away. No change for searches with no season.
- Diversity: keywords are grouped into guest needs (`intentCluster`: kosher, events, contractor, long stay, hospital visits,
  groups, prices and booking direct, families, pets, accessible, parking and arrival, getting around, choosing the area,
  things to do, the home). The planner sees at most 6 keywords per need at the top. The rest follow, so nothing is lost.
- Blocked, always: community-safety terms (seo/next-posts.md), login/customer service/phone number, crime, jobs, junk.
  Kosher terms only when the host ticked Kosher.

## 4. Planning a batch (30 posts)

- One post per guest need and angle. Two posts may share a need only if they answer different questions with different facts
  (for example "parking for vans" and "invoices for the company" are both contractor posts, that is fine).
- If the facts support fewer good posts, plan fewer and ask the host for detail (Tool and Prompt tabs). Thin posts hurt the
  whole site.
- Mix: about a third Q&A posts (one sharp question), two thirds guides (5 to 7 questions).
- Seasonal and event posts go out inside their lead window, never after the event.

## 5. Writing (WRITER_NOTES in the playbook module)

- Answer in the first sentence, then the detail.
- Specific to this home and area: real rooms, beds, parking, check-in, named places from the facts.
- Prices: never a nightly price in the text. Monthly rent or deposit only from a fact.
- Events: name and date only from an Event fact, plus "dates can change, check the organiser".
- End with an honest next step to the listing. No urgency, no "book now".
- No filler ("look no further", "nestled", "hidden gem", "boasts"). No en or em dashes. No phone numbers. No street addresses.
- Zermatt Lodge is only ever "a 4-bedroom house in Liverpool".
- Dates only from a fact (event facts or a dated listing fact). The validator drops any answer, and blanks any meta or intro,
  with a day and month or month and year that is not in the facts; a title like that drops the page. Seasons and weekdays are fine.

Status: WRITER_NOTES are ready but NOT yet added to the live writer prompts. They ship only after a model-run eval
(sample posts written with and without them) scores at least as well. See scoreboard.

## 6. Learning from Results

When `boost_events` has data (needs the Boost migration), each run AGENT 1 reads views, clicks and enquiries per post for the
last 30 days, groups them by cluster and kind (guide or Q&A), and records the click-through and enquiry rates per cluster in
the scoreboard. Clusters that earn clicks get priority in the next batch (small weight, never above relevance). Fewer than
30 views in a cluster = not enough data, no change.
