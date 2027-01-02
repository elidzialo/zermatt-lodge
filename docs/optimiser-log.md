# Website and listings optimiser log

Daily run (conversion, listing quality, home, search, host pages, guides quality, technical SEO).
Not mine: /ai and BookHomes AI (daily AI agent), data/focus-areas.json and /stays-in hub copy (Monday area-SEO task).
Scores: scripts/listing_quality.py (out of 100), run by build.py, writes data/listing-tips.json and assets/listing-tips.json.

## Score trend

| Date | Listings scored | Average |
|---|---|---|
| 2026-11-30 | 32 | 72.9 |
| 2026-12-01 | 32 | 72.9 |
| 2026-12-02 | 32 | 72.9 |
| 2026-12-03 | 32 | 72.9 |
| 2026-12-04 | 32 | 72.9 |
| 2026-12-05 | 32 | 72.9 |
| 2026-12-06 | 32 | 72.9 |
| 2026-12-08 | 33 | 72.4 (new Halifax home scores 56; the other 32 unchanged) |
| 2026-12-12 | 33 | 72.4 |
| 2026-12-15 | 33 | 72.4 |
| 2026-12-22 | 34 | 72.1 (new London home scores 64; the other 33 unchanged) |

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

## 2026-12-01 (Tue)

Data: no listing edits or approvals since 29 Nov, so data/listings.json is current (32 homes, average score 72.9). Last 14 days: 312 pageviews from 80 visitors, 66 listing views, 14 reserve clicks (11 on Zermatt Lodge), 4 bookings created, all now status cancelled, 1 crew enquiry, 1 message thread. Search events carried no detail, so search drop-off could not be read.

Shipped:
1. **Greater Manchester guides now sell Manchester homes.** 53 guides about Manchester, Prestwich, Salford, Bury, Bolton, Stockport and nearby showed a Zermatt Lodge photo as the hero, a "Need a place to stay in Liverpool?" banner, a Zermatt booking card and phone bar, and "Liverpool guides" labels. They now show a photo and card of a nearby home (top-ranked whole homes in the area hub with listing score 60+, rotated by slug; kosher topics get a kosher-friendly home), a "Need a place to stay in Prestwich/Salford/Manchester?" banner and phone bar linking to the area hub, and "Manchester guides" labels. Host and AI-search guides (26) get neutral labels and a "List your home" banner and bar instead of the Zermatt booking ask. Liverpool guides unchanged. Code: build.py guide_region/gm_pick/regionalise; front matter `region:` overrides.
2. **Zermatt Lodge privacy.** Removed "about 15 minutes from the city centre by train" from the guide side card on every Liverpool guide (a travel time that helps locate the house). Now "A spacious 4-bedroom house in Liverpool for families, groups and work stays".
3. **Search analytics.** The search event now records the place typed, nights, flexible mode, guest count, pets, active filters and the number of homes shown (no personal data), sent once results render (assets/stays.js trackSearch). Next runs can see zero-result searches.
4. **Guide titles.** seo_title added for the 34 longest remaining guide titles (70 to 77 characters, now 45 to 56).

Checked: built output on a local server at 390px and 1280px (Manchester, host and Liverpool guides, home, Zermatt Lodge, /stays-in/prestwich, /contractors, /long-term-lets, /hosts, /become-a-host): no sideways scroll, one h1, alt on all images, no JS errors; JSON-LD valid on every page; no broken internal links from guides; no em/en dashes added.

Findings for Eli:
- **Fazakerley in guides.** 73 guides name Fazakerley, several with slugs like getting-to-aintree-racecourse-from-fazakerley and liverpool-airport-to-fazakerley, and one says "If you're staying near the M57...". Together these hint where Zermatt Lodge is. Renaming slugs needs 301s and costs some ranking; decide whether to neutralise them.
- Listings 15 and 42 still have "my-home-xxxxx" URLs from an old title. A descriptive URL plus a 301 would help; needs a slug change in the database.
- All 4 bookings created in the last 14 days are status cancelled (likely unpaid checkouts). Worth a look at the checkout step (not mine to change).
- Earlier findings stand: no calendar imports, duplicate listings 16/40 and 17/29, £199 placeholder prices, no reviews.

Backlog:
- Read the new search events next week: top places typed and zero-result searches.
- 71 guide titles of 61 to 69 characters: seo_title where the cut is clean.
- Host and AI-search guides still show the Zermatt Lodge side card; a host-side card would fit better.
- Bolton and Bury guides point to the Manchester hub (Prestwich is the nearest live area); revisit when homes go live there.

Deployed 9f101da: Vercel READY; live /guides/stockport-visitor-guide checked (200, Manchester labels, nearby-home card, hub CTA, phone bar, new title, valid JSON-LD); the new hero photo resolves through Vercel image resizing.

## 2026-12-02 (Wed)

Data: no listing edits since 29 Nov (32 approved, average score 72.9). Last 36 hours: 17 pageviews, 3 listing views, no search events yet, so the new search tracking has nothing to read.

