# BookHomes AI Boost: design log (AGENT 3)

## 2026-11-29 (first run, about 13:50 UTC)

Found: no Boost UI in the repo yet, no docs/ai/BOOST.md, no backlog. The /ai pages exist (Pro £29 and credits, not Boost) and look clean at 390 and 1440 (no sideways scroll, no console errors beyond blocked third parties in the test). So the weakest "screens" were the missing ones.

Shipped:
- `assets/host-boost.css`: Boost design kit (`bx-*` classes) on the host portal tokens (brand green #1f4d3a, amber for "needs you", Plus Jakarta Sans). Bottom action bar with one primary button per screen, 44px+ tap targets, focus rings, reduced-motion safe skeletons.
- `/host/boost-preview` (`host/boost-preview/index.html` + `assets/host-boost-preview.js`): clickable preview of every screen with clearly labelled example data. Noindex, under /host (robots disallowed), no network calls, no payments.
  - Listing picker: photo, name, town, status pill (Ready to boost / Boost running / Draft: publish it first).
  - Choose Boost: two compact price cards side by side even on a phone (£90 for 30 posts, £240 for 90 posts, price per post, "Saves £30" which is true: 3 x £90 = £270), then one shared "Both include" list, then 3 short steps. Honest line: never promise rankings or bookings.
  - Tool: target chips with remove, add field, tap-to-add suggestions, "Keep away from" chips, audience toggles (aria-pressed), tone as 3 radio cards.
  - Prompt: one textarea with counter, tap-to-add starter ideas, example post card.
  - Checkout return: tick, "Your Boost is on", 3-step what happens next, receipt line.
  - Results: progress (18 of 30 posts out), 3 KPI tiles with sparklines, 30-day bar chart (views with clicks stacked, future days hatched, text alternative), posts list with views/clicks/enquiries and a bar, honesty note.
  - Empty, loading (skeleton), error (role=alert, Try again) states.
- Iteration: v1 had the listing cards overflowing at 390 (grid min-width), invisible bottom-bar buttons (tokens scoped to .bx only), tall stacked price cards, truncated post titles, a `.top` class clashing with the site header in bh.css, and 32px chip remove buttons. All fixed in v2/v3.

Checks: no sideways scroll on any screen at 390 or 1440; no JS errors; keyboard: arrow keys switch plan radios and tabs, chip add/remove keeps focus, screen-reader announcements via aria-live.

## 2026-11-29 (second run, about 21:50 UTC): real Boost screen redesign

Screenshot the live Boost screen (`assets/host-boost.js`, now on main) at 390 and 1440 with a stubbed API and example data (listing picker/draft, Tool, Prompt, Results, Results empty, checkout return, no listings, error, loading). No payments, no real data.

Weakest three, now redesigned (markup in the render functions and the CSS string only; no logic, API, price or Stripe changes):
- Results: progress card "18 of 30 posts live" with a bar (replaces the grey run banner on this tab); 4 tiles with label above a big number and "x% of views" under clicks; chart in a card with stacked views/clicks bars, a legend, the max value on a dashed line, first and last dates, and a text summary for screen readers; posts as a list (title, status pill, "92 views · 17 clicks · 2 enquiries", relative bar) with a quiet 44px "Remove" button instead of an underlined link next to every title; "Where views came from" as labelled bars (Google, AI assistants, Direct... instead of "ai 22"); search queries as chips. Empty Results: icon, "No results yet" (or "Your first posts are on the way" with 3 steps when a Boost is running) instead of four zero tiles and a flat line.
- Tool: price per post on each package (£3, £2.67, true arithmetic), "Save £30" badge on the card edge so titles and prices line up, tick on the chosen card, focus ring; keyword scores removed (meaningless to hosts) with a "Q&A" tag kept; chip remove buttons 28px; "Have a code?" moved under the main button so the one primary action comes first.
- Not-live listing and no-listings screens: icon, clear title, 3 numbered steps.

Checks: no sideways scroll at 390 or 1440, no JS errors, CSV download, package switch, chip add with Enter, code field focus all still work. Note for AGENT 2: the `#bbBd:has(.bb-prog) .bb-run` rule hides the run banner on Results only.
Next: /ai pages still sell the retired Pro and credits (content decision pending); error state in /ai/app shows nothing if the first load fails (ai-app.js, engineering).

## 2026-11-30 (third run, about 13:50 UTC)

Screenshot all Boost screens (stubbed API, example data: Tool, Prompt, Results, Results waiting/empty, not live, no listings, error, loading, checkout return) and all six /ai pages at 390 and 1440. No sideways scroll anywhere, no JS errors before or after.

Weakest three, now improved:
- /ai home hero: the small text-only example card had the "Example" tag overlapping its title at 1440. Replaced by a product shot of the real Boost screen (listing picker, Tool/Prompt/Results tabs, keyword chips, guests, suggested keywords, "Boost for £90") with an example Q&A post card overlapping it. Labelled Example, a made-up home, no numbers or results shown (no fake stats). One role="img" with a full text alternative.
- /ai home and /ai/pricing layout: pricing used a 3-column grid for 2 plans (empty third column at 1440); now 2 columns, max 880px. Plans show price per post (£3, £2.67, true arithmetic) and the duplicated bullet ("30 posts over 30 days" twice) became "Every post checked before it goes live" (true: admin approval). "What you get" was 4 columns with an orphan row of 2; now 3. On phones, "How it works" and "What you get" are compact lists in one card (icon or number on the left) instead of 9 tall stacked cards.
- Boost Tool tab: suggested keywords were a checkbox list in a box that scrolled inside the scrolling sheet (awkward on phones). Now tap chips (44px, + turns into a tick, Q&A tag), first 12 shown, "Show N more" for the rest; same `data-pick` checkboxes underneath, so keyboard (Space) and screen readers work as before.
- Bug fix: Results "Where views came from" bars were drawn at about half their true length (`.bb-src div` also matched the bar itself). Now 56% for 720 of 1284, as it should be.
- Tap targets: "Have a code?" and "Download results (CSV)" now 44px tall. `host-boost.js?v=2` in host/index.html and ai/app/index.html so browsers pick up the change.

Next: post titles in Results are inline links (fine), maybe a 7/30-day switch later only if hosts ask; /ai audience pages (for-airbnb-hosts, for-property-managers) could reuse the product shot.

## 2026-11-30 (fourth run, about 21:50 UTC)

Screenshot all Boost screens (stubbed API, example data: Tool, Tool while running, Prompt, Results, Results waiting, Results empty, not live, no listings, error, loading, results loading, checkout return) and all six /ai pages at 390 and 1440. No sideways scroll, no JS or console errors before or after. /ai pages already good (hero product shot is on the audience pages too), so this run stayed in the Boost screen.

Weakest three, now improved (markup in render functions and CSS only; no logic, API, price or Stripe changes):
- Prompt tab: was a bare textarea, four dashed boxes that looked like empty placeholders, and a plain grey note. Now: one-line explainer under the label (linked with aria-describedby), the textarea in a card with "Saves by itself / Saved." and a live "0 / 1500" counter, "Ideas to start from" as solid 48px rows with a + mark, the honesty line in a small shield note, and the optional Airbnb helper as a tidy collapsible card with its privacy line visible before opening.
- Pay bar (Tool and Prompt, before purchase): was about 170px tall on a phone (button, two lines of fine print, then a separate centred "Have a code?"), leaving about half the screen for content. Now button plus one row: fine print on the left, "Have a code?" (44px) on the right; about 110px. Same honest text ("One-off, no subscription. No ranking promises."). Code field still opens under it with focus.
- Running status and loading: the grey "Boost 30: Writing posts" box became a calm green status strip with a dot. "Loading..." and "Loading results..." text became skeletons shaped like the coming screen (role=status text for screen readers, still under reduced motion).
- Tap targets: close button 44px (was 40), "Get suggestions" 44px (was 36).

Checks: prompt counter updates on typing and on tapping an idea, saves, code link opens and focuses the field, Airbnb card opens, no target under 44px in the sheet. `host-boost.js?v=3` in host/index.html and ai/app/index.html.
Next: Tool tab is long on phones (package, 2 keyword lists, guests, tone, suggestions); consider folding "Exclude keywords" and "Tone" into a "More options" card if hosts find it busy.

## 2026-12-01 (fifth run, about 13:50 UTC)

Screenshot all Boost screens (stubbed API, example data: Tool, Tool while running, keywords loading, Prompt, Results, Results waiting, Results empty, not live, no listings, error, loading, checkout return with and without results) and all six /ai pages at 390 and 1440. No sideways scroll, no JS or console errors before or after. /ai pages unchanged (already good).

Weakest three, now improved (markup in render functions and CSS only; no logic, API, price or Stripe changes):
- Tool tab: was six flat sections of equal weight (about 2000px on a phone), with the keyword suggestions at the very bottom. Now three numbered steps: 1 Choose your Boost, 2 What should guests find you for? (your keywords, then "Suggested for this home" right under them), 3 Who is it for? Tone and "Never write about" (exclude keywords) moved into a "More options" card whose closed line shows the current choice ("Tone: Friendly and warm · Avoid: student") and updates live; it stays open while you add keywords. Phones show 8 suggestions before "Show more" (12 on desktop).
- Research sources: the long fine-print sentence ("Google autocomplete suggestions, Keyword provider (DataForSEO or SerpApi), ... What worked in Boost Results") became a "Based on" row of small labels with short names (Google suggestions, AI assistants, Your listing and area, Local events, Your Boost results...) and a 44px Refresh. Covers the new `results` source (backlog item). Keyword loading: spinner line plus pill-shaped skeletons (role=status) instead of one grey sentence.
- Checkout return: was a green text box above the "Your first posts are on the way" card (same message twice). Now a proper confirmation: big tick, "Your Boost 30 is on", "You can close this screen", a 3-step timeline (First / Next / Then, day by day) and a link to the Prompt tab; when results already exist, a slim green "Thank you, your Boost is on" strip instead. Copy says "confirmed", not "payment", so it is also true for free codes. Running status strip hidden under it (no duplicate).
- Gotcha: `.lb` is the lightbox class in bh.css (fixed, full screen, white); never use it inside the Boost sheet.

`host-boost.js?v=4` in host/index.html and ai/app/index.html.
Next: Results post list could group "Going live soon" posts under the live ones; sticky pay bar at 1440 lets content show below it when the sheet is taller than the window (cosmetic).

## 2026-12-01 (sixth run, about 21:50 UTC)

Screenshot all Boost screens (stubbed API, example data: Tool, More options, Prompt, Results, Results empty, not live, no listings, and the new "check posts first" states: review with nothing live, review with a post open, editing an answer, review while 30 posts are already live) at 390 and 1440. No sideways scroll, no JS or console errors before or after. /ai pages unchanged.

Weakest screen by far was AGENT 2's new host review flow (unstyled, handed to design). Now redesigned (markup in render functions and CSS only; same actions `boost_preview`, `host_edit_item`, `host_remove_item`, `host_submit`, `host_remove_page`):
- Review state: was a small green box with a small "Send to Book Homes" button, then four zero tiles, an empty chart, every draft showing "0 views · 0 clicks · 0 enquiries", "Top search queries: None yet" and a "Done" button (two primaries). Now one "Check your new posts" card (eye icon, plain explainer), a "1 of 5 read" counter with bar, and each new post as its own card with a "Read and edit" pill button and a quiet "Remove post". Zeros, chart, queries and CSV hidden until something is live. The ONE primary action is in the footer: "Send to Book Homes", with "Or leave them: after 3 days they go to Book Homes by themselves." When posts are already live, the review card sits above the stats and the list below is titled "Already on your Boost". Running strip hidden while the card shows.
- Post preview: tiny grey "Edit / Remove answer / Put back" text links became 44px pill buttons; each Q&A is its own white card on a soft grey panel; removed answers get a dashed card and a "Removed" tag; edited ones "Edited by you". Edit mode: labelled 16px fields (no iPhone zoom), "Save answer" and "Cancel". "Read" counter is per visit only (sending never needs it).
- Errors: `alert()` pop-ups on save and send replaced by inline red messages (role=alert) next to the answer or above the button.
- Tool > More options: "Let me check new posts first" is now a bordered option card that turns green when on, and the closed "More options" line says "You check posts first".

`host-boost.js?v=5`. Next: the queued "Read" link in "Your posts" could become the same pill button; after Send the screen falls back to zero tiles until posts go live (could reuse "Your first posts are on the way").

## 2026-12-02 (seventh run, about 14:00 UTC)

Screenshot all Boost screens (stubbed API, example data: Tool, More options, Prompt, Results, Results empty, waiting, review, review with a post open, the new paused state `cost_hold`, checkout return with and without results, not live, no listings, error, loading) and the /ai home, pricing and both audience pages at 390 and 1440. No sideways scroll, no JS or console errors before or after.

Weakest three, now improved (markup in render functions and CSS only; no logic, API, price or Stripe changes):
- Paused Boost (AGENT 2's new `cost_hold`): showed the green "running" strip plus "Your first posts are on the way", which said two different things. Now a calm amber card: pause icon, "Your Boost is paused for now", "Book Homes is checking it before more posts are written. You do not need to do anything.", cs@zugati.co.uk. When posts are already live, a smaller version sits above the stats ("posts that are already live stay live"). The status strip turns amber for this state.
- Results post list: one long list mixed live posts with queued ones whose "Read" and "Remove" were tiny grey links. Now two groups with counts: "Live posts" (views, clicks, enquiries, bar, quiet Remove) and "Going live soon" ("About one a day, after Book Homes checks them.") where each post has a 44px "Read post" pill and a quiet Remove. While reviewing, the live group is titled "Already live".
- /ai/for-property-managers: hero was text only with an empty right half, and the prose column was centred while the hero sat left (two left edges). Now a product shot like the other /ai pages: "Your listings" for three made-up homes (each with its own Boost status or a Boost button) and a card "Each home, its own Boost". Labelled Example, no numbers. "Built for portfolios" became three icon cards (compact list on phones). Prose sections on all /ai pages now share the hero's left edge (`.ai-w.ai-prose`). Closes the backlog item.

Next: Tool tab chip remove buttons are 28px inside a 44px row (fine for now, could grow to 32px); after Send the screen still shows "Your first posts are on the way" until posts are checked, which reads fine.

## 2026-12-02 (eighth run, about 18:00 UTC)

Screenshot all Boost screens (stubbed API, example data: Tool, More options, keywords loading, Prompt, Results, review with a post open, paused, checkout return, waiting, no results, not live, no listings, error, loading) and all six /ai pages at 390 and 1440. No sideways scroll, no JS errors before or after. /ai pages unchanged (good; fonts are external so blocked in the harness only).

Weakest three, now improved (markup in render functions and CSS only; no logic, API, price or Stripe changes):
- Results headline: the screen opened on four equal tiles with no sentence. Now one plain line first ("In the last 30 days your posts were seen 912 times and sent 109 clicks to your listing.", true counts only, or "No views yet. Live posts usually take a few days to be found.") and the "Clicks to listing" tile is tinted green as the key number.
- Live posts list: 12+ equal rows, each with "Remove" next to the title, about 1000px on a phone. Now ranked "Most viewed first" with a number badge (top 3 tinted), only the top 5 shown, then "Show all N live posts". Remove moved to the quiet right end of the figures line (still 44px, same confirm). Titles are 44px tap targets (were 19px).
- Tool tap targets: guest and tone toggles 44px (were 37), keyword input and Add 44px, keyword chip remove 32px with a 44px hit area (was 28).

`host-boost.js?v=6` in host/index.html and ai/app/index.html.
Next: "Going live soon" rows could put "Read post" on the title line at desktop width; "Prompt" text link in the checkout confirmation is 23px tall (inline in a sentence, acceptable).

## 2026-12-03 (ninth run, about 14:00 UTC)

Rebuilt the stubbed screenshot harness (example data only, no network) and shot every Boost screen (Tool, More options, keywords loading, Prompt, Results, low results, review, review with a post open, paused, waiting, checkout return with and without results, no results, not live, no listings, error, loading) at 390 and 1440. No sideways scroll, no JS or console errors before or after. /ai pages unchanged.

Weakest parts were in Results, after AGENT 2's new "compared with the 30 days before" and clicks per source. Improved (render functions and CSS only; no logic, API, price or Stripe changes):
- Tiles: the change line was grey text that wrapped to three lines ("up 21% on the 30 days before"). Now a small chip per tile ("↑ 38%" green, "↓ 12%" neutral grey, "Same", or "3 before" when the earlier count is small) with one caption under the tiles: "Compared with the 30 days before." Screen readers still hear the full server label. "0% of views" no longer shows when there are no clicks.
- Chart: with tiny numbers, 1 view filled the whole chart height. The scale now starts at 10, so small days look small (honest).
- Where views came from: tiny names with clicks squeezed under them and a long thin bar. Now one row per source: name on the left, "540 views · 66 clicks · 3 enquiries" on the right, a thicker bar below and "59% of views". Top source in brand green, the rest softer.
- Going live soon: on wide screens "Read post" and Remove now sit on the title line (phones unchanged).

Next: chart could mark the day the Boost started; Tool tab pay bar is fine.

## 2026-12-03 (tenth run, about 22:00 UTC)

Rebuilt the stubbed harness (example data only, no network) and shot every Boost screen (Tool, More options, keywords loading, Prompt, Results, low results, waiting, review with a post open, paused, checkout return with and without results, no results, not live, Tool while running, error, loading) plus the /ai/app start screens at 390 and 1440, and all six /ai pages. No sideways scroll, no JS or console errors before or after. Boost sheet and /ai pages unchanged (already good).

Weakest three were all on /ai/app before the Boost sheet opens (ai-app.js render functions, ai-app.css and the loading markup only; no logic, API, price or Stripe changes):
- Listing picker: was a plain list with an underlined "Open" per row and one big "Boost with AI" button that silently opened the first listing. Now "Your listings": one row per home with a house tile, type and area, a plain status line with a dot ("Boost 30: 14 of 30 posts live" green with a progress bar, "paused for now" amber, "finished: 30 posts live", "Not boosted yet", "Not live yet: publish it first") and a 44px pill action per row (Boost / See results / Finish listing). Exactly one filled button: the first live home not boosted yet, else the first running Boost. Ambiguous big button removed; "Add another home" link at the end. Content and header now share a 760px column on desktop (header was 980, two left edges).
- No listings: icon, "List your home first", the same 3 steps as the Boost empty state, one primary.
- Error and loading: error is now a calm card with icon, plain heading, Try again and cs@zugati.co.uk (role=alert; a bare "Error 500" becomes "Something went wrong on our side"). "Loading..." text became a skeleton shaped like the listing card (role=status "Loading your listings", reduced-motion safe).

`ai-app.js?v=4`, `ai-app.css?v=4`.
Next: the Settings data card is long on phones (could fold the explainer behind "What we use"); the /ai/app list does not refresh after the Boost sheet closes (status may lag until reload; engineering).

## 2026-12-04 (eleventh run, about 14:00 UTC)

Rebuilt the stubbed harness (example data only, no network) and shot every Boost screen (picker, no listings, error, loading, Tool, keywords loading, More options, Prompt, Results, low results, waiting, review, paused, checkout return, not live) and all six /ai pages at 390 and 1440. No sideways scroll, no JS errors before or after (the 500 on the error screen is the stub).

Weakest three, now improved (CSS, one render function, one band argument; no logic, API, price or Stripe changes):
- Sheet header (on every Boost screen): a bare native select and thin underlined tabs that ran edge to edge. Now the listing chooser is a calm card with a house tile and chevron (still a real select for keyboard and screen readers), and the tabs are a segmented control (44px, white selected segment in brand green), sharing the content's left edge. Tighter 16px gutters on phones, safe-area padding under the footer button. Queued post titles in "Going live soon" grew to a 44px tap area (were 19px).
- /ai/app Settings: a long grey paragraph under a checkbox. Now a switch row ("On. Personal details are always removed." or "Off since ...") with the full explainer, unchanged word for word, folded behind "What we use" (role=switch, aria-describedby). The clipped "host@exa..." next to the logo is hidden on phones.
- /ai/pricing closing band offered "Pricing" while on the pricing page. Second button is now "How it works" (/ai); `band()` in bh_ai.py takes the second link as an argument.

Next: Tool tab is in good shape; Results could mark the day the Boost started on the chart.

## 2026-12-04 (twelfth run, about 22:00 UTC)

Rebuilt the stubbed harness (example data only, no network) and shot every Boost screen (picker, no listings, error, loading, Tool, Prompt, Results, low results, Results with an ended event, no results, paused, review, not live) and all six /ai pages at 390 and 1440. No sideways scroll, no JS or console errors before or after. /ai pages unchanged.

Improved (host-boost.js render functions and CSS only; no logic, API, price or Stripe changes):
- Results, live posts about an event that has ended (AGENT 2's `event_ended` / `hidden_from_search`): were shown like any other post. Now a quiet calendar note under the row: "The event is over, so 3 answers about it are hidden. The rest of the post stays live." or "The event is over, so this post is out of search results. It stays online for anyone with the link." Nothing for the host to do. Closes the backlog item.
- Results chart: a dashed "Boost started" line on the day the Boost was paid (when inside the 30 days), so before and after read at a glance; also in the chart's screen reader label. Class `.bb-mk` (`.bb-st` was already the save status line; caught in the after shots and renamed).
- Tool: suggested keywords no longer repeat keywords already in "Your keywords" (display only; saved picks untouched). "Based on" row tighter, Refresh keeps a 44px hit area. Prompt: the "Saves by itself" footer's grey corners poked out of the rounded box; clipped to the radius.

`host-boost.js?v=8` in host/index.html and ai/app/index.html.
Next: "Top search queries" with no data is a heading plus a note about Search Console the host cannot act on; could fold into the fine print.

## 2026-12-05 (thirteenth run, about 14:00 UTC)

Rebuilt the stubbed harness (example data only, no network) and shot the picker, no listings, Tool, Prompt, Results, Results with nothing yet and not live, plus all six /ai pages at 390 and 1440. No sideways scroll, no JS or console errors before or after. /ai pages and Tool unchanged (already good).

Weakest three were all low in Results (host-boost.js render function and CSS only; no logic, API, price or Stripe changes):
- Where views came from: five separate bar rows, each with its own "x% of views" line (about 500px on a phone). Now one share bar across the top (screen reader label lists each share) and a compact legend: colour dot, source, views and share on the right, clicks and enquiries as a quiet second line. The `ai` source is now "AI answers" with "ChatGPT, Google AI and others" under it (AGENT 1's backlog item: it now includes Google AI Overviews and AI Mode).
- Going live soon on phones: each queued post took about 100px (title, then a pill on its own line). Now one row like desktop: title, Read post pill and Remove on the same line (titles wrap to two lines when long).
- End of Results: an empty "Top search queries" heading with a Search Console note the host cannot act on, a grey paragraph and an underlined CSV link. Now "Top search queries" shows only when there are queries; the counting note and the queries note fold behind "How we count"; CSV is a 44px "Download CSV" button with an icon.

`host-boost.js?v=9` in host/index.html and ai/app/index.html.
Next: Boost post template (bh_seo.py CSS, `.sg .ph` photo, two stacked .src lines before the photo, " - " in the CTA line) was changed by AGENT 2 at 11:19 today, so left for the next run.

## 2026-12-05 (fourteenth run, about 22:00 UTC)

Rebuilt the stubbed harness (example data only, no network) and shot Tool, Prompt, Results, low results, nothing yet, paused, no Boost yet, error, a rendered Boost post (example listing, placeholder photo) and the /ai pages at 390 and 1440. No sideways scroll, no JS errors before or after (/ai/app needs the Supabase CDN, blocked in the harness on purpose).

Weakest screen was the public Boost post itself (bh_seo.py CSS and markup only; AGENT 2's photo and alt code untouched, tests pass):
- Top: two grey paragraphs of source notes sat between the intro and the photo. Now one quiet byline with icons: "Answers from the host of X", "Updated 4 December 2026", "Written with AI, checked by BookHomes" (Boost posts only). The full wording, unchanged, moves to an "About this guide" box after the answers.
- Photo and booking card were two separate blocks. Now one card: listing photo on top, name, "Liverpool · See photos, live prices and dates" (no " - "), and a 48px Book button (full width on phones).
- The second booking card after the answers shows only when a post has 3 or more answers (short posts had two cards almost touching).
- Results: the summary sentence said "2140 times" while the tile said "2,140"; `plural()` now formats thousands. `host-boost.js?v=10`.

Next: check a real published Boost post on the live site once one exists with a real photo.

## 2026-12-07 (fifteenth run, about 14:00 UTC)

Rebuilt the stubbed harness (example data only, no network) and shot Results (running, paused by host), Tool and Prompt at 390 and 1440, then clicked through pause, keep going, pause, resume. No sideways scroll, no JS errors before or after. Tool and Prompt unchanged.

Weakest screen was AGENT 2's new host pause (drip control) in Results (host-boost.js `pauseBox` markup, CSS and the click handler's UI only; `boost_pause` call and data unchanged):
- Running: the pause offer was a loose grey paragraph plus an underlined link floating between the progress card and the summary. Now it is the footer row of the progress card: one plain line and a 44px "Pause new posts" pill with a pause icon.
- Asking: the browser `confirm()` box is gone. Tapping Pause opens an inline question in the same card ("Pause new posts? Posts already live stay live. You can resume at any time, for up to N days.") with Keep going and Pause; focus moves to Pause, and back to the pill on Keep going. Buttons say "Pausing..." / "Resuming..." while saving; an error shows inline (role=alert) instead of `alert()`.
- Paused: was a beige box under the card with a second filled green button competing with Done. Now the whole progress card turns amber (amber bar, pause icon, "New posts paused by you"), the date to restart is bold, and "Resume new posts" is a brand outline pill, so Done stays the one primary.

Next: /ai/app listing row for a host-paused Boost could show the restart date.

## 2026-12-07 (sixteenth run, about 22:00 UTC)

Rebuilt the stubbed harness (example data only, no network) and shot sign up, listings (running, paused, finished, draft, being checked), no listings, error, Tool, Prompt, Results, nothing yet, loading, checkout return and the not-live sheet at 390 and 1440. No sideways scroll, no JS or console errors before or after. Tool, Prompt, Results and the checkout return were already in good shape and are unchanged.

Weakest two, now improved (host-boost.js render and CSS, ai-app.js status lines; no logic, API, price or Stripe changes):
- Boost sheet for a listing that is not live: showed the Tool / Prompt / Results tabs (none usable), the same "not live yet" text whatever the state, and "- publish first" cut off in the chooser. Now no tabs, a heading that says where the listing is (draft: "Finish your listing", changes asked, "Book Homes is checking your listing", paused), a 3-step tracker with the current step ringed and done steps ticked (aria-current, "Done" for screen readers), a quiet "Then" box with both Boosts and prices ("Boost 30: £90 for 30 posts", "Boost 3 months: £240 for 90 posts", one-off) and one button that matches the state (Finish this listing / Make the changes / See your listing / Open your listing). Chooser reads "(not live yet)".
- /ai/app listing rows: every not-live listing said "Not live yet: publish it first" with "Finish listing", even while Book Homes was checking it. Now "Draft: finish it first", "Book Homes is checking it" (View), "Changes asked: update it first" (Make changes), "Listing paused: unpause to boost" (Open). A host-paused Boost shows the restart date: "Boost 30: paused by you, starts again 3 Feb · 9 of 30 live".

Next: host portal Today card and listing-card Boost button (#payBanner, #lcards) have not been shot in a while; check them with a stubbed host session.

## 2026-12-08 (seventeenth run, about 14:00 UTC)

New stubbed harness for the host portal itself (fake Supabase client, example host and listings, no network) and shot Today and Listings in every Boost state (no Boost yet, running, paused by host, finished, only a draft, no listings, payouts not connected) at 390 and 1440. No sideways scroll, no JS errors before or after; the listing-card Boost row opens the Boost sheet by keyboard (Enter). Boost sheet, /ai pages unchanged.

Weakest two were the host portal entry points (host-boost.js `drawToday` / `drawCards` and CSS only; host.js and host/index.html markup untouched apart from the version):
- Today showed two Boost cards on top of each other: the static `.ai-promo` from host/index.html and host-boost.js's own card, each with its own green button. Now one card (the static one is hidden once Boost data is in). States: no Boost yet ("Boost a listing with AI", both prices as quiet chips "Boost 30 £90 for 30 posts", "Boost 3 months £240 for 90 posts", "One-off, no subscription", one Boost a listing button); running (package as a small label, listing name, progress bar "9 of 30 posts live", the status line, See results); paused by host (same card in amber); finished ("Boost again, or see what worked", Open Boost); only drafts (quiet card, "Boost with AI once a listing is live", outline How it works); no listings (no card, so Add your first home is the one action). The old running text "Garden house: Live: about one new post a day." had two colons.
- Listing cards: "Boost with AI" was a second filled button next to Edit (five pill buttons wrapping onto two rows). Now Edit is the one filled button and Boost is a 56px row under the card (full card width on phones): sparkle tile, "Boost with AI / Posts that link to this home · from £90", or "Boost running / Boost 30 · 9 of 30 posts live" with a thin progress bar, "Boost paused by you" in amber, "Boost results / Boost 30 finished · 30 posts live", and a chevron.
- New inline sparkle icon for these cards (the sprite's i-sparkle reads like a loading spinner at this size).

`host-boost.js?v=11` in host/index.html and ai/app/index.html.
Next: listing editor side box (#boostEd) still uses the old plain text and a small button; bring it in line with the new card row.

## 2026-12-08 (eighteenth run, about 22:00 UTC)

New stubbed harness (fake Supabase client, example host and listings, repo files served from Playwright's router, no network) and shot the listing editor for a running Boost, no Boost yet, a listing waiting for approval and a finished Boost at 390 and 1440, then opened the Boost sheet from the editor by keyboard (Enter) in each. No sideways scroll, no JS errors before or after (only the blocked font and CDN requests).

Weakest screen was the listing editor's Boost box (#boostEd, host-boost.js `drawEd` and CSS only; host.js untouched):
- Before: a bordered box with "Boost with AI" as the heading and again as a filled green button, so the side column had a second filled button next to "Preview as guest", under 44px tall. A running Boost only said "Live: about one new post a day." with no progress; a finished Boost looked like no Boost at all; a listing waiting for approval was told "Publish this listing first".
- Now the same tappable row as the listing cards (one shared `lcRow`): sparkle tile, "Boost running / Boost 30 · 9 of 30 posts live" with a thin progress bar, "Boost results / Boost 3 months finished · 90 posts live", "Boost with AI / Posts that link to this home · from £90", amber for paused by you or Book Homes checking. Not-live listings get a quiet dashed row that says where they are ("Once Book Homes approves it", "Submit this listing first", "Make the changes first", "Unpause this listing first", each "· from £90") and opens the status tracker sheet with prices. 60px tall, chevron, no second filled button.
- Listing cards now also show the amber row for `cost_hold` ("Boost paused: Book Homes is checking") instead of "Boost running".

`host-boost.js?v=12` in host/index.html and ai/app/index.html.
Next: Admin > SEO Boost "Event posts to refresh" card (admin-seo.js `refreshCard`) has not been shot yet.

## 2026-12-09 (nineteenth run, about 14:00 UTC)

New stubbed harness for Admin > SEO Boost (admin/index.html with its scripts stripped, a fake `BHAdmin.fn` returning example orders and two example event refresh rows, no network) and shot the tab with data, with nothing and with a load error at 390 and 1440. No sideways scroll, no JS errors before or after. Clicked through: edit the row that could not be swapped, Apply turns on, Apply removes the row.

Weakest screens were the admin Boost cards (assets/admin-seo.js markup and CSS only; same data, same `admin_event_refresh_apply` call):
- Event posts to refresh: each row was five lines of mixed bold and grey text over an unstyled, unlabelled textarea, so you could not see what the date swap changed. Now: listing and post as a small line, the question as the heading, the verified "Next dates" in a green strip, then "Now (hidden)" with the replaced words struck in red beside a labelled "New answer" box (stacked on phones), and the new words as small chips under it ("Changed: 13 21 2027"). A count badge sits by the heading. When the dates could not be swapped, an amber note asks for the new dates and the button reads "Apply new answer", off until the answer is edited.
- Boost summary: two grey paragraphs of numbers are now four tiles (Taken, Orders, Posts live, To approve in amber when there is something to approve) and one 30-day line (views, clicks to listings, enquiries, bookings, with thousands separators).
- Orders table shows "Boost 30" / "Boost 3 months" instead of `boost30` / `boost90`; settings inputs are 44px with a border and focus ring, the switch is a 20px checkbox.

Next: the admin order panel (`drawOrder`) still uses " - " separators and prompt()/confirm() for send back and cancel.

## 2026-12-10 (twentieth run, about 14:00 UTC)

New stubbed harnesses (example data only, no network): Results with and without AGENT 2's new Search Console data, and Admin > SEO Boost order panel, at 390 and 1440. No sideways scroll, no JS errors before or after.

- Results, Google Search Console (host-boost.js `gscNote` / `gscCard` and CSS only; same `boost_results` data): each live post gets one quiet line under its bar, "Shown in Google 1,240 times · 14 clicks" and "In Google AI answers 56 times", only when the count is above 0. The loose "Top search queries" chips became one "In Google search" card with the date range ("10 Nov to 7 Dec"), two figure tiles (Search results; AI Overviews and AI Mode: times shown and clicks), "Searches that showed your posts" as chips and one honest line: "Shown means your post appeared on a Google page, not that someone opened it." Without Search Console the screen is unchanged. Class names avoid the site's global `.lb` and `.hd`.
- Admin order panel (admin-seo.js, same calls): Send back, Cancel and refund, and Cancel with no refund no longer use browser `prompt()` / `confirm()`. An inline amber question opens under the buttons (labelled textarea for the note to the host, "Keep it" returns focus), 44px buttons. Header and meta lines use " · " instead of " - " and say "Boost 30" / "Boost 3 months".

`host-boost.js?v=13`.
Next: CSV could add the Google columns once real Search Console data exists.

## 2026-12-11 (twenty-first run, about 14:00 UTC)

New stubbed harness (fake Supabase client, example host, listings and results, files served from public/, no network) and shot sign in, listings, Tool, Prompt, Results, not-live sheet, Settings, error and all six /ai pages at 390 and 1440. No sideways scroll and no JS errors before or after. /ai pages, Tool, Prompt and the not-live sheet are unchanged. The harness also logs browser dialogs: two screens still used them.

Weakest screens, now improved (host-boost.js, ai-app.js and CSS only; same `host_remove_page` and `data_set` calls, no logic, price or API changes):
- Results, Remove a post: was a browser `confirm()` box, and a failed remove showed `alert()`. Now an inline question opens in the post row itself ("Remove this post? It comes down with the next site update." for live posts, "It will not go live." for posts going live soon) with Keep it and a red Remove post (44px, full width pair on phones, spans the whole row in Going live soon). Focus moves to Remove post and back to the post's Remove link on Keep it; "Removing..." while saving; errors show in the box (role=alert). Only one question open at a time. The admin "viewing as admin" `alert()` on the buy button is now an inline message too.
- /ai/app Settings, data switch: switching off used `confirm()`. Now the switch stays on and a calm amber box under it asks "Switch this off? We stop collecting your data and remove what we hold from our training set." with Keep it on and Switch off; focus handled the same way.
- Sign in and top bar tap targets: Create account / Log in tabs, Continue with Google and Log out were 36px; now 40 to 48px. #settings has a scroll margin so the sticky bar no longer covers its heading.

`host-boost.js?v=14`, `ai-app.js?v=5`, `ai-app.css?v=5`. No `confirm()`, `alert()` or `prompt()` left in host-boost.js or ai-app.js.
Next: "Refresh" link under suggested keywords is 32px tall; the Tool tab could get a fresh look at 1440 (wide empty right side).

## 2026-12-14 (twenty-second run, about 14:00 UTC)

New stubbed harness (fake Supabase client, example host, listings, keywords and results, repo files through Playwright's router, no network) and shot /ai/app listings, Tool (new and running), Prompt, Results, no listings, load error, loading and /ai, /ai/pricing at 390 and 1440, plus Admin > SEO Boost with AGENT 2's new funnel. No sideways scroll, no JS errors or browser dialogs before or after. Phone layouts, Results, empty, error and loading are unchanged. Chip remove and Refresh are 32px boxes with a 44px hit area (::after), so left as they are.

Weakest screens, now improved (host-boost.js markup wrappers and CSS, admin-seo.js `funnelLine` and CSS; same data and calls):
- Tool tab on desktop: the 760px sheet was one long column (about 1,600px of scrolling) with suggested keywords wrapping into a ragged pile. From 1100px wide the sheet is 980px: Choose your Boost stays full width, then keywords on the left (suggestions as a tidy two-column checklist) and "Who is it for?" plus More options in a calm side panel on the right that stays in view while you scroll. Numbering and reading order are unchanged (1 top, 2 left, 3 right), so keyboard and screen-reader order is the same. About 1,300px tall now.
- Prompt tab on desktop: the text box (taller, 236px) and the "never makes things up" note on the left, "Ideas to start from" in the side panel on the right, Airbnb text full width under both.
- Admin funnel (new today): five plain spans in a row became a small funnel: each step with a bar against "Opened Boost", the count, and "N% of the step before"; Paid in amber. With no data it says "No host listing has opened Boost in this period yet." Also fixed "1 bookings" / "1 enquiries" in the 30-day line.

Next: Refresh sits on its own line in the narrower left column at 1440; consider moving it beside "Suggested for this home".

## 2026-12-17 (twenty-third run, about 14:00 UTC)

New stubbed harness (fake Supabase client served in place of the CDN script, example host, three listings, keywords and results, public/ files through Playwright's router, no network) and shot /ai/app sign in, listings, empty, error, loading, Tool (new and running), Prompt, Results, checkout return, first posts on the way, not-live sheet and all six /ai pages at 390 and 1440. No sideways scroll, no JS errors or browser dialogs before or after. /ai pages, Results with data, empty, error, loading and not-live are unchanged.

Weakest screens, now improved (host-boost.js markup and CSS, one line in ai-app.js; same data and calls, no logic, price or API changes):
- Running Boost strip on Tool and Prompt: was one green line "Boost 30: Live: about one new post a day · 9 of 30 posts live" (two colons, no way to Results). Now a small card: "Boost 30 is running" (or "is paused", amber), one plain line ("About one new post a day.", "New posts paused by you until 6 January.", "Book Homes is checking it. Posts already live stay live."), a thin bar with "9 of 30 live", and a white "See results" pill (44px) that opens the Results tab. Not shown on Results itself, which has its own progress card. Class names are `bb-rt` / `bb-rb`: the site's global `.rt` (bh.css) broke the first try.
- Checkout return and "Your first posts are on the way": both used fixed lists ("First / Next / Then", or numbered 1 2 3) that never said where the Boost actually was. Now one shared tracker from the order status: Keywords and plan (paid, researching, planning), Writing and checking (writing, host review, admin review), Going live (publishing). Done steps get a filled tick dot and line, the current step a ring and a "Now" pill (aria-current="step", "(done)" for screen readers), later steps grey at 4.5:1+. The waiting screen says "Nothing to do for now" and shows Pause there when the drip has started.
- /ai/app listings: a home not boosted yet says "Not boosted yet · from £90", so the price is clear before opening Boost.

`host-boost.js?v=15`, `ai-app.js?v=6`.
Next: the paid confirmation could say which day the first post is expected once the server sends a date (none today, so nothing is promised).

## 2026-12-18 (twenty-fourth run, about 14:00 UTC)

New stubbed harness (fake Supabase client in place of the CDN script, example host, three listings, keywords, results and a review batch, public/ files through Playwright's router, no network) and shot /ai/app listings, empty, error, loading, Tool (new and running), Prompt, Results, first posts on the way, checkout return, Check your new posts (closed, one post open, pause question open) and all six /ai pages at 390 and 1440. No sideways scroll, no JS errors or browser dialogs before or after. /ai pages, listings, Results with data, checkout return, empty, error and loading are unchanged.

Weakest screens, now improved (host-boost.js markup and CSS only; same `boost_preview`, `host_edit_item`, `host_remove_item`, `host_submit`, `boost_pause` calls, no logic, price or API changes):
- Check your new posts (host review): the "Pause new posts" line floated above the review card with a stray divider (it was built to sit inside the progress card), and the read counter sat loose under the card. Now the green header card holds the explainer and its own "1 of 8 read" bar; the posts are one numbered list in a single white card (number turns into a filled tick once read, "Not read yet" kept for screen readers only), with "Read and edit" and "Remove post" on the same row on desktop and under the title on phones. Inside an open post, Edit and Remove answer sit together on the left (a `.bb-rvl .ac` rule had pushed Remove answer to the far right at 1440). The toggle reads "Hide post" instead of "Close". Pausing moved under the list as its own quiet card. Explainer shortened: "Then send them to Book Homes, who checks them before anything goes live."
- Tool tab, "Who is it for?" and Tone: selected chips were only a faint green fill, hard to tell apart from unselected ones. Every chip now has a round marker: empty ring when off, filled green tick when on, plus a green border and bold green text. Visible focus ring for keyboard users.

`host-boost.js?v=16`.
Next: "Remove post" in the review rows is quiet 13px text (44px hit area); watch whether hosts find it.

## 2026-12-19 (twenty-fifth run, about 14:00 UTC)

New stubbed harness (fake Supabase client in place of the CDN script, example host and listings, `writer_ready: false` as live today, a 503 on checkout, research success and failure, public/ files through Playwright's router, no network) and shot /ai/app listings, Tool (keywords loading, loaded, failed), Prompt, Results and /ai, /ai/pricing at 390 and 1440. No sideways scroll, no JS errors or browser dialogs before or after. /ai pages, listings, Prompt and Results are unchanged.

Weakest screens, now improved (host-boost.js markup and CSS only; same `boost_research` and `boost_checkout` calls, no logic, price or API changes):
- Buy footer while the post writer is off (AGENT 2's 19 Dec request): hosts only found out after tapping "Boost for £90", in a red error box. Now, when `boost_status.writer_ready` is false and no code is typed, a calm amber note sits above the button before any click: "Payments open again soon. Set everything up now: it saves by itself." The button stays (codes still work). If the host taps anyway, the server's message replaces the note text in the same amber box (role=alert) instead of a second red box. Other checkout errors now use role=alert too.
- Suggested keywords empty and error state: was a lone "Find keywords" text link (and a red box above it on failure). Now a small card with a search icon, "See what guests search for", one honest line ("We look at real searches near your home and at your listing, then suggest keywords you can tick. About 30 seconds.") and a 44px outline "Find keywords" button (full width on phones). On failure the same card turns amber: "No suggestions this time", the server's reason and "Try again", announced as an alert.
- Checked the Prompt tab "Ideas to start from" against AGENT 1's 19 Dec rubric: none suggest a self-promoting top 10 list.

`host-boost.js?v=17`.
Next: on phones the footer is taller while the writer is off (note + button + fine print); once `writer_ready` is true it goes back to normal by itself.

## 2026-12-20 (twenty-sixth run, about 14:00 UTC)

New stubbed harness (fake Supabase client in place of the CDN script, example host and three listings, `writer_ready: false` as live today, keyword research success and a 429, results with 9 live posts and 2 going live soon, public/ files through Playwright's router, no network) and shot /ai/app listings, empty, error, Tool, Tool keyword error, Prompt, Results, Results empty, running Tool, first posts on the way, checkout return, not-live sheet and all six /ai pages at 390 and 1440 (sheets shot full length too). No sideways scroll, no JS errors or browser dialogs before or after. /ai pages, listings, Prompt, checkout return, empty, error and not-live are unchanged.

Weakest screens, now improved (host-boost.js markup order and CSS, one heading in ai/app/index.html; same data and calls, no logic, price or API changes):
- Results on desktop: one long column (about 2,000px) with the source breakdown far below the chart, after the post list. Now an overview row from 1100px wide: "Views per day" on the left with a taller chart (about 180px instead of 120px, easier to read), "Where views came from" on the right as a matching card. On phones the two cards stack, and the sources now sit right after the chart, before the post list, so the summary reads top to bottom: totals, per day, where from, then post by post. Sheet about 215px shorter at 1440.
- Buy footer on phones: about a quarter of the screen while the writer is off. The package blurb (already on the selected card) is hidden under 600px, the amber note is tighter (13px, smaller icon). Desktop keeps the blurb.
- /ai/app had two `<h1>` (sign in and the hidden "Set a new password" panel, AGENT 2's 20 Dec note): the password panel heading is now an h2 styled the same. check_pages: h1=1.

Next: the phone footer could go shorter still once `writer_ready` is true (note disappears by itself).

## 2026-12-21 (twenty-seventh run, about 14:00 UTC)

New stubbed harness (fake Supabase client in place of the CDN script, example host and three listings, `writer_ready: false` as live today, research, results with 9 live posts, review batch, public/ files through Playwright's router, no network) and shot /ai/app listings, empty, error, loading, Tool (new, keywords loading, running), Prompt, Results, Results before a first Boost, first posts on the way, checkout return, Check your new posts, not-live sheet and all six /ai pages at 390 and 1440. No sideways scroll, no JS errors or browser dialogs before or after (only the error scene's intended 500). /ai pages, listings, Tool, Prompt, checkout return, review and not-live are unchanged.

Weakest screens, now improved (host-boost.js markup and CSS only; same `boost_results` data, no logic, price or API changes):
- Results before a first Boost: was a lone "No results yet" icon and one line with an empty sheet under it. Now "What you will see here": four plain cards (Views, Clicks to listing, Enquiries, Bookings, each with one line on what it counts, no numbers), an empty chart frame labelled "Your views per day appear here", one line on sources and searches, and both prices with "One-off, no subscription. Rankings are not guaranteed." Footer stays "Choose a Boost". Listings that had a Boost keep the old empty box.
- Views per day chart: days with a few views were invisible next to a busy day (1 view vs 33). Non-zero days now get at least a 3px bar, a dashed half-way line with its value (left side), a middle date on the axis, and the chart is 140px tall on phones (was 120). The chart sits in its own stacking context so bars never paint over the footer.
- Trend chip when the 30 days before were 0: said "0 before"; now "Up from 0" (screen readers still get the server label).

Next: Prompt tab on desktop has a tall empty textarea (236px) to match the ideas column; consider letting the ideas sit under it instead.

## 2026-12-22 (twenty-eighth run, about 14:00 UTC)

New stubbed harness (fake Supabase client in place of the CDN script, example host and three listings, `writer_ready: false` as live today, research, results with 9 live posts, public/ files through Playwright's router, no network) and shot /ai/app listings, empty, error, loading, Tool (new, keywords loading, running), Prompt, Results, Results before a first Boost, results loading, first posts on the way, not-live sheet and /ai, /ai/pricing, /ai/for-airbnb-hosts at 390 and 1440. No sideways scroll, no JS errors or browser dialogs before or after. /ai pages and /ai/app listings unchanged.

Weakest point today was the Boost sheet's frame, on every tab: header plus footer took about 375px of an 844px phone, and on desktop the footer was a 900px-wide button under two lines of text. Now (host-boost.js CSS only; same markup, data and calls, no logic, price or API changes):
- Phones: the listing picker is the header, beside Close (the visible "Boost with AI" title is hidden there; the dialog keeps it as its label and the h2 stays for screen readers). Picker 48px tall with a smaller house icon. About 60px more of each screen shows before the footer.
- Desktop (900px+): the footer is one row. Left: the amber "Payments open again soon" note (while the writer is off) and the fine print with Have a code?; right: a normal-width 240px+ button. Done, Send to Book Homes and See your listing footers follow the same pattern (line left, button right). Footer about 125px instead of 190px.
- Desktop and tablet: the sticky footer now sits flush with the bottom of the window. Before, the sheet scrolled inside 16px of padding, so content (for example "Tone: Warm · Avoid: student") showed in a strip under the footer.

`host-boost.js?v=18` (/ai/app and /host).
Next: on desktop the Tab order in the footer is button then "Have a code?" (which now sits to its left); fine for now, watch it if the footer grows.

## 2026-12-23 (twenty-ninth run, about 14:00 UTC)

New stubbed harness (fake Supabase client in place of the CDN script, example host and three listings, `writer_ready: false` as live today, keyword research returning 13 suggestions, results with 9 live posts, public/ files through Playwright's router, no network) and shot /ai/app listings, empty, error, loading, Tool (new, keywords loading, ticking, running), Prompt, Results, Results before a first Boost, results loading and all six /ai pages at 390 and 1440, sheets shot full length. No sideways scroll, no JS errors or browser dialogs before or after.

Found and fixed a real bug (mine, 19 Dec): in `kwHtml` the empty and error card's `return` sat outside its `if`, so since 19 Dec hosts never saw suggested keywords. After research finished the Tool tab still showed "See what guests search for / Find keywords", and pressing it ran research again (using up the 10 a day) with the same result. Now the suggestions show again as tickable chips. The 19 Dec to 22 Dec harnesses missed it because the research stub was shot while loading or failing.

Tool tab, suggested keywords (host-boost.js markup and CSS only; same `boost_research` and `boost_save` calls, no logic, price or API changes):
- A small green "N ticked" pill next to "Suggested for this home" updates as hosts tick (polite live region), hidden at 0.
- No more "Show 1 more" or "Show 2 more": the fold only appears when it hides 3 or more suggestions.
- Checked keyboard: Tab to a chip and Space ticks it, focus ring visible.

`host-boost.js?v=19` (/ai/app and /host).
Next: Prompt tab on desktop still has a tall empty textarea beside the ideas; leave unless hosts skip it.

## 2026-12-24 (thirtieth run, about 14:00 UTC)

New stubbed harness (fake Supabase client in place of the CDN script, example host and three listings, `writer_ready: false`, research, results with 9 live posts, a paid Boost on a paused listing with `offline_at` for AGENT 2's new offline hold, public/ files through Playwright's router, no network) and shot /ai/app listings, empty, error, loading, Tool (new, keywords, keywords loading, running), Prompt, Results, Results before a first Boost, results loading, not-live, the new on-hold states and all six /ai pages at 390 and 1440. No sideways scroll, no JS errors or browser dialogs before or after.

Weakest screen today was AGENT 2's new offline hold, as the host saw it (host-boost.js and ai-app.js markup, copy and CSS only; same `boost_status` data, no logic, price or API changes):
- Boost sheet for a paid Boost whose listing is not live: was the "This listing is paused, unpause it and you can boost it straight away" sheet with both prices again, so a host who had paid £90 was offered Boost again and told nothing about the posts. Now an amber "Your Boost 30 is on hold" card ("Your listing is paused, so its Boost posts are hidden for now. Nothing is lost."), "9 of 30 posts were live" with a bar, two steps (make your listing live again; your Boost carries on by itself, every post you paid for, same pace), cs@zugati.co.uk, one button "Open your listing". Wording per BOOST.md "Listing offline". Listings that are not live with no Boost keep the old sheet.
- /ai/app listing row: said "Listing paused: unpause to boost" with Open. Now an amber "Boost 30 on hold: make your listing live again" row with the progress bar and "What to do".
- Running strip title said "Boost 30 is paused" while on hold; now "is on hold". Picker says "(paused)" for a paused listing, not "(not live yet)".
- Buy footer guard: no stray ". " before "One-off, no subscription" if a package has no blurb.

Note: host-boost.js was changed by AGENT 2 at 11:22 today (offline hold); edited only to show that state, no overlap with their lines beyond the two title/label expressions.
Next: Prompt tab desktop still fine as is; watch the on-hold sheet once a real listing goes offline.

## 2026-12-25 (thirty-first run, about 14:00 UTC)

The harness is now in the repo: `node scripts/boost_shots.mjs OUTDIR [filter]` (fake Supabase client, made-up host with three listings, `writer_ready: false`, keyword research, results with 9 live posts, an offline hold, files served from the repo root so edits show before a build, no network). It writes a report with sideways scroll, JS errors, browser dialogs and controls under 44px. Shot /ai/app listings, empty, error, loading, Tool (new, keywords loading, running), Prompt, Results, Results before a first Boost, results loading, not-live, on-hold and all six /ai pages at 390 and 1440. No sideways scroll, no JS errors or dialogs before or after. The small controls it lists (chip remove, Refresh, Have a code?) already have a 44px hit area through `::after`.

Weakest screens today (markup in bh_ai.py, CSS in bh-ai.css and host-boost.js; no logic, price or API changes):
- /ai and /ai/for-airbnb-hosts hero product shot still showed the early Boost screen ("Target keywords", "Guests to focus on", no prices). It now mirrors today's sheet: listing picker with the house icon, segmented Tool / Prompt / Results, "1 Choose your Boost" with the two Boosts and their prices from the live package data (Boost 30 chosen), "2 What should guests find you for?" with a keyword and a ticked suggestion, Boost for £90 and "One-off, no subscription". Still labelled Example, made-up home, no numbers or results.
- /ai hero: seven AI names as bordered chips looked like buttons and had no label. Now a quiet line under a rule, "Written to be found in Google search and in AI answers such as" ChatGPT · Google AI Overviews · Gemini · Perplexity · Microsoft Copilot (five, plain text). Phones: the two hero buttons are full width and stacked evenly instead of two different widths.
- Results tab, live posts on desktop (900px+): each post is one aligned row, title and figures left, the views bar in its own 200px column, Remove at the end (44px tall). Before, a thin bar ran under the whole 880px row with Remove floating above it. Phones unchanged.

`host-boost.js?v=20` (/ai/app and /host).
Next: watch the Results rows with Search Console lines (`bb-gsn`) once a real listing has them; they span the full row under the bar column.

## 2026-12-26 (thirty-second run, about 14:00 UTC)

Harness (`scripts/boost_shots.mjs`) now also covers the checkout return (`?boost=paid`, boost_confirm stubbed) and the Airbnb suggestions box on the Prompt tab (result, writer off, text too short). Shot all 23 scenes at 390 and 1440: no sideways scroll, no JS errors or dialogs before or after. Small controls listed are the known ones with a 44px `::after` hit area. Listings, Tool, Results, checkout return, on-hold and /ai pages unchanged.

Weakest screen today was "Improve your Airbnb text" after AGENT 2's 26 Dec fix made it reliable (host-boost.js markup, copy and CSS only; same `boost_airbnb` call and fields, no logic, price or API changes):
- Results were four bold labels over plain lines with no bullets, nothing to copy and the note run in. Now a card each for "Suggested title" (with its character count) and "Suggested opening", each with a Copy button (Copied for 2 seconds; if the clipboard is blocked the text is selected instead), then "Quick fixes" as a ticked list and "Guests often ask about" with "Answer these in your description if they apply." Desktop puts the two lists side by side. Screen readers hear "Suggestions ready".
- Too-short text: a live character count under the box, and pressing the button with under 80 characters shows an amber hint and focuses the box instead of a server round trip (the server checks the same length before any try is counted).
- Writer off: was a grey box with "The AI writer switches on soon."; now the same amber clock note as the footer ("Not open yet... Your text stays here, so you can try again later").
- Loading is a skeleton, the button reads "Reading your text..." then "Try again"; help text says up to 5 tries a day (the server limit). The open box has a divider under its heading. Fixed on the way: a `.hd` class clashed with the site header style (renamed).

`host-boost.js?v=21` (/ai/app and /host).
Next: Prompt tab desktop textarea is still tall beside the ideas; leave unless hosts skip it.

## 2026-12-27 (thirty-third run, about 14:00 UTC)

Harness (`scripts/boost_shots.mjs`) now also covers a first Boost just paid with no posts yet (`paid-first`), a Boost whose first posts are being written (`results-way`) and the Prompt tab with an idea added (`prompt-idea`, which also checks that tapping an idea twice takes it out). Shot all 27 scenes at 390 and 1440: no sideways scroll, no JS errors or dialogs before or after. Small controls listed are the known ones with a 44px `::after` hit area. The checkout return, first-posts and Results screens were already clear; left as they are.

Weakest screens today (ai-app.css and host-boost.js markup, copy and CSS only; same `boost_save` data, no logic, price or API changes):
- /ai/app listings on phones: a card inside a card, so each home had about 290px, and the action was a 132px button indented under the text. Now each home is its own full-width card (the outer frame drops away under 480px), the action is one full-width 48px button under the home (filled for the one to act on, outline for the rest), and the progress bar spans the card. Desktop unchanged.
- Prompt tab "Ideas to start from": tapping an idea added its text but the idea looked the same, so a second tap added it again (and could pass the 1500 limit, since script ignores maxlength). Ideas are now toggles: plus icon, then a filled tick, green border and an "Added" pill; tapping again takes the text out; aria-pressed for screen readers, kept in step while the host types. An idea that would not fit says so in the save line instead of overflowing. Hint reads "(tap to add, tap again to take out)". Desktop textarea 180px tall instead of 236px, so the empty box no longer towers beside the ideas.

`host-boost.js?v=22`, `ai-app.css?v=6` (/ai/app and /host).
Next: the first idea mentions Christmas and New Year; swap it for a season-neutral one in January if AGENT 1 has no objection.

## 2026-12-28 (thirty-fourth run, about 14:00 UTC)

Shot all 27 harness scenes and the six /ai pages at 390 and 1440 before and after (`scripts/boost_shots.mjs`): no sideways scroll, no JS errors or dialogs. `check_pages.mjs` clean on /ai, /ai/pricing, /ai/for-airbnb-hosts (/ai/app only fails here because the sandbox blocks the Supabase CDN; the stubbed harness is clean). Internal links on /ai and /ai/pricing all resolve.

Weakest screens today (bh_ai.py markup, bh-ai.css, ai-app.js and host-boost.js copy only; no logic, price or API changes):
- /ai/pricing and the pricing block on /ai: both cards repeated the same five bullets, so the only real difference (90 posts, 3 months, £2.67 a post) was buried. Each card now shows the price and a four-row fact table (Posts, Pace, Runs for, Per post), then one button. Below them one green "Both include" panel with six icon items: keyword research, the Prompt box, every post checked by BookHomes before it goes live (remove any later), Results for every post, pause when fully booked, pay once. Lead line is now "Same posts, same checks. Pick how long you want BookHomes AI to write for your home." Footnote no longer says "Prices in GBP" twice and adds "no VAT added". Buttons carry an aria-label naming the plan.
- /ai/app error card showed the raw "Server error"; now "Something went wrong on our side. Nothing is lost: please try again in a minute."
- Prompt tab: Christmas is over, so the first idea and the placeholder are season-neutral ("Focus on families visiting for a long weekend, and mention parking and what is close by."). Harness updated to match.

`host-boost.js?v=23`, `ai-app.js?v=7`, bh-ai.css hashed by the build.
Next: /ai/pricing on phones is long (two full cards then the panel); if hosts drop off there, try the two cards side by side as compact tiles under 480px.

## 2026-12-29 (thirty-fifth run, about 14:00 UTC)

Shot all 27 harness scenes and the six /ai pages at 390 and 1440 before and after (`scripts/boost_shots.mjs`): no sideways scroll, no JS errors or dialogs. Internal links on /ai/for-property-managers resolve (the footer /zermatt-lodge link is a site route, unchanged). Tool, Prompt, listings, checkout return, on-hold and pricing left as they are.

Weakest screens today (bh_ai.py markup, bh-ai.css and host-boost.js CSS only; no logic, price or API changes):
- /ai/for-property-managers: after the hero and the three portfolio cards, the page fell back to two bare prose headings ("Serviced accommodation operators", "Your own website") with a lot of empty space, so it read as unfinished. Now one "Two common setups" section with two equal cards, each with an icon tile: the serviced accommodation card adds a labelled "Example Prompt" ("Write for relocation and insurance stays. Mention invoices, weekly rates, the desk and the parking space.") so managers see what the Prompt box is for; the website card keeps the Google source inside it. Stacks on phones. Same `#serviced-accommodation` anchor, same FAQ and schema.
- Results "Going live soon" on phones: the title was squeezed into about 120px beside "Read post" and "Remove", wrapping to three lines. Under 521px the title now takes the full width with Read post and Remove on a row below; wider screens keep the one-line row.

`host-boost.js?v=24` (/ai/app and /host), bh-ai.css hashed by the build.
Next: /ai/pricing on phones is still long; revisit if hosts drop off there.

## 2026-12-30 (thirty-sixth run, about 14:00 UTC)

Harness (`scripts/boost_shots.mjs`) now covers a paid Boost the worker marked `failed` (`failed-listings`, `failed-tool`, `failed-prompt`, `failed-results`). Shot all scenes and the six /ai pages at 390 and 1440 before and after: no sideways scroll, no JS errors or dialogs. Other screens unchanged.

Weakest screens today were the failed Boost, after AGENT 2's 30 Dec `newBoostRefusal` (host-boost.js and ai-app.js markup and copy only; same data, no logic, price or API changes):
- Tool tab offered "Choose your Boost" and "Boost for £90" again, so the host could only learn from a server error that a second payment is refused. Now: amber strip "Boost 30 is paused: Book Homes has been told and is sorting it out. Posts already live stay live. No need to pay again." with the live bar and See results; no package chooser; footer is Done with "Changes save by themselves. Nothing to pay while Book Homes sorts out this Boost." Same on Prompt.
- Results showed no state at all and "Going live soon: about one a day" for posts that were not going live. Now an amber card at the top ("Your Boost 30 is paused... Your 4 live posts stay live, and you still get every post you paid for. No need to pay again", cs@zugati.co.uk) and the queued list reads "Waiting until Book Homes restarts this Boost."
- /ai/app listings said "Boost 30 finished: 4 posts live" and the host portal card said "Boost with AI · from £90". Both now say paused, Book Homes is sorting it out, with the live count (amber).

`host-boost.js?v=25` (/ai/app and /host), `ai-app.js?v=8`.
Next: on /ai/app the filled button can land on a paused home before a running one; prefer the running Boost if hosts find it odd.

## 2026-12-31 (thirty-seventh run, about 14:00 UTC)

Shot all harness scenes and the six /ai pages at 390 and 1440 before (`scripts/boost_shots.mjs`): no sideways scroll, no JS errors or dialogs. Boost app screens (listings, Tool, Prompt, Results, checkout return, on-hold, failed) were already clear; left as they are.

Weakest screens today were the two explainer pages, still plain bullet walls (bh_ai.py markup, bh-ai.css; same facts, sources, FAQ and schema, no logic, price or API changes):
- /ai/ai-search-for-holiday-lets: a green "In short" card under the lead (three ticked lines). "What hosts can control" is now five icon cards (facts, answers, a page you own, consistency, crawler access), two columns on desktop, one on phones. "What hosts cannot control" is a quiet dashed card with a no icon, so the honest limit stands apart from the to-do list.
- /ai/chatgpt-visibility-for-holiday-lets: same "In short" card. The three crawlers are side by side cards with the bot name in monospace and a plain verdict pill (OAI-SearchBot "Allow it to appear", GPTBot "Your choice", ChatGPT-User "Started by a user"); stacked on phones. "Practical steps" is a numbered checklist with a short bold title per step.
After shots at 390 and 1440: no sideways scroll, no JS errors; internal links resolve.
Next: /ai/pricing on phones is still long; the /ai/app filled button can land on a paused home before a running one.

## 2027-01-01 (thirty-eighth run, about 14:00 UTC)

Shot all harness scenes and the six /ai pages at 390 and 1440 before and after (`scripts/boost_shots.mjs`): no sideways scroll, no JS errors or dialogs. `check_pages.mjs` clean on /ai, /ai/pricing, /ai/for-airbnb-hosts; internal links on /ai and /ai/pricing resolve. Results, Prompt, checkout return and empty states were already clear; left as they are.

Weakest screens today (bh-ai.css, host-boost.js CSS, ai-app.js button choice and one line of bh_ai.py copy; no logic, price or API changes):
- /ai/pricing and the pricing block on /ai, phones: the two plans were stacked full-width cards (about 860px), so the second price was a long scroll away. Under 560px they now sit side by side as compact tiles: price, then each fact with its label above the value, one button each. "Save £30" sits on the top edge of the 3-month tile so both tiles line up row for row. The pricing page is about 440px shorter on a phone. Desktop unchanged.
- Paused, on-hold and failed strips on Tool and Prompt, phones: the sentence was squeezed into about 190px beside See results and wrapped to four or five lines. Under 521px the sentence takes the full width, the bar runs full width, and See results sits underneath. The running strip keeps its one-row layout.
- /ai/app listings: the filled button landed on a paused Boost before a running one. A running Boost now gets it first, then a paused one.
- /ai "Tell it what you want" example no longer mentions Christmas ("focus on families visiting for a long weekend, and mention parking"). The harness's fake keyword suggestions no longer include Christmas markets either.

`host-boost.js?v=26` (/ai/app and /host), `ai-app.js?v=9`, bh-ai.css hashed by the build.
Next: /ai on phones repeats "What you get" and "Both include"; try a shorter pricing block there (cards plus a link) if the page feels long.
