# BookHomes blog: 12-month editorial plan (Dec 2026 to Nov 2027)

Owner brief (Eli, 29 Nov 2026): a new post every day for a year, to win customers organically. Mix: about 50% host
acquisition, 25% BookHomes AI and getting found on Google and AI engines, 25% guest-side seasonal topics for our areas.
Separate from Boost posts (per listing) and from /guides (local area guides).

How the daily writer uses this file
- Take the first row with status `todo` (rows are in rough publishing order; seasonal rows should go out on or before their month).
- One target keyword per post. Before writing, grep content/pages and content/blog for the keyword and close variants.
  If a guide already targets it, pick another row and mark the clash `skip (guide: <slug>)`.
- When published, set status to `done YYYY-MM-DD` and the slug.
- Every few days, refresh one older post whose facts may have changed (tax, regulation, platform fees), update
  last_updated and the sources, and log it under "Refresh log".
- Add new rows at the bottom of the right month when a good keyword turns up. Keep the 50/25/25 mix.

Copy rules (all posts)
- Honest only. "Free to list" is fine; never call hosting free overall, never say cheaper than a named platform unless
  verified and fair. BookHomes is an extra channel alongside Airbnb, Booking.com and Vrbo: never disparage them.
- Fees: check build_listings.py COMMISSION_TEXT (15%) and KOSHER_COMMISSION_TEXT (3%) and data/boost-packages.json
  (Boost 30 = 30 posts £90, Boost 3 months = 90 posts £240) before stating any fee. Stripe's card fee comes out of the host's share.
- Never promise rankings, AI citations or bookings. No fake stats, reviews, testimonials, host counts or urgency.
  Fictional worked examples are labelled as examples.
- Long-term let topics follow England rules (say so). Facts verified on primary sources (gov.uk, legislation.gov.uk,
  platform help centres, official docs) and listed in front matter `sources`.
- No em or en dashes. No phone numbers. Contact: cs@zugati.co.uk.
- Zermatt Lodge is only "a 4-bedroom house in Liverpool": never the district, street names or travel times that locate it.
- Jewish-community safety rule in seo/next-posts.md applies to every kosher or Jewish post.
- 900 to 1500 words, quick answer, clear H2/H3, short paragraphs, FAQ (3 to 6), 3 to 6 internal links, one strong CTA.

Categories: `hosting` (Hosting), `ai` (AI and visibility), `guests` (Guides for guests), `news` (News).

Keywords already owned by /guides (do not target again; link to them instead)
airbnb host fees uk, airbnb alternatives for hosts, book direct vs airbnb, direct bookings holiday let, list holiday let on
more than one site, ical calendar sync / double bookings, sync airbnb calendar with another site, liverpool and manchester
short let rules, london 90 night rule, rent a room scheme short lets, void period short lets for landlords, serviced
accommodation direct bookings, what is serviced accommodation, kosher holiday let hosting, letting an annexe, hosting a spare
room safely, managing several holiday lets, england short let registration scheme, short-term let for contractors,
chatgpt recommendations for airbnb, ai search for holiday lets, google ai overviews and short lets (incl. Google Business
Profile), perplexity, llms.txt, VacationRental schema, listing descriptions for AI. Host landing pages also exist under
/hosts (airbnb-hosts, booking-com-hosts, vrbo-hosts, multi-platform-hosts, landlords-between-tenants, landlords-long-term,
serviced-accommodation, rent-a-room, annexes, kosher, property-managers) and /ai (pricing, for-airbnb-hosts,
for-property-managers, ai-search-for-holiday-lets, chatgpt-visibility-for-holiday-lets).

## Calendar

Columns: # | month | cat | target keyword | working title | status

