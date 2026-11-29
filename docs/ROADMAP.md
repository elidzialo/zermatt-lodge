# Book Homes roadmap (Liverpool first)

Goal: be the easiest place to book a whole home in Liverpool. Same feel as Airbnb, but with the things guests and hosts keep asking Airbnb and Booking.com for.

## What people complain about

- **Guests:** surprise fees at checkout, high cleaning fees plus a list of chores, fake or inflated reviews, slow refunds and support, and no proper invoice for business stays.
- **Hosts:** Airbnb's move to a 15.5% host-only fee, late or missing payouts (Booking.com), little control over guest contact, and reviews that can be gamed.

Sources: [Kanebridge News on cleaning fees and chores](https://kanebridgenews.com/welcome-to-your-airbnb-the-cleaning-fees-are-143-and-youll-still-have-to-wash-the-linens/), [Fodor's on curfews and chores](https://fodors.fodors.com/news/tag/homestays), [Hostfully on the 15.5% host-only fee](https://www.hostfully.com/blog/airbnb-host-fees/), [Rental Scale-Up on Booking.com payouts](https://www.rentalscaleup.com/booking-com-does-not-pay-its-hosts/), [Inkl on Booking.com refunds](https://www.inkl.com/news/we-didnt-feel-safe-booking-com-users-face-battle-to-get-money-back).

What we already promise: no guest booking fee, total price shown up front, kosher filters, business-ready and work crew badges, VAT receipts, WhatsApp the host after booking, local guide links, date alerts, and real reviews only.

## Now (built in this round, front end only)

1. **Confirm and pay page.** Reserve opens a full "Confirm and pay" screen: your trip (dates and guests you can edit), your details, how you pay, the cancellation policy, and the price details next to a photo of the home. Back button and browser Back both close it.
2. **Price breakdown popover.** After a date search, tap the total on any card to see nights, discount, cleaning and "Booking fee £0".
3. **Flexible dates.** The search sheet has "Dates" and "Flexible" tabs. Flexible = a weekend, a week or a month, in the months you pick. We check the next few matching stays and show each home with its first free dates.
4. **Saved homes (wishlist).** Hearts now go to a "Saved" page at /saved. You can share the list with a link (WhatsApp or copy), and whoever opens it sees the same homes.
5. **What's on in Liverpool.** A rail on the homepage showing the newest event and seasonal guides, so guests can plan around a match, a race day or Christmas.
6. **Better empty state.** When no homes fit the dates, you get "Email me if dates free up" (uses the existing date alert) and one-tap fixes (clear dates, try flexible).
7. **Polish.** Loading skeletons while availability is checked, no layout jumps, smoother sheets.

## Next (needs some backend)

1. **Guest accounts** with saved homes and trips across devices (magic link login, no password).
2. **Host messaging** inside Book Homes, with WhatsApp as the default after booking.
3. **Reviews collection** - automatic review email 1 day after checkout (review page exists, needs the scheduled send).
4. **Group split-pay** - the lead guest pays a deposit, the group gets a link to pay their share before a deadline.
5. **Contractor long-stay quotes** - a short form (crew size, vans, start date, weeks) that goes to every matching host; host replies with a price and a VAT receipt is automatic.
6. **Map search with live prices** - redraw results when the map moves.

## Later

1. Multi-language (Hebrew, Spanish, Chinese first for match days and conferences).
2. Kosher/Shabbat practical guides (no shul addresses, eruv maps or community locations, see the community safety rule in seo/next-posts.md), linked from each listing.
3. Price alerts and "any weekend" email digests.
4. Host tools: smart pricing for Liverpool event dates, cleaner scheduling.

## Backend needed (for the backend agent)

Done by the backend agent: search returns price lines, pets and fee fields, check-in/checkout day rules, Airbnb import, iCal sync now, feedback chat.

Still open:
- **Date alert without a listing:** `POST /api/bh/listings {action:"alert"}` needs `slug`. The homepage empty state sends one alert per close-match home (max 3). A "any home in Liverpool" alert would be cleaner.
- **Flexible search in one call:** `GET ?action=search_flex&kind=weekend|week|month&months=2026-12,2027-01` returning the first free stay per listing. Today the front end makes up to 6 normal `search` calls.
- **Shared wishlists across devices:** needs guest accounts. For now the list is a link (`/saved?ids=1,2`).
- **Reserved paths:** add `saved` and `wishlists` to the reserved slug list in bookhomes-host and bookhomes-admin (front-end list already updated).
- **Admin overview:** KPIs are worked out in the browser from `overview`. A `stats` action (revenue, commission, occupancy by month) would keep it fast as bookings grow.

## Long-term lets (built 29 Nov 2026)

Hosts choose "Short stays (nightly)" or "Long-term let (monthly, find a tenant)" on the first screen of Add a listing.
Stored in `bookhomes.listings.business` (no new column): `business.rental_type` ("short" / "long") and `business.let`
(rent_pcm, deposit, available_from, furnished, bills, periodic, min_term_months, council_tax_band, epc_rating, pets_considered,
max_occupants, hmo_licence). Validated in `supabase/functions/_shared/bh_listing.ts` (deposit cap, bidding and "No DSS" wording).
Public: listing pages show "£X pcm", key facts and a "Request a viewing / Enquire" form (`let_enquiry` on bookhomes-messages, into the
host's Messages plus email). Hubs: `/long-term-lets`, `/long-term-lets/<area>` (bh_longlet.py), landlord page `/hosts/landlords-long-term`.
A long-term let has no nightly price (saved as null), so it can't be booked or paid for by the night.

TODO for Eli (decide, then tell the next agent):
- [ ] What do landlords pay for a long-term let? (free, a flat listing fee, a fee per tenant found, or a monthly plan). Nothing is charged
      today and no page mentions a fee. If it is free during launch, set `"free_to_list_during_launch": true` in `data/long-term-lets.json`
      and rebuild: the hub and the landlord page then say "free during our launch". Payments code is untouched.
- [ ] Should admin approval for long-term lets also check the EPC and council tax band before approving?
- [ ] Do we want Wales / Scotland / Northern Ireland lets? The form and pages follow the rules for England.
