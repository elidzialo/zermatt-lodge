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