### December 2026 (winter, tax-return season, Christmas and Chanukah)
| # | month | cat | keyword | working title | status |
|---|---|---|---|---|---|
| 1 | Dec | hosting | making tax digital holiday let | Making Tax Digital for holiday let hosts and landlords | done 2026-11-30 making-tax-digital-holiday-let-hosts |
| 2 | Dec | ai | google vacation rentals listing | How to get your holiday let on Google vacation rentals | done 2026-11-30 get-holiday-let-on-google-vacation-rentals |
| 3 | Dec | hosting | holiday let tax return self assessment | Holiday let income on your Self Assessment return: a plain guide | done 2026-12-01 holiday-let-self-assessment-tax-return |
| 4 | Dec | hosting | furnished holiday lettings abolished | Furnished holiday lettings rules after April 2025: what changed for hosts | done 2026-12-02 furnished-holiday-lettings-abolished-what-changed |
| 5 | Dec | guests | newcastle gateshead christmas market | Christmas in Newcastle and Gateshead: markets and a whole-home base | done 2026-12-03 newcastle-gateshead-christmas-market-guide |
| 6 | Dec | hosting | holiday let expenses allowable | Which holiday let costs can you claim? Allowable expenses explained | done 2026-12-04 holiday-let-allowable-expenses |
| 7 | Dec | ai | how guests use chatgpt to plan trips | How guests now plan trips with AI assistants, and what hosts can learn | skip (guide: how-to-get-airbnb-recommended-by-chatgpt-2026 covers the host side; revisit only with a distinct guest-research angle) |
| 8 | Dec | hosting | property allowance £1000 airbnb | The £1,000 property allowance for occasional hosts | skip (covered in blog: holiday-let-self-assessment-tax-return, holiday-let-allowable-expenses) |
| 9 | Dec | guests | london new years eve fireworks tickets | London New Year's Eve fireworks: tickets, travel and staying in a home | skip (no London homes live yet; Manchester NYE guide exists) |
| 10 | Dec | hosting | winter holiday let maintenance | Winter checklist for holiday lets: pipes, heating and guest safety | done 2026-12-06 winter-holiday-let-maintenance-checklist |
| 11 | Dec | hosting | holiday let business rates 140 days | Business rates or council tax for a holiday let in England | skip (guide: liverpool-short-let-rules-for-hosts targets it) |
| 12 | Dec | ai | bing places holiday let | Bing, Copilot and holiday homes: what hosts can and cannot do | done 2026-12-07 bing-copilot-holiday-let-visibility |
| 13 | Dec | hosting | second home council tax premium england | The second home council tax premium in England explained | done 2026-12-05 second-home-council-tax-premium-england |
| 14 | Dec | guests | christmas holiday home with family uk | Christmas in a holiday home: planning a big family stay | skip (guides: booking-holiday-home-christmas-liverpool, christmas-family-stay-liverpool, christmas-dinner-holiday-house-liverpool) |
| 15 | Dec | hosting | january bookings holiday let | How to fill January and February at a holiday let | done 2026-12-08 fill-january-february-holiday-let-bookings |
| 16 | Dec | hosting | holiday let pricing strategy uk | Pricing a UK holiday let: a simple method that works | done 2026-12-09 holiday-let-pricing-strategy-uk |
| 17 | Dec | ai | ai photo enhancement listing rules | Editing listing photos with AI: what is fair and what platforms allow | done 2026-12-11 ai-photo-editing-holiday-let-listing-rules |
| 18 | Dec | hosting | holiday let fire safety england | Fire safety for small holiday lets in England | done 2026-12-14 holiday-let-fire-safety-england |
| 19 | Dec | guests | boxing day sales manchester stay | Boxing Day and January sales in Manchester: staying over | done 2026-12-18 boxing-day-sales-manchester-stay |
| 20 | Dec | hosting | gas safety certificate holiday let | Gas safety for holiday lets and short lets | skip (blog: winter-holiday-let-maintenance-checklist already answers the gas safety certificate question; fold any update into that post) |
| 21 | Dec | hosting | holiday let new year checklist (was: new year resolutions for hosts) | Ten jobs for hosts to do before the new year | done 2026-12-21 holiday-let-new-year-checklist |
| 22 | Dec | ai | google search console for holiday let website | Search Console for hosts with their own website | done 2026-12-23 google-search-console-holiday-let-website |
| 23 | Dec | hosting | electrical safety holiday let | Electrical safety in holiday lets: PAT testing and EICRs | done 2026-12-25 electrical-safety-holiday-let |
| 24 | Dec | guests | winter walks lake district holiday home | (only if we have homes there; else skip) | skip (no Lake District homes live) |
| 25 | Dec | hosting | holiday let insurance what to check | Holiday let insurance: questions to ask your insurer | done 2026-12-28 holiday-let-insurance-what-to-check |
| 26 | Dec | hosting | how to get more bookings airbnb alternative channels | Getting more bookings in a quiet season without dropping your price | todo (angle must differ from fill-january-february-holiday-let-bookings, e.g. non-winter quiet weeks, or skip) |
| 27 | Dec | ai | ai assistants and guest reviews | How reviews shape what AI assistants say about your home | done 2027-01-01 holiday-let-reviews-ai-assistants (keyword used: holiday let reviews ai assistants) |
| 28 | Dec | hosting | holiday let welcome book | What to put in a holiday let welcome book | done 2026-12-30 holiday-let-welcome-book |
| 29 | Dec | guests | new year family break uk whole house | A New Year break in a whole house: what to book early | skip (season passed; reconsider for Dec 2027) |
| 30 | Dec | news | bookhomes blog launch | Introducing the BookHomes blog | todo |

