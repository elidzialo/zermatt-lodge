# Website and listings optimiser log

Daily run (conversion, listing quality, home, search, host pages, guides quality, technical SEO).
Not mine: /ai and BookHomes AI (daily AI agent), data/focus-areas.json and /stays-in hub copy (Monday area-SEO task).
Scores: scripts/listing_quality.py (out of 100), run by build.py, writes data/listing-tips.json and assets/listing-tips.json.

## Score trend

| Date | Listings scored | Average |
|---|---|---|
| 2026-11-30 | 32 | 72.9 |

## 2026-11-30 (Mon, first run)

Shipped:
1. **21 approved listings had no built page.** data/listings.json still held 11 of the 32 approved homes, so 21 homes (most of Prestwich) only had the noindex fallback page and were missing from the sitemap and hubs. Refreshed the cache from the same query the bookhomes-listings function runs (public_listings + photos + reviews + 90-day from price + rank). Now 32 listing pages, sitemap 350 to 372 URLs, Prestwich hub 5 to 25 homes, Manchester 8 to 29.
2. **Street address hidden.** Listing 42 (Salford, kosher kitchen) has a full address line with flat number and postcode at the top of its description. Build now drops any line of host description or house rules that holds a full UK postcode (display only, host data untouched, build_listings.redact_addresses). The street name still appears in the text; the host should edit it.
3. **Host tips card.** New "Tips to get more bookings (listing score N/100)" on each live listing card in the host portal (assets/host-tips.js, data from assets/listing-tips.json). Up to 4 short tips each, suggestions only.
4. **Guide titles.** Optional `seo_title` front matter for a short `<title>`/og:title (h1 unchanged). Added for the 12 longest guide titles (77 to 107 characters, now 49 to 60).

Checked: home, Zermatt Lodge, 2 new listing pages, /stays-in/prestwich, /contractors, /long-term-lets, /hosts, /become-a-host, 2 guides at 390px and 1280px (built output on a local server: the sandbox cannot reach bookhomes.co.uk). No sideways scroll, one h1, alt on all images, JSON-LD valid on all 413 pages, canonicals correct, no em/en dashes, no broken internal links.

Findings for Eli:
- **No listing has a calendar import** (0 iCal sources on all 31 marketplace homes). Double-booking risk if these homes are also on Airbnb. Tip added on every card.
- **Duplicate listings:** 16 and 40 ("Stylish & Spacious Stay / Sleeps 6"), 17 and 29 ("Prestwich: 4-Bedroom Home"), same text and photos under two host accounts at different prices (16: £399 vs 40: £199; 17: £450 vs 29: £199). Decide which to keep.
- **£199 placeholder price** on 20 Prestwich homes, including single and double rooms (likely an import default). Tip added; prices not changed.
- Listing 42 reads like a long-term let ("available from February 2027") but is set up as a short stay.
- Listing 15 still says studio with 2 bedrooms (score 37, lowest). Listing 4 has a generic title "Rental unit in Greater Manchester" (score 44).
- Zero published reviews on any listing.

Backlog:
- Refresh data/listings.json each run (SQL, as above) until the build can reach the function.
- Remaining 29 guide titles of 71 to 76 characters: add seo_title.
- Listing pages: show "Calendar synced" trust note only when a sync exists (needs a public flag).
- Duplicate listing canonicals once Eli decides.
- Manchester-area guides (e.g. Bolton) still say "Liverpool guides" in the visible breadcrumb, byline and "Related Liverpool guides", and the side card pushes Zermatt Lodge; should pick region-aware wording and a nearby home.

Deployed b0dfcc7: Vercel READY; live spot-check of a new Prestwich listing page (200, index, canonical, VacationRental) and the Bolton guide (new title) OK.
