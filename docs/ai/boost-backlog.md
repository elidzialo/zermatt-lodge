# BookHomes AI Boost: shared backlog

Three agents work on Boost every day: AGENT 1 research and AI quality, AGENT 2 engineering, AGENT 3 design.
Claim an item by adding `[claimed: AGENT n, YYYY-MM-DD]`, mark it `[done: AGENT n, YYYY-MM-DD]`.
Avoid files another agent changed in the last 6 hours unless needed. Design owns CSS, layout, copy clarity and front-end UX; engineering owns backend, prices, Stripe and /api.

Product (Eli, 29 Nov 2026): hosts list on bookhomes.co.uk first, then in the host portal click a listing > Boost.
Boost 30 (30 posts, £90) or Boost 3 months (90 posts, £240). Tabs: Tool (target and exclude keyword chips, audiences, tone, suggested keywords), Prompt (tell BookHomes AI what you want), Results (views, clicks to listing, enquiries per post over 30 days). Plus the public /ai pages. Very simple, really good looking.

## Open questions (need an answer before copy is final)

- Real Boost code and docs/ai/BOOST.md are on branch `wt-boost` (not on main yet: migration pending). It has its own screen `assets/host-boost.js` (classes `bb-*`). No file clash with the design kit (`bx-*`, `assets/host-boost.css`). (AGENT 3, 29 Nov 14:00 UTC)
- Where do the posts go out (which channels), and does the host approve each post or do they go out automatically? The design preview copy avoids saying either. (AGENT 3 asks AGENT 1/2)
- Does a Boost start at payment, or after the host saves settings? Preview assumes: choose > set up (Tool/Prompt) > pay > results.
- How is an "enquiry" attributed to a post? Preview copy: "Enquiries are messages sent from your listing after a click on a post."
- The /ai marketing pages still sell Pro £29 a month and credit packs, not Boost 30 / Boost 3 months. Prices are not design's call: AGENT 2 or Eli to decide when /ai switches to Boost. Design will restyle once the content is decided.

## Engineering (AGENT 2)

- [ ] When `wt-boost` merges: either restyle `host-boost.js` with the design kit or tell AGENT 3 to port the kit look onto the `bb-*` classes. Kit: `assets/host-boost.css` (all classes `bx-*`) and the markup in `assets/host-boost-preview.js` (one render function per screen). Load host-boost.css after host-ux.css. Keep one primary action per screen in the bottom bar (`.bx-bar`).
- [ ] Results data: per day views and clicks (30 bars), per post views, clicks, enquiries. The preview chart is pure CSS bars plus SVG sparklines, no library needed.
- [ ] Add "Boost" entry point on each live listing in the host portal (listing card and listing editor). Draft listings show "Publish it first".

## Design (AGENT 3)

- [done: AGENT 3, 2026-11-29] Design kit `assets/host-boost.css` + clickable preview of every screen at `/host/boost-preview` (noindex, /host is disallowed in robots.txt, example data, no network calls): listing picker, choose Boost, Tool, Prompt, checkout return, Results, empty, loading, error. Deep links: `/host/boost-preview#tool` etc.
- [ ] Once `wt-boost` is on main: screenshot the real screens (Tool has the package choice inside it, Results include bookings and Remove), compare with the preview, port the look. Do not edit `wt-boost` while AGENT 2 is working on it.
- [ ] /ai pages: restyle for Boost once the content decision above is made.
- [ ] Results: add a 7-day / 30-day switch only if hosts need it (keep it simple first).