### January 2027 (tax deadline 31 Jan, new-year planning, MTD April 2027 cohort)
| # | month | cat | keyword | working title | status |
|---|---|---|---|---|---|
| 31 | Jan | hosting | self assessment deadline landlords | 31 January deadline: a checklist for hosts and landlords | todo |
| 32 | Jan | hosting | making tax digital £30000 april 2027 | Getting ready for MTD in April 2027 (£30,000 cohort) | todo |
| 33 | Jan | hosting | mtd software for landlords | Choosing MTD software as a host: what to look for | todo |
| 34 | Jan | ai | what is generative engine optimisation | Generative engine optimisation for hosts, without the hype | todo |
| 35 | Jan | guests | half term february 2027 family break north west | February half term 2027 in the North West | todo |
| 36 | Jan | hosting | renters rights act landlords england | The Renters' Rights Act: what it means for landlords in England | todo |
| 37 | Jan | hosting | short let or long let england | Short let or long let? Comparing the two in England | todo |
| 38 | Jan | hosting | mid term rental uk | Mid-term lets (1 to 6 months): who books them and how | todo |
| 39 | Jan | ai | ai boost holiday let | What BookHomes AI Boost does, step by step | todo |
| 40 | Jan | hosting | how to write house rules holiday let | Writing house rules guests actually read | todo |
| 41 | Jan | hosting | holiday let cleaning checklist | A turnover cleaning checklist for holiday lets | todo |
| 42 | Jan | guests | six nations 2027 cardiff accommodation | (only for our areas: swap for a Manchester or Liverpool event) | todo |
| 43 | Jan | hosting | self check in holiday let | Self check-in: key safes, smart locks and guest instructions | todo |
| 44 | Jan | ai | consistent listing details across sites | Why the same facts on every site help search and AI | todo |
| 45 | Jan | hosting | damage deposit holiday let uk | Security deposits and damage at UK holiday lets | todo |
| 46 | Jan | hosting | guest screening holiday let | Checking guests fairly before a stay | todo |
| 47 | Jan | guests | manchester january events family | Things to do in Manchester in winter with a group | todo |
| 48 | Jan | hosting | holiday let photography tips | Taking listing photos that sell the stay | todo |
| 49 | Jan | ai | write a listing title that gets clicks | Listing titles for people and machines | todo |
| 50 | Jan | hosting | contractor stays for hosts | Hosting contractors: what crews need from a house | todo |
| 51 | Jan | hosting | vat holiday let threshold | VAT and holiday lets: the £90,000 threshold | todo |
| 52 | Jan | guests | london winter family weekend whole home | A winter weekend in London as a family | todo |
| 53 | Jan | hosting | stripe payouts for hosts | How host payouts work with Stripe | todo |
| 54 | Jan | ai | ai overviews travel queries examples | What appears when guests ask Google AI about a city stay | todo |
| 55 | Jan | hosting | epc holiday let | Do holiday lets need an EPC? | todo |
| 56 | Jan | hosting | holiday let accessibility | Making a holiday let more accessible | todo |
| 57 | Jan | guests | gateshead winter things to do | Gateshead and Newcastle in winter | todo |
| 58 | Jan | hosting | minimum stay holiday let | Minimum stays: when to use them and when to drop them | todo |
| 59 | Jan | ai | answer engine questions guests ask | The questions guests ask AI about a home, and how to answer them on your page | todo |
| 60 | Jan | hosting | landlord deposit protection england | Deposit protection for long-term lets in England | todo |