Shipped:
1. **Host guides now talk to hosts.** The 24 host and AI-search guides showed a guest booking card for a Prestwich home (or Zermatt Lodge on Liverpool host guides). They now show a "List your home on Book Homes" side card (Airbnb import, no monthly fee, 15% commission only when a guest books, 3% for kosher hosts, calendar sync), the host banner and phone bar, on Liverpool-titled host guides too (build.py _HOST_CARD in regionalise). Facts copied from /become-a-host.
2. **Listing meta descriptions lead with facts.** Search snippets for marketplace listings were the first 155 characters of host text (typos, all caps, 3 pages sharing one description). Now "Flat in Prestwich with 2 bedrooms, sleeps 4: free parking, self check-in and a garden." then the start of the host text (build_listings.listing_meta_desc; uses the listing's own tags; postcode lines still removed; host text unchanged). No duplicate descriptions left across the site.
3. **Guide meta descriptions fit search results.** 108 guides had descriptions of 161 to 213 characters, cut mid-word by Google. The meta and og:description now use whole sentences up to 158 characters (build_listings.meta_cut); the full text stays as the on-page intro. Applies to every future guide too.

Checked: built output on a local server, Manchester and Liverpool host guides, listing 42 and home at 390px and 1280px: no sideways scroll, no JS errors; JSON-LD valid on every page; no broken internal links; no em/en dashes added.

Findings for Eli: none new. Earlier ones stand (no calendar imports, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, listing 42 still names its street in the description).

Backlog:
- 30 guides with titles of 66 to 77 characters: seo_title where the cut is clean.
- Read search events once traffic produces some.
- Blog meta descriptions (3 posts) do not go through meta_cut yet (bh_blog.py).
- Sitewide footer link to /guides is labelled "Liverpool guides" though most guides now cover Greater Manchester too; relabel "Guides".

Deployed 9b59eb6: Vercel READY; live /guides/manchester-short-let-rules-for-hosts checked (200, host card, host banner and bar, 151-character description, valid JSON-LD).

## 2026-12-03 (Thu)

Data: no listing edits since 29 Nov (32 approved, average score 72.9). Last 30 hours: 8 pageviews, 7 of them landing on guides, 1 listing view; still no search events to read.

Shipped:
1. **Manchester listing pages now link to local guides.** 29 of 32 listing pages (all Greater Manchester homes) had no guides section, because guide links were Liverpool-only. They now get "Manchester guides": up to 6 guest guides about the home's area first (Prestwich homes get Prestwich, Heaton Park and tram guides; Salford homes get Salford ones), kosher topics only on kosher-friendly homes, no host or AI-search guides (build_listings.gm_guides_for). Liverpool homes no longer pick up Manchester-only guides.
2. **Home page "Plan your stay".** Was "Plan your Liverpool stay" with 9 Liverpool guides while most homes are in Greater Manchester. Now 6 Liverpool guides plus 3 evergreen Manchester ones (family homes, Prestwich area guide, Prestwich contractor stays), and "All guides". Sitewide footer and 404 link relabelled "Guides".
3. **Search snippets.** seo_title for the 23 remaining guides whose titles ran 66 to 69 characters (now 38 to 58). The 3 long blog meta descriptions rewritten to whole sentences of 150 to 158 characters, and blog posts now go through meta_cut like guides.

Checked: built output on a local server, home, a Prestwich listing, Zermatt Lodge, /kosher-homes, a blog post, a Manchester guide and 404 at 390px and 1280px: no sideways scroll, one h1, alt on all images, no JS errors; JSON-LD valid on all pages (401 blocks); no broken internal links; no em/en dashes added.

Findings for Eli: none new. Earlier ones stand (no calendar imports, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled).

Backlog:
- All 25 Prestwich listings show the same 6 guides; rotate the tail by listing to spread links once more Prestwich guides exist.
- Read search events once traffic produces some.
- Guide hub /guides intro and h1 still lead with Liverpool; check wording now half the guides are Manchester.
- Host and AI-search guides on listing pages are excluded; consider a "List your home" link on host-facing pages instead.

## 2026-12-04 (Fri)

Data: no listing edits since 29 Nov (32 approved, average score 72.9). Last 30 hours: 6 pageviews, 2 listing views, 2 reserve clicks (both Liverpool flats, same visitor), 1 search with no place, dates or filters (32 results), so still nothing to read on search drop-off.

Shipped:
1. **"More homes in <area>" on listing pages.** 31 short-stay listing pages now end with 4 other homes in the same town (photo, title, sleeps, bedrooms, from price) and "See all N homes" to the area hub, so a guest who passes on one home sees others instead of leaving. Smallest town with 2+ other homes first (Prestwich, Liverpool), else Manchester; rank order, rotated per listing so links spread across hosts; same-title duplicates left out; not on Zermatt Lodge. Liverpool homes show Zermatt Lodge as "Zermatt Lodge, Liverpool" only (build_listings.nearby_homes / nearby_html, CSS .nbh).
2. **Guides hub rewritten for both regions.** /guides said "our guides start with Liverpool", pushed Zermatt Lodge in the intro, labelled itself "Liverpool guides" and linked empty noindex hubs (London, Golders Green, Stamford Hill, Gateshead). Now a neutral intro and meta description, "Homes by area" lists only live indexed hubs with home counts, a new "Greater Manchester guides" section (52 guides) with a jump link, "Guides by topic" heading, neutral breadcrumb and byline, and a "See homes" phone bar instead of the Zermatt one.
3. **Footer and WebSite schema no longer claim homes in London and Gateshead.** Sitewide footer and the WebSite JSON-LD description said "UK holiday homes in Manchester, Liverpool, London and Gateshead"; London and Gateshead have no homes. Both now use the areas with live homes (currently "Manchester and Liverpool"), updated automatically when new areas go live.

Checked: built output on a local server, home, Zermatt Lodge, 3 listing pages, /guides and /stays-in/prestwich at 390px and 1280px: no sideways scroll, one h1, alt on all images, no JS errors; JSON-LD valid on all pages (403 blocks); no broken internal links; no em/en dashes added.

Findings for Eli: none new. Earlier ones stand (no calendar imports, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street).

Backlog:
- Listing 4 ("Rental unit in Greater Manchester") and the two "my-home" pages show in "More homes" rails with weak titles; hosts' tips already say so.
- /kosher-homes meta description still says "soon London and Gateshead"; check wording against the live area list.
- Read search events once traffic produces some.


Deployed 4b010b0: Vercel READY; live Orchard Lodge listing (200, "More homes in Prestwich", footer "Manchester and Liverpool") and /guides (200, Greater Manchester section, live areas only) checked.

## 2026-12-05 (Sat)

Data: no listing edits since 29 Nov (32 approved, average score 72.9). Last 30 hours: 4 pageviews, no listing views or searches. Calendar imports: still only the test listing.

Shipped:
1. **Fixed a home page script error I caused on 4 Dec.** The "More homes" code reused the name NEARBY, which also held the list of nearby places for the search box, so the home page and /kosher-homes threw "(D.nearby || []).forEach is not a function" when drawing place suggestions. Renamed to NEARBY_HOMES; suggestions render again (10 places), no JS errors on any checked page.
2. **/kosher-homes says only what is true.** Meta description said "Manchester, Prestwich and Liverpool, soon London and Gateshead"; the 3 kosher-friendly homes are in Salford and Manchester. Now built from the live kosher-tagged homes (build_listings.kosher_desc), with "as declared by the host. Not a certification." The "Kosher-friendly homes by area" cards showed all homes (Prestwich 25, Manchester 29) under a kosher heading; they now count kosher-friendly homes only (Manchester 3, Salford 2) and show "Taking kosher hosts" elsewhere (bh_areas.chips_html).
3. **Listing titles fit search results.** Listing <title> limit 70 to 62 characters, cut at the host's own separator ( - , | , / ) or a whole word without "..." or a dangling "with" or "&" (build_listings.title_head); a lowercase first letter is capitalised for display. 14 titles changed, none over 62. Host text unchanged.
4. **Meta descriptions over 160 characters** trimmed on /how-we-rank, /hosts/serviced-accommodation and /hosts/multi-platform-hosts. Only /ai/chatgpt-visibility-for-holiday-lets is left (AI agent's page).

Checked: built output on a local server, home, /kosher-homes, 2 listing pages, Zermatt Lodge, /how-we-rank, a host page and /stays-in/prestwich at 390px and 1280px: no sideways scroll, no JS errors, search suggestions work; JSON-LD valid on all pages; no duplicate titles or descriptions apart from the duplicate listings below; no em/en dashes added.

Findings for Eli: none new. Earlier ones stand (no calendar imports, duplicate listings 16/40 and 17/29 also share titles and descriptions, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street).

Backlog:
- Add a JS error check (Playwright pageerror on home, a listing, a hub) to every run before pushing; this one shipped because 4 Dec checked pages without the search box open.
- Organization areaServed JSON-LD still lists London, Golders Green, Stamford Hill and Gateshead with no homes; limit to live areas.
- Listing 42's short <title> drops "Kosher Kitchen"; consider a seo_title in listing-extras that keeps it (host text untouched).
- Read search events once traffic produces some.
- Monday summary: tell Eli the home and /kosher-homes search box had a script error from 4 Dec 04:18 to 5 Dec (fixed, no action needed).

Deployed 76468c1: Vercel READY; live /kosher-homes checked (200, new description, kosher-only area counts, nearby place list restored so the search box script runs).

## 2026-12-06 (Sun)

Data: no listing edits since 29 Nov (32 approved, average score 72.9). Last 30 hours: 28 pageviews and 5 listing views (6 pageviews on Zermatt Lodge, 2 each on two Prestwich homes), no searches. Several hits on paths that do not exist (/contactus, /get-in-touch, /kontakt, /careers, /en), likely bots, but the site had no contact page at all.

Shipped:
1. **New /contact "Help and contact" page.** Email only (cs@zugati.co.uk), sections for guests (total prices and cancellation policy on each home, trips and messages, guest terms, contractor and long-term pages), hosts (list, login, host terms) and reporting a listing; ContactPage JSON-LD; in the sitemap; linked first in the footer Support column and from the 404 page. No phone number, no reply-time promise. "contact" added to reserved listing slugs.
2. **Organization and hosts-page areaServed JSON-LD lists only areas with live homes** (Manchester, Liverpool and their live neighbourhoods); London, Golders Green, Stamford Hill and Gateshead are no longer claimed. Falls back to all areas only if nothing is live (bh_areas.area_served).
3. **Listing titles keep a host's search keyword.** When shortening a <title> would drop "kosher", "parking", "hot tub", "pet/dog friendly" or "garden" and the host title already names the area and fits 62 characters, the host title is used without " | Book Homes". Only listing 42 changes: "Luxurious 2 Bedroom Flat In Salford City - Kosher Kitchen". Host text unchanged.
4. **scripts/check_pages.mjs**: Playwright smoke check for every run (home, /stays, Zermatt Lodge, /kosher-homes, a hub, contractor, long-term, host pages, /guides, plus extra paths) at 390px and 1280px; opens the search box, fails on any JS error, sideways scroll, h1 count other than 1, or non-200. Run: serve public/ on 8765, then `NODE_PATH=$(npm root -g) node scripts/check_pages.mjs http://localhost:8765 /contact`.

Checked: check_pages on 13 pages at both widths all ok (no JS errors, no sideways scroll, one h1, alt on all images); JSON-LD valid on all pages (406 blocks); no broken internal links; no em/en dashes added.

Findings for Eli: none new. Earlier ones stand (no calendar imports, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street).

Backlog:
- Consider vercel.json redirects /contact-us, /contactus, /get-in-touch to /contact if real visitors (not bots) keep trying them.
- Listing 4 and the two "my-home" pages show in "More homes" rails with weak titles; hosts' tips already say so.
- Read search events once traffic produces some.
- Monday summary: tell Eli the home and /kosher-homes search box had a script error from 4 Dec 04:18 to 5 Dec (fixed, no action needed); this week's top 3 and score trend (72.9, flat since 29 Nov).

Deployed af71dd6: Vercel READY; live /contact checked (200, ContactPage JSON-LD, footer "Help and contact" link).

## 2026-12-08 (Tue)

No log entry for Mon 7 Dec, so that run (and its Monday summary to Eli) seems not to have happened; Tuesday rules apply, so no message sent today.

Data: one new home approved 7 Dec 11:40: listing 43, "Adorable guest house in a stunning location", a 1-bedroom annexe in Halifax (first home outside Greater Manchester and Liverpool), £60 a night, 6 photos, no calendar import. Last 50 hours: 27 pageviews, 7 listing views, 1 reserve click, 1 search; /my-home-ead51 was viewed once on the noindex fallback page.

Shipped:
1. **Halifax home gets its built page.** Added listing 43 to data/listings.json (from public_listings, photos, 90-day from price and current listing_rank, as the bookhomes-listings function does) and refreshed rank, featured and is_new on all 33. Now 33 listing pages, sitemap 392 URLs, Halifax hub and contractor pages exist (noindex, 1 home), footer and WebSite/Organization schema say "Manchester, Liverpool and Halifax".
2. **Town name in every listing <title>.** 9 titles had no town (e.g. "Adorable guest house in a stunning location | Book Homes", "Spacious Room with Private Kitchen & Balcony | Book Homes", "Apartment in Merseyside: ..."). listing_seo_title now prefers versions with the town: host title + town + type; else a cut at the host's own " - ", " | ", " / " separator + town (when no keyword like parking is lost); else full host title + town without " | Book Homes". All 33 titles now name the town, none over 62 characters. Host text unchanged.
3. **Sharper host tips.** listing_quality.py: hosts with short house rules are told which topics are missing (e.g. "Say what you allow for pets and quiet hours") instead of the generic "Add house rules"; a new lowest-priority tip "Add your town to your title, for example ..." for host titles without their town (12 listings show it within the 4-tip cap). Scores unchanged.

Checked: check_pages on home, /stays, Zermatt Lodge, /kosher-homes, a hub, contractor, long-term, host pages, /guides, the Halifax home and 2 retitled homes at 390px and 1280px: no JS errors, no sideways scroll, one h1, alt on all images; JSON-LD valid on all pages (414 blocks); no broken internal links; no em/en dashes added.

Findings for Eli: listing 43 (Halifax) went live with a "my-home" slug, 6 photos and no calendar import (tips cover the photos and calendar). Earlier ones stand (no calendar imports elsewhere, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street).

Backlog:
- "What's on this month" footer shows Manchester and Liverpool events on every page, including the Halifax home; consider region-aware picks once more areas go live.
- Listing slugs "my-home-xxxxx" (3 homes) are weak for search and sharing; needs a slug change in the host/admin flow (not mine to change); flag to Eli on Monday.
- Monday summary (14 Dec): include the 4 to 5 Dec search box script error (fixed), this week's top 3 and score trend.
- Read search events once traffic produces some.


Deployed 19f628e: Vercel READY; live /my-home-ead51 checked (200, built page with index, canonical, VacationRental, new title with Halifax).

## 2026-12-09 (Wed)

Data: no listing edits since 7 Dec (33 approved, average score 72.4; was 72.9 before the Halifax home joined on 7 Dec). Last 26 hours: 15 pageviews, 3 Zermatt Lodge views, 2 searches, 1 pageview on /contact-us. One visitor journey: Google to /guides/nhs-agency-booking-accommodation-guide, then Zermatt Lodge, then a home page search for Liverpool, 1 night, 1 guest: 2 results, then left. Zermatt Lodge was hidden because its minimum stay is 2 nights, and nothing said so.

Shipped:
1. **Search says when homes need a longer stay.** After a dated search, if homes match everything except a minimum stay longer than the dates chosen, a short note above the results says "1 more home in Liverpool needs a stay of at least 2 nights" with a button "Search 2 nights from 12 Dec" that reruns the search (assets/stays.js minStayNote; min_nights now in the page data). Uses the host's own minimum, no API change. Also shown under the "No homes free" empty state.
2. **Long-term lets quick chip no longer looks selected.** The chip row set aria-pressed on the /long-term-lets link too, so it showed dark (selected) next to "All" on every search. Only the filter buttons get a pressed state now.
3. **/contact-us, /contactus, /get-in-touch and /contact-me redirect to /contact** (vercel.json, 308). /contact-us had a real visit today and landed on the listing fallback.
4. **Search events record the category or quick chip** (cat, in place of the redundant page key; collect keeps 8 keys), so searches like yesterday's "3 results, no place" can be read.

Checked: check_pages on 12 pages at 390px and 1280px all ok (no JS errors, no sideways scroll, one h1, alt on all images); minimum-stay note tested with a mocked search at both widths (note shown, button extends to 2 nights, note goes, URL updated, no errors); JSON-LD valid on all pages (415 blocks); no broken internal links; no em/en dashes added.

Findings for Eli: none new. Earlier ones stand (no calendar imports apart from the test listing, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street, "my-home" slugs on 3 homes).

Backlog:
- The NHS agency guide is the top Google entry page; consider a clear "Work and hospital stays" homes block near the top of work-stay guides (only homes with work details), not just Zermatt Lodge.
- Read the new search "cat" field once there are a few searches.
- "What's on this month" footer region-aware picks once more areas go live.
- Monday summary (14 Dec): 4 to 5 Dec search box script error (fixed), this week's top 3 (town in titles, Halifax home page, min-stay note), score trend 72.9 to 72.4 (new home, not a drop in quality).


Deployed 5c9d4eb: Vercel READY; live /contact-us redirects to /contact (200, new bh.css version, ContactPage JSON-LD).

## 2026-12-10 (Thu)

Data: no listing edits since 7 Dec (33 approved, average score 72.4, unchanged). Last 28 hours: 8 pageviews. A Google visitor on mobile opened Orchard Lodge twice (12s and 20s) and left; that home needs 3 nights, which the page only said after a check-in date was picked. Google AI sent one visitor to the Aintree visiting guide (60s, no click on).

Shipped:
1. **Minimum stay shown up front on listing pages.** 21 of 33 homes need 2 or 3 nights, but guests only learnt this after picking a check-in date. The booking card now says "Minimum stay 3 nights. You won't be charged yet" and "Things to know" lists "Minimum stay 3 nights" (from the host's own min_nights; no per-date overrides exist in bookhomes.availability today, checked). Zermatt Lodge shows 2 nights.
2. **Guide and blog footers named the wrong towns.** 297 guides and the blog said "UK holiday homes in Manchester and Liverpool" because their footer is built before build() sets the live towns. footer() now reads the live towns from data/listings.json until build() runs, so all 427 pages say "Manchester, Liverpool and Halifax".
3. **llms.txt and llms-full.txt homes list the minimum stay** ("minimum stay 3 nights") and print "2 bathrooms" instead of "2.0 bathrooms", so AI answers about a home don't promise a one-night stay.
4. **Guide date form matches Zermatt Lodge's 2-night minimum.** The "Stay at Zermatt Lodge" form on Liverpool guides filled in a 1-night checkout, which the listing then rejected. It now fills in and allows 2 nights at least (design/guide-template.html; tested: 15 Jan check-in gives 17 Jan checkout and lands on /zermatt-lodge with both dates).

Checked: check_pages on 15 pages at 390px and 1280px all ok (no JS errors, no sideways scroll, one h1, alt on all images); JSON-LD valid on all pages (416 blocks); no broken internal links; no em/en dashes added; SEO scan of indexable pages: titles and descriptions within limits apart from duplicates caused by the duplicate listings.

Findings for Eli: none new. Earlier ones stand (no calendar imports apart from the test listing, duplicate listings 16/40 and 17/29 also give duplicate titles and descriptions, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street, "my-home" slugs on 3 homes).

Backlog:
- Christmas guides hold dates that pass this month (for example Knowsley's SEN evening on 9 Dec); after 24 Dec, refresh or mark them for 2027 rather than leave stale dates.
- The NHS agency guide is the top Google entry page; consider a "Work and hospital stays" homes block on work-stay guides.
- Read the search "cat" field once there are a few searches.
- Monday summary (14 Dec): 4 to 5 Dec search box script error (fixed), this week's top 3 (town in titles, min-stay note in search and on listing pages, Halifax home page), score trend 72.9 to 72.4 (new home, not a drop in quality).

Deployed 1c5c858 and the guide form fix: Vercel READY; live Orchard Lodge shows "Minimum stay 3 nights. You won't be charged yet" and the Aintree guide footer says "Manchester, Liverpool and Halifax" (both 200).

## 2026-12-12 (Sat)

Data: no listing edits since 7 Dec (33 approved, average score 72.4, unchanged). No enquiries in 3 days. Last 50 hours: 18 events. Google sent visitors to the Liverpool Christmas lights and grotto guide (3 visits in 2 days, the top entry page; one went on to Zermatt Lodge), the holiday let expenses post and the Hill Dickinson Stadium concerts guide. One phone visitor on Zermatt Lodge tapped the bottom bar "Reserve" 13 seconds in (11 Dec, 21:42), which opens the date picker, then left.

Shipped:
1. **Phone booking bar says "Check dates" until dates are picked, and shows the minimum stay.** It said "Reserve" before any dates (the desktop card already says "Check availability"), and its line under the price said "Add dates for the total" even on the 21 homes that need 2 or 3 nights. Now "From £89 night / 2 night minimum / Check dates", switching to "Reserve" with the total once dates are set (design/stay-tail.js mbar, build_listings mbook_hint; generic fallback page too). Tested at 360px: no truncation, tap still opens the date picker.
2. **Christmas guides no longer promise passed dates.** The grotto and lights guide (top Google entry page) presented the 9 Dec SEN grotto evening, Speke Hall's 2, 4 and 10 Dec music evenings and Wishmas on 5 Dec as upcoming; they are now marked passed, with a line saying the rest is what's left before Christmas. Same fix in the Christmas holidays with kids guide and the Christmas family stay guide (Becher Chase now "was on 5 December", pointing to Boxing Day racing). "Book soon" urgency line replaced with "check which evenings still have space". last_updated left at 19 Nov because the sources could not be refetched this run (web fetch permission timed out), so no new facts were added.

Checked: check_pages on 12 pages at 390px and 1280px all ok (no JS errors, no sideways scroll, one h1, alt on all images); JSON-LD valid on all pages (417 blocks); no broken internal links; no em/en dashes added.

Findings for Eli: none new. Earlier ones stand (no calendar imports apart from the test listing, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street, "my-home" slugs on 3 homes).

Backlog:
- Recheck Knowsley Safari, Speke Hall and Skate St George's 2026 dates when web fetch works, and update last_updated on the grotto guide.
- Watch reserve_click "mobile_bar" vs later date selection to see if the new label changes drop-off.
- After 24 Dec, refresh or mark Christmas guides for 2027.
- "Work and hospital stays" homes block on work-stay guides.
- Monday summary (14 Dec): top 3 this week (town in titles, min-stay shown in search, listing pages and phone bar, Halifax home page), score 72.9 to 72.4 (new home, not a drop in quality), search box script error 4 to 5 Dec fixed.

## 2026-12-15 (Tue)

No runs on 13 and 14 Dec, so the Monday summary for 14 Dec was not sent; next one due Monday 21 Dec.

Data: no listing edits since 7 Dec (33 approved, average score 72.4, unchanged). No enquiries, bookings or new hosts in 3 days; still only 1 calendar import (test listing). Since 12 Dec: ChatGPT sent 4 visitors (to /stays-in/liverpool, /stays-in/prestwich twice and Zermatt Lodge); Google sent visitors to the Walton Centre, university visiting and construction pipeline guides, two of them going on to Zermatt Lodge. One phone visitor tapped "Check dates" on Zermatt Lodge (14 Dec, 19:45) and left without a checkout start.

Shipped:
1. **"Check dates in <area>" button on area hubs.** Hubs listed homes but had no date search, so a visitor arriving with dates (ChatGPT sends people to hubs) had to open each home. Live hubs now show a button under the home count that opens the home page search for that place with the dates step already open (/?where=Prestwich&open=when; stays.js opens the search on load when open=when). Shown only where the search's place match finds exactly the hub's homes: Prestwich, Liverpool, Salford, Halifax and Crumpsall. Not on Manchester (its 29 homes are filed under Prestwich, Salford and others, so "Manchester" would find 1) or Liverpool city centre. Hub copy untouched (area-SEO task's).
2. **Date picker states the minimum stay before a date is picked.** Listing calendars and the phone sheet said "Select your check-in date" and only showed the minimum after a check-in tap. Homes with a minimum over 1 night now open with "Select check-in (2-night minimum)" (window.STAY.min_nights from the host's own min_nights; gen_stay_js replacement, booking and checkout code untouched). Fits one line at 375px.
3. **Liverpool December events guide brought up to date mid-month.** Quick answer and meta description now lead with what is still to come (Spurs 19 Dec, Boxing Day racing, Everton 26 and 29 Dec, Mamma Mia and Cinderella runs); weeks 1 and 2 marked passed; "Book the big dates now... sell out" replaced with a plain "check availability early" tip. No new facts added, last_updated left at 19 Nov.

Checked: check_pages on 14 pages at 390px and 1280px all ok (no JS errors, no sideways scroll, one h1, alt on all images); hub button tested at 390 and 1280 (search opens on dates with 25 Prestwich homes); Zermatt Lodge picker at 375px; JSON-LD valid (422 blocks); no broken internal links; sitemap 401 URLs all indexable with matching canonicals; no em/en dashes added.

Findings for Eli: none new. Earlier ones stand (no calendar imports apart from the test listing, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street, "my-home" slugs on 3 homes).

Backlog:
- A "dates_set" funnel event (reserve_click to dates picked to checkout_start) needs the event added to the bookhomes-collect allow-list and the analytics_events check constraint; not done (edge function and migration for one event); consider when traffic grows.
- Manchester hub: a date search button needs the search to match the hub's area set (Prestwich, Salford, Crumpsall), not the word "Manchester".
- Watch hub clicks on "Check dates" (search events with where=prestwich etc.).
- Recheck Knowsley Safari, Speke Hall and Skate St George's dates when web fetch works; after 24 Dec, refresh or mark Christmas guides for 2027.
- "Work and hospital stays" homes block on work-stay guides.
- Monday summary (21 Dec): top 3 of the last week (min-stay in phone bar and picker, hub date button, Christmas guides kept current), score 72.4 flat.

Deployed 8d3f5ab: Vercel READY; live /stays-in/prestwich shows the Check dates button (200).

## 2026-12-17 (Thu)

Data: no listing edits since 7 Dec (33 approved, average score 72.4, unchanged). Since 15 Dec: one guest enquiry. A tablet visitor went from /stays-in/manchester to the Prestwich riverview home, tapped the booking bar and sent the host a message (15 Dec, 19:51); after 32 hours the thread still had only the guest's message (no host reply). Two new host accounts (15 and 16 Dec, both around 13:00, both followed by admin activity, so likely tests) with no listing started. /stays-in/manchester had 3 visits, Google sent visitors to the holiday let expenses post, the match-day parking guide and a Liverpool apartment.

Shipped:
1. **Typing "Manchester" in the search found 1 home instead of 29.** The search matched only a home's own town, so Prestwich, Salford and Crumpsall homes (all in the Manchester hub and the "Manchester (29)" chip) were missed, and the place list offered "Manchester, 1 home". The search now also matches the homes in the places a town groups (data/towns.json parent, via BHTown.ancestors), and the place list shows Manchester with 29 homes, sorted by count. Liverpool, Prestwich and Halifax unchanged.
2. **"Check dates in Manchester" button on the Manchester hub** (backlog from 15 Dec), now that the search finds the same 29 homes. bh_areas _wm mirrors the new match. Hub copy untouched.
3. **A place with no homes yet points to its town.** Searching for, say, Whitefield showed only "no homes listed"; it now offers "See homes in Manchester", keeping dates and guests (unknown places unchanged). "List your property" turns secondary when that button shows.

Checked: check_pages on 12 default pages plus /stays-in/manchester, /zermatt-lodge and /?where=Manchester at 390px and 1280px all ok (no JS errors, no sideways scroll, one h1, alt on all images); search tested at both widths (Manchester 29, Prestwich 25, Liverpool 3, Whitefield empty state link lands on Manchester with adults kept, unknown place unchanged); no em/en dashes added. Build used the cached listings (the build box cannot reach Supabase; listings unchanged since 7 Dec).

Findings for Eli: the Prestwich riverview home's host has not replied to a guest message for 32 hours (15 Dec enquiry); worth a nudge from admin. Earlier ones stand (no calendar imports apart from the test listing, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street, "my-home" slugs on 3 homes).

Backlog:
- Host reply time: consider a "Reply to guest" item in the host portal "Needs your attention" list for threads waiting over 12 hours (host-shell.js todo(); needs unread thread data from bookhomes-messages, check before building).
- Watch search events with where=manchester and hub "Check dates" clicks.
- Recheck Knowsley Safari, Speke Hall and Skate St George's dates when web fetch works; after 24 Dec, refresh or mark Christmas guides for 2027.
- "Work and hospital stays" homes block on work-stay guides.
- Monday summary (21 Dec): top 3 of the last week (Manchester search finds 29 homes not 1, min-stay in phone bar and picker, hub date buttons), score 72.4 flat, host reply gap on the 15 Dec enquiry.

Deployed deb300c: Vercel READY; live /stays-in/manchester shows "Check dates in Manchester" (200).

## 2026-12-19 (Sat)

Data: 33 approved homes, average score 72.4 (unchanged; the new tip below does not change scores). No enquiries, bookings or new hosts in 2 days. A new London home ("Canary Wharf Apartment with City Views", id 46) is pending approval (id 45, the same home, archived); London is already in data/towns.json and has a hub. Since 17 Dec: Google sent visitors to the Eureka Halifax guide, the Walton Centre guide (one desktop visitor moved between the Walton Centre and Aintree hospital guides 5 times in 10 minutes without opening a home), the away fans Anfield guide and the council tax premium post. A phone visitor went from the Manchester group guide to the Manchester hub and viewed the Crumpsall 5-bedroom house 4 times. Another searched Salford for 4 nights (2 results), opened the Salford kosher flat and tapped "Check dates", then left.

Shipped:
1. **Halifax guides show the Halifax home, not Manchester's.** The Eureka and Halifax visitor guides read as Manchester (their bodies mention Manchester trains) or general, so the side card, hero photo, banner and phone bar pushed "29 homes in Manchester" or Zermatt Lodge in Liverpool. They now show the Halifax home, "Need a place to stay in Halifax?" and /stays-in/halifax, with a neutral byline, and no longer sit in the guides hub's "Greater Manchester guides" section (build.py _TOWN_HUBS; add a town there when another northern town outside Greater Manchester gets homes and guides). A single-home hub link reads "More about staying in Halifax" instead of "See all 1 home".
2. **Pet mismatch on 9 homes: guest note plus host tip.** 9 Prestwich/Crumpsall homes list "Pets allowed" (amenity and house rules) but have the Pets setting off, so they show in the Pet friendly filter yet the booking box offers no pet option and a pet search gets them refused at quote. Their booking box now says "Bringing a pet? Message the host first." (removed if the setting is switched on), and each host's "Tips to get more bookings" leads with turning on "Pets allowed" in Price settings (scripts/listing_quality.py; host text and settings untouched). Cause: the Airbnb import (supabase/functions/_shared/bh_airbnb.ts) adds the "pets" amenity from "Pets allowed" rules but never sets pets_allowed.

Checked: check_pages on 15 pages at 390px and 1280px all ok (no JS errors, no sideways scroll, one h1, alt on all images); booking card and Halifax guide card screenshotted; JSON-LD valid on changed pages; no broken internal links; no em/en dashes added. Build used cached listings (build box cannot reach Supabase).

Findings for Eli: the Airbnb import sets the "pets" amenity but not the Pets setting, so imported pet-friendly homes can't take a pet booking until the host switches it on (9 homes now); fixing the importer, or a one-off update of those 9 with the hosts' OK, is Eli's call. Earlier ones stand (no calendar imports apart from the test listing, duplicate listings 16/40 and 17/29, £199 placeholder prices, Fazakerley in guide slugs, all recent bookings cancelled, listing 42 names its street, "my-home" slugs on 3 homes, the 15 Dec guest message awaiting a host reply).

Backlog:
- Importer: set pets_allowed when the Airbnb rules say pets allowed (edge function, needs Eli's OK since it changes what guests can book).
- Hospital guide visitors browse between guides without opening a home: consider a small "Homes near Aintree and the Walton Centre" link set on Liverpool hospital guides once more than one Liverpool home suits hospital stays.
- After 24 Dec, refresh or mark Christmas guides for 2027; recheck Knowsley Safari, Speke Hall and Skate St George's dates when web fetch works.
- Monday summary (21 Dec): top 3 of the last week (Manchester search finds 29 homes not 1, Halifax guides show the Halifax home, pet note plus host tip on 9 homes), score 72.4 flat, decisions: importer pets fix and the 15 Dec unanswered guest message.

Deployed 4df0cba: Vercel READY; live Halifax visitor guide shows "Need a place to stay in Halifax" and the Crumpsall house shows the pet note (both 200).

## 2026-12-22 (Tue)

No runs on 20 and 21 Dec, so the Monday summary for 21 Dec was not sent; next one due Monday 28 Dec.

Data: 34 approved homes, average score 72.1 (the Canary Wharf home, id 46, approved 19 Dec, scores 64: 6 photos, short house rules, no calendar import; slug is my-home-65194). No enquiries or new hosts since 19 Dec; the 15 Dec guest message still has no host reply. One real checkout: a phone visitor searched Liverpool for 2 nights at 02:29 on 21 Dec, opened the Stylish Liverpool Apartment (id 11, £199 a night, same-day check-in), reserved and left Stripe after 7 minutes (booking cancelled guest_left_checkout). Analytics showed 3 checkout_starts for that one checkout. ChatGPT sent a visitor to the Liverpool Women's Hospital guide who went on to Zermatt Lodge; Bing sent two to the Aintree hospital parking guide.

Shipped:
1. **checkout_start counted only for real checkouts.** bh-track.js counted every call to the create-checkout endpoint, including the hold release when a guest comes back from Stripe (and again on reload) and Zermatt promo-code checks, so the 21 Dec checkout showed as 3. Calls whose body holds release_hold, confirm_session or validate_promo no longer count. Last 30 days: 3 recorded, 1 real.
2. **"Message the host" after a cancelled payment.** A guest who returns from Stripe without paying now sees "Payment cancelled. Your dates are not booked and you have not been charged. Questions first? Message the host", which opens the host message form (marketplace homes only; Zermatt Lodge keeps its cs@ email line). design/stay-tail.js, bh-booking.css; booking and checkout code unchanged.
3. **Liverpool December events and Christmas fixtures guides kept current.** Week 3 (Spurs 19 Dec, funfair opening, Speke Hall) marked passed; quick answer and meta description now lead with Boxing Day racing, Everton on 26 and 29 Dec, Mamma Mia, Cinderella and skating; fixtures quick answer leads with Liverpool's next home game (2 Jan). No new facts, last_updated left.

Checked: check_pages on 14 pages at 390px and 1280px all ok (no JS errors, no sideways scroll, one h1, alt on all images); cancelled return tested at 390px with stubbed availability (message shows, button opens the form, only the release_hold call made); JSON-LD valid on changed pages; no em/en dashes added. Build used cached listings (build box cannot reach Supabase; cache refreshed by the area task on 21 Dec).

Findings for Eli: the new London home has a "my-home-65194" URL (4th home with this import slug); a proper slug needs a DB change and a redirect, Eli's call. Earlier ones stand (calendar imports, duplicates 16/40 and 17/29, £199 placeholder prices, importer pets setting, 15 Dec unanswered guest message, listing 42 street name).

Backlog:
- Strip cancelled and hold from the URL after a Stripe return so a reload doesn't repeat the message (stay-tail, check it doesn't touch the hold release).
- Title tip for the London home suggests adding "Isle of Dogs" though the title names Canary Wharf; teach the town tip to accept a known local place name.
- After 24 Dec, refresh or mark Christmas guides for 2027; recheck Knowsley Safari, Speke Hall and Skate St George's dates when web fetch works.
- Monday summary (28 Dec): top 3 (cancelled-payment host message, checkout analytics fix, Halifax guides), score 72.4 to 72.1 (new home), decisions: importer pets fix, my-home slugs, unanswered guest message.

Deployed 7ba3906: Vercel READY; live bh-track.js has the new filter and the December guide shows the late-December description (both 200).

## 2026-12-24 (Thu)

Data: 33 approved homes, average score 72.4 (the Canary Wharf home, id 46, was archived by its host or admin on 22 Dec 10:51, so the average is back to 72.4). Since 22 Dec: 20 pageviews, no enquiries, messages, bookings or new hosts. The Boxing Day sales Manchester post got 3 visitors (Google AI, Gemini, Google); Google also sent visitors to the Women's Hospital guide, the winter walks guide and the home page.

Shipped:
1. **Archived London home taken off the site.** The site still built from the 21 Dec listings cache, so the archived Canary Wharf home (my-home-65194) was live and bookable-looking on the home page, /kosher-homes, /stays-in/london, /contractors/london, /saved data and the sitemap. data/listings.json now mirrors the 33 approved homes in the database (the build box still cannot reach Supabase). London drops to "taking hosts" (noindex hub, footer, meta description, areaServed).
2. **London guides no longer claim a home or push Liverpool.** The two Canary Wharf guides said "Book Homes has a whole home here" and showed the Zermatt Lodge card and Liverpool banner. Copy now says no London home is listed and we are taking hosts there (quick answers and the stay section; heading "Whole homes in Canary Wharf"). build.py: London added to _TOWN_HUBS; a covered town with no live home gets a "No homes in London listed yet" card (Browse all homes, Host in London), a host banner and phone bar; when a London home is approved the guides show it automatically, like Halifax. Two guide hub blurbs (topic-map angle) carried internal notes ("supports the London hub now it has a live home", "supports the new Halifax hub"); reworded for readers.
3. **Stripe cancel return cleans its URL** (backlog 22 Dec). After the hold is released and the message shown, cancelled and hold are removed with history.replaceState, keeping dates and guests, so a reload or shared link doesn't repeat "Payment cancelled". Tested at 390px with stubbed API: one release_hold call, message shown, clean URL, nothing on reload.

Checked: check_pages on 16 pages at 390px and 1280px all ok (no JS errors, no sideways scroll, one h1, alt on all images); node --check on the assembled assets/stay.js; JSON-LD valid on changed pages; no em/en dashes added; sitemap 406 URLs, no archived home.

Findings for Eli: none new beyond the London home being archived (the area task's London hub and Canary Wharf guides now read as "taking hosts"). Earlier ones stand (calendar imports, duplicates 16/40 and 17/29, £199 placeholder prices, importer pets setting, 15 Dec unanswered guest message, listing 42 street name, my-home slugs).

Backlog:
- Guides with no home of their own still use a Zermatt Lodge hero photo with alt "Zermatt Lodge, Liverpool" (London guides included); consider a neutral hero for towns with no home.
- The listings cache only refreshes when a build can reach Supabase; an approved/archived change can sit live for days. Consider a check in this run comparing approved ids in the DB with data/listings.json (done by hand today).
- After 26 Dec, refresh or mark Christmas guides for 2027; recheck Knowsley Safari, Speke Hall and Skate St George's dates when web fetch works.
- Monday summary (28 Dec): top 3 (archived London home off the site with honest London guides, cancelled-payment host message and clean URL, checkout analytics fix), score 72.1 to 72.4 (London home archived), decisions: importer pets fix, my-home slugs, unanswered guest message.

Deployed b997034: Vercel READY; live Canary Wharf business guide shows the "No homes in London listed yet" card and honest copy (200).

## 2026-12-26 (Sat)

Data: 33 approved homes, average score 72.4 (flat); DB approved ids match data/listings.json (no listing changes since 22 Dec). Last 2 days: 35 pageviews, 24 of them on the Boxing Day sales Manchester post (Google); no enquiries, messages, bookings or new hosts.

Shipped:
1. **Season notes for finished Christmas guides.** New guide front matter `season_end` + `season_note` (build.py season_note_html, style in design/guide-template.html): from the day after season_end a "Season update" box shows above the quick answer, so a January visitor sees at once the dates are over, without rewriting or removing the guide. Set on 9 guides from facts already in them: Manchester Christmas Markets (live now: most sites closed 22 Dec, Albert Square and Cathedral Gardens to 3 Jan), Santa grottos and lights Liverpool (live now), Boxing Day Liverpool (from 27 Dec, links to December events and New Year's Day guides), December events Liverpool and Manchester (from 1 Jan, links onward), Liverpool ONE Christmas (after 3 Jan), Manchester light trails (after 2 Jan), Greater Manchester pantos (after 10 Jan), Liverpool panto (after 16 Jan). Notes appear when a build runs after the date (builds run daily).
2. **Boxing Day sales post kept useful after today.** Quick answer and meta description (now 152 chars, was cut) lead with the post-Boxing Day hours already in its verified table (27 and 28 Dec, Arndale 29 and 30 Dec, New Year's Day). Removed two "availability is limited, check soon" lines (urgency we can't back up) in favour of "pick your dates to see the total price and whether it is free". No new facts, last_updated left.

Checked: check_pages on 15 pages at 390px and 1280px all ok; season note screenshotted at 390px; JSON-LD valid on changed pages; no em/en dashes added. Build used cached listings (build box cannot reach Supabase; cache matches DB).

Findings for Eli: none new. Earlier ones stand (calendar imports, duplicates 16/40 and 17/29, £199 placeholder prices, importer pets setting, 15 Dec unanswered guest message, listing 42 street name, my-home slugs).

Backlog:
- Boxing Day sales post: after 1 Jan add a season note (blog template has no season_note yet; add the same hook to bh_blog.py if it proves useful on guides).
- Guides with no home of their own still use a Zermatt Lodge hero photo with alt "Zermatt Lodge, Liverpool"; consider a neutral hero.
- Listings cache vs DB check by hand each run until the build box can reach Supabase.
- Monday summary (28 Dec): top 3 (archived London home off the site with honest London guides, season notes on finished Christmas guides, cancelled-payment host message with clean URL), score 72.4 flat, decisions: importer pets fix, my-home slugs, unanswered guest message.

Deployed fe2d3d5: Vercel READY; live Manchester Christmas Markets guide shows the Season update box (200).

## 2026-12-29 (Tue)

Data: 33 approved homes, average score 72.4 (flat); DB approved ids match data/listings.json (no listing changes since 22 Dec). Last 3 days: 50 pageviews (15 on the Boxing Day sales post, 4 on /zermatt-lodge from ChatGPT), no enquiries, messages, bookings or new hosts. Three phone visitors (27 and 28 Dec, two from ChatGPT) tapped the Zermatt Lodge bottom-bar button and left within 10 to 30 seconds with no checkout; one had searched Liverpool for 6 guests, 3 nights first. The tracking could not tell whether they had dates set. No 28 Dec (Mon) run is logged, so no Monday summary went out this week.

Shipped:
1. **Calendar hides past weeks.** In the current month the date picker now hides whole weeks already past (design/stay-tail.js wraps draw; buttons stay in the DOM so keyboard moves never break). On 29 Dec a phone visitor tapping "Check dates" saw four rows of greyed-out December days before any bookable date; now the first row is this week and January follows. All listing pages (shared stay.js). Tested at 390px and 1280px, keyboard arrows, no JS errors.
2. **reserve_click records whether dates were set.** bh-track.js adds `dates: "1"` when the button read "Reserve" (dates priced, opens checkout) and `"0"` when it opened the date picker, so drop-offs like the three above can be split into "never picked dates" and "saw a price and left".
3. **Boxing Day sales post kept current, plus season notes for blog posts.** Quick answer now leads with what is still ahead (Arndale 29 and 30 Dec, New Year's Eve and New Year's Day hours, all from its own verified table; Trafford Centre 29 and 30 Dec not in our sources, so readers are pointed to its page). bh_blog.py now supports the guides' `season_end` + `season_note`; set on this post (ends 1 Jan, note says normal hours apply). No new facts, last_updated left.

Checked: check_pages on 15 pages at 390px and 1280px all ok; picker screenshotted at both widths; node --check on assembled stay.js and bh-track.js; JSON-LD valid on the changed post; no em/en dashes added. Build used cached listings (build box cannot reach Supabase or the live site; cache matches DB).

Findings for Eli: none new. Earlier ones stand (calendar imports, duplicates 16/40 and 17/29, £199 placeholder prices, importer pets setting, 15 Dec unanswered guest message, listing 42 street name, my-home slugs).

Backlog:
- After a few days of the new `dates` prop, check Zermatt phone drop-offs: if dates=1 and no checkout_start, look at the checkout screen on phones; if dates=0, consider showing the next free 2-night dates and price in the bottom bar.
- Guides with no home of their own still use a Zermatt Lodge hero photo with alt "Zermatt Lodge, Liverpool"; consider a neutral hero.
- After 1 Jan: Christmas guides' season notes go live by themselves; check a few render.
- Monday summary (4 Jan): top 3 this week, score trend, decisions (importer pets fix, my-home slugs, unanswered guest message).

## 2026-12-31 (Thu)

Data: 33 approved homes, average score 72.4 (flat); DB approved ids match data/listings.json (no listing changes since 22 Dec). Since 29 Dec: 30 pageviews, 2 reserve clicks, 2 searches (Prestwich, 2 guests, 3 nights), no bookings, enquiries or new hosts. The new `dates` prop worked: one more Zermatt Lodge phone visitor tapped the bottom bar with no dates picked (dates=0) and left, the fourth since 27 Dec. A phone visitor on Norwood House (id 20) picked 31 Dec to 1 Jan for 10 guests (dates=1), then sent the host a message 50 seconds later asking for a call instead of paying; the host has not read it (host_unread 1). The stay is tonight.

Shipped:
1. **"Next free" date suggestions in the date picker.** When the picker opens with no dates chosen, it now offers the next free short stay and the next free weekend (e.g. "Next free: Sat 2 Jan to Mon 4 Jan", "Next free weekend: Fri 8 Jan to Sun 10 Jan"), worked out from the same rules the calendar uses (check-in allowed, minimum stay, checkout days, at least 2 nights). One tap picks the dates, closes the picker and shows the total and "Reserve". No prices in the chips, so nothing can differ from the server quote. Removed as soon as a date is picked by hand. design/stay-tail.js, bh-booking.css; all listing pages.
2. **reserve_click records `quick: "1"`** when the dates came from a suggestion, so next week we can see whether the chips turn "Check dates" taps into priced Reserve clicks.
3. **London guides no longer open with a Liverpool photo.** The 3 London guides (two Canary Wharf, the 90-night rule) showed a Zermatt Lodge hero, alt "Zermatt Lodge, Liverpool", though no London home is listed. A covered town with no live home now gets no hero photo (and no preload) and uses the Book Homes card (og-bookhomes.png) for og:image and Article image. When a London home is approved its photo appears, like Halifax.

Checked: check_pages on 15 pages at 390px and 1280px all ok; quick dates tested at 390px on Zermatt Lodge and Norwood House with stubbed availability (chips show, tap sets dates, bottom bar shows total and Reserve, picker closes, no JS errors, no sideways scroll); node --check on stay.js and bh-track.js; JSON-LD valid on the London guides; no em/en dashes added. Build used cached listings (build box cannot reach Supabase; cache matches DB). Other changed files are asset version bumps only (incl. /ai pages, bh-track.js ?v=).

Findings for Eli: Norwood House NYE message (10 guests, tonight) unread by the host since 29 Dec 20:46; second unanswered guest message after the 15 Dec one; the guest asked for a phone call, which the site doesn't offer. Earlier ones stand (calendar imports, duplicates 16/40 and 17/29, £199 placeholder prices, importer pets setting, listing 42 street name, my-home slugs).

Backlog:
- Week of 4 Jan: compare reserve_click dates=0 vs quick=1 on phones; if chips are used but no checkout_start follows, look at the details step on phones.
- Unread guest messages sit for days: consider a host-portal "unanswered message" banner (host side only, no messaging from us).
- After 1 Jan: Christmas guides' season notes go live by themselves; check a few render.
- Monday summary (4 Jan): top 3 (next-free date suggestions, calendar hides past weeks, London guides honest hero), score 72.4 flat, decisions: unanswered guest messages (Norwood NYE, 15 Dec), importer pets fix, my-home slugs.

Deployed f36d2c5: Vercel READY; live stay.js has the quick dates code and the Canary Wharf business guide uses the Book Homes card with no hero photo (both 200).

## 2027-01-02 (Sat)

Data: 33 approved homes, average score 72.4 (flat); DB approved ids match data/listings.json (no listing changes since 22 Dec). No 1 Jan run logged. Since 31 Dec: 24 pageviews, 1 search (Manchester, from ChatGPT), 2 listing views, no reserve clicks, messages, bookings, enquiries or new hosts. On 1 Jan two Google visitors landed on the Christmas fixtures guide and three on the New Year's Day guide, both now past their dates.

Shipped:
1. **Season notes on 17 more finished guides.** Added `season_end` + `season_note` to the Christmas fixtures, New Year's Day Liverpool, New Year's Eve Liverpool and Manchester, contractor Christmas, Chanukah Liverpool and Manchester, Shabbat over Christmas, Christmas checklist, Christmas dinner, Christmas family stay Liverpool, Christmas family visit Manchester, Christmas kids Liverpool, ELR Santa Specials, Liverpool Christmas market, late-November weekends and Becher Chase guides. Each note links to the current guide (January 2027 fixtures, January events, winter guides, /contractors/liverpool, /kosher-homes, Grand National). 14 show from today; Shabbat over Christmas (after 2 Jan), Christmas market (after 3 Jan) and Christmas kids (after 9 Jan) appear by themselves on later builds. No facts changed, last_updated left.
2. **Meta descriptions never end mid-phrase.** build_listings.cut_words returned a cut with no "..." when there was no room, so the Salford hub read "Total prices, no" and Prestwich contractors "company receipts, no". It now keeps whole sentences when they fill at least 60% of the limit, else cuts at a word and always leaves room for "...". 85 pages changed (hubs, contractor hubs, host area pages, listings, guides); no description on the site now ends without ".", "...", "?", "!" or ")".

Checked: check_pages on 16 pages at 390px and 1280px all ok; season notes render on the changed guides; no em/en dashes added. Build used cached listings (build box cannot reach Supabase; cache matches DB).

Findings for Eli: none new. Earlier ones stand (Norwood NYE and 15 Dec unanswered guest messages, calendar imports, duplicates 16/40 and 17/29, £199 placeholder prices, importer pets setting, listing 42 street name, my-home slugs).

Backlog:
- Week of 4 Jan: compare reserve_click dates=0 vs quick=1 on phones.
- Still seasonal without notes: Knowsley Safari winter, Chester Christmas market day trip, Everyman/Philharmonic/Royal Court Christmas shows, Southport Christmas, St George's Hall skating, Dunham Massey Christmas trail; mixed content, needs a per-guide date check before adding notes.
- Unread guest messages: host-portal "unanswered message" banner (host side only).
- Monday summary (4 Jan): top 3 (next-free date suggestions, season notes on finished holiday guides, clean meta descriptions / London guides honest hero), score 72.4 flat, decisions: unanswered guest messages, importer pets fix, my-home slugs.

Deployed 8c19609: Vercel READY; live Christmas fixtures guide shows the Season update note (200).