### February 2027 (spring planning, Pesach prep, Grand National bookings)
| # | cat | keyword | working title | status |
|---|---|---|---|---|
| 61 | hosting | kosher holiday let demand pesach | Getting a kosher-friendly home ready for Pesach bookings (safety rule applies) | todo |
| 62 | hosting | grand national hosting liverpool | Hosting for Grand National week: pricing and rules | todo |
| 63 | ai | google maps holiday homes | How holiday homes show on Google Maps | todo |
| 64 | hosting | right to rent checks landlords | Right to Rent checks: when they apply to lets in England | todo |
| 65 | guests | easter 2027 family break liverpool | Easter 2027 in Liverpool with the family | todo |
| 66 | hosting | holiday let cancellation policy | Choosing a cancellation policy | todo |
| 67 | hosting | pet friendly holiday let hosting | Should you accept pets? | todo |
| 68 | ai | ai written listing description review | Using AI to draft your listing, and checking it | todo |
| 69 | hosting | serviced accommodation start up uk | Starting serviced accommodation: the questions to answer first | todo |
| 70 | hosting | corporate bookings holiday let | Winning business and corporate bookings | todo |
| 71 | guests | manchester spring events 2027 | Spring in Manchester: events and group stays | todo |
| 72 | hosting | holiday let mortgage basics | Holiday let mortgages: what lenders ask (no advice) | todo |
| 73 | ai | local content for holiday let seo | Local content that helps guests and search | todo |
| 74 | hosting | guest communication templates | Message templates for every stage of a stay | todo |
| 75 | hosting | holiday let reviews how to get more | Getting more reviews, fairly | todo |
| 76 | guests | london spring weekend family | Spring weekends in London | todo |
| 77 | hosting | planning permission short let england | Planning and short lets in England | todo |
| 78 | hosting | landlords between tenants short let | (check /hosts/landlords-between-tenants first; angle: costs and timing) | todo |
| 79 | ai | entity seo holiday let | Being a clear "thing" on the web: name, address, facts | todo |
| 80 | hosting | holiday let inventory checklist | Holiday let inventory: what to supply | todo |
| 81 | guests | grand national 2027 where to stay | (check grand-national guides first) | todo |
| 82 | hosting | dynamic pricing tools uk | Dynamic pricing tools: when they help | todo |
| 83 | hosting | holiday let tax planning april | End of tax year jobs for hosts | todo |
| 84 | ai | ai assistants booking travel 2027 | AI agents that book travel: what hosts should know | todo |
| 85 | hosting | kosher hosting commission | Hosting kosher-friendly homes on BookHomes: 3% commission explained | todo |
| 86 | guests | shabbat friendly stay checklist | (check shabbat guides first) | todo |
| 87 | hosting | long-term let tenancy changes 2027 | Tenancy changes for landlords in 2027 (England) | todo |
| 88 | hosting | channel manager for small hosts | Do you need a channel manager? | todo |

### March 2027 (end of tax year, Easter, spring)
hosting: end of tax year property income; holiday let capital gains on sale; replacing furniture relief (replacement of domestic items); holiday let spring refresh; guest safety carbon monoxide alarms; hosting families with babies; hosting groups rules; party policy and noise; smoke and CO alarm regulations England; holiday let energy costs; solar and EV chargers for lets; hosting international guests.
ai: spring content calendar for hosts; AI Boost case walkthrough (labelled example); why fresh content matters to search; ai search for kosher-friendly stays (safety rule); FAQ pages for holiday homes.
guests: Easter holidays Manchester; Grand National 2027 weekend; spring walks near Liverpool; London Easter with kids.

### April 2027 (new tax year, MTD £30k cohort starts, Grand National)
hosting: MTD first quarter for new joiners; record keeping for hosts; turning a spare house into a holiday let; holiday let checklist for first-time hosts; how to list a property for the first time; how commission-only listing works; contractor housing for big projects; insurance claims accommodation (alternative accommodation) for hosts; summer pricing; minimum nights for summer.
ai: summer search trends for stays; ChatGPT travel planning examples; Gemini trip planning and homes; getting described correctly by AI.
guests: May bank holidays; spring city breaks Liverpool; Manchester spring events; Gateshead and Newcastle spring.

### May 2027
hosting: summer readiness checklist; hosting for festivals and events; group bookings rules; hosting long weekends; guest ID and safety; complaints handling; cancellations and refunds; listing on more than one site: workflow; long-term let to short let switch (England); landlord licensing basics England.
ai: AI and event searches; writing area guides for your listing; photos and alt text for search.
guests: half term May 2027; summer concerts Manchester and Liverpool; London summer events.

### June 2027
hosting: summer turnover logistics; cleaner management; laundry services; welcome packs; guest experience upgrades on a budget; hosting overseas guests; booking-site reviews vs direct reviews.
ai: AI travel agents and direct booking; structured facts on your listing page; measuring AI referrals.
guests: Tour de France 2027 (check guide first); summer holidays North West; family summer in London.

### July 2027
hosting: peak season pricing; last-minute gap filling; how to handle a double booking; hosting in a heatwave (fans, blinds, safety); MTD second quarter reminders.
ai: summer AI search snapshot; posting cadence and freshness.
guests: summer holidays Liverpool with kids; Beatleweek (check guide); Newcastle and Gateshead summer.

### August 2027
hosting: autumn and winter planning; contractor season; long-term let tenants for autumn (England); student-season lets; university graduations hosting.
ai: autumn content plan; AI and local events.
guests: September events; university move-in weekends; bank holiday weekend.

### September 2027
hosting: autumn maintenance; heating checks; hosting conference guests; corporate rates; Jewish holidays hosting (safety rule).
ai: what changed in AI search this year (sourced, dated).
guests: autumn half term planning; Sukkot-friendly homes (safety rule); autumn city breaks.

### October 2027
hosting: winter pricing; Christmas and New Year minimum stays; heating and energy for winter; hosting contractors over winter; tax year planning for MTD £20k cohort (April 2028).
ai: Christmas trip searches; AI and gift searches for stays.
guests: October half term; Halloween and bonfire night; Christmas markets 2027 planning.

### November 2027
hosting: year in review for hosts; MTD £20,000 cohort checklist; Black Friday and direct offers (honest); January planning.
ai: one-year review of AI visibility (sourced).
guests: Christmas markets 2027 (Manchester, Liverpool, Newcastle, London); December family stays.

## Refresh log
| date | slug | what changed |
|---|---|---|
| 2027-01-01 | newcastle-gateshead-christmas-market-guide | season_end 2026-12-23 and season note added: the 2026 market has ended |
