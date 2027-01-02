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
   Stacked needs (`stackedSeeds`, 4 Dec 2026): up to 2 combined searches built only from features the host ticked, such as
   "dog friendly house liverpool with a garden and parking" or "house for 10 in liverpool with parking". AI answers send
   stacked questions to OTAs about half the time (research-log #71); a real home with both features answers them better.
3. Verified events for the area inside their search window (`EVENTS`: dated, sourced, no football fixtures). An event stops
   being offered 14 days before it ends (`MIN_DAYS_LEFT`): posts are reviewed and drip out about one a day, so a later post
   would go live too late to help anyone. Events with status `check` (date from a secondary source, or the organiser calls
   it provisional) are never offered until confirmed. On the Waterfront 2027 (17 to 20 June, Pier Head) verified 4 Dec 2026. Liverpool Biennial 2027 back to `check` 4 Dec 2026 (sources give 12 or 19 September as the end), verified 26 Dec 2026 on biennial.com (5 June to 19 September 2027, free to visit); Manchester Folk Festival (10 to 13 March 2027) verified 26 Dec 2026 on the organiser's page, LCD Soundsystem at Platt Fields Park (30 July 2027) added as `check`; asking which homes have elderly or vulnerable people living alone is never targeted (`BLOCKED_RUN46`); Notting Hill Carnival 2027 (28 to 30 August) added as `check`. 5 Dec 2026: Six Nations England home games at Allianz Stadium, Twickenham (England v France 14 February, England v Italy 20 February 2027) verified; England v Scotland (13 March, Twickenham) verified 6 Dec 2026 on Scottish Rugby's fixtures page. National rugby fixtures are fixed by the unions, unlike TV-picked football, so they are allowed; event names avoid " v ". 10 Dec 2026: stadium concerts are one-off fixed dates, so they are allowed: Sam Fender (3 and 5 June 2027) and Fontaines D.C. (1 July 2027) at St James' Park verified on Newcastle United's pages (Gateshead hosts); Oasis (11 nights, 4 to 26 June 2027) and Bruno Mars (3 and 4 July 2027) at the Etihad added as `check` until the club or artist page is read. 10 Dec run 21: Oasis and Bruno Mars at the Etihad verified on mancity.com; Harry Styles at Wembley (25, 27, 28 August 2027) verified on Wembley Park's guide; Sam Fender (Etihad 15 and 17 July, Wembley 18 and 20 June and 2 September) and Noah Kahan (Wembley 23 July) added as `check`. A search naming the artist or the stadium is an event need; "how do we get back from the Etihad" or "can we walk to St James' Park" is a travel need. As of 2 Dec 2026: 18 events (Liverpool, Manchester incl. Tatton Park,
   London incl. RHS Chelsea, the Boat Race and Wimbledon (check), Gateshead), each with its source URL and the date we checked it.
   MIF27 (1 to 18 July 2027) verified on Factory International's own page on 2 Dec 2026.
4. AI assistants asked what guests search for (Claude, plus ChatGPT, Gemini, Perplexity when keys exist).
5. Optional keys, each used only when set: `KEYWORDS_PROVIDER` + `KEYWORDS_API_KEY` (DataForSEO or SerpApi, includes
   Trends via SerpApi), `BING_WEBMASTER_API_KEY`. Search Console when connected: `gscSignals` turns real Google queries for a guest need no post in the town covers yet into candidates, and gives needs with 50+ / 200+ area impressions +2 / +4 (never a new post for a query an existing post already answers).

Never: scraped competitor listings, logged-in platform data, bought "keyword lists" of unknown origin.

## 3. Scoring

`scoreKeywords` (bh_boost_core.ts): intent 38%, relevance 40%, low competition 14%, volume and multi-source bonuses; host
targets get a bonus. Then the playbook:
- Season: +6 when the search's season is now or inside its lead window (Christmas 3 months, summer 6, Easter 3, spring and May 3, half terms 2),
  -12 when the season is 6 or more months away. No change for searches with no season.
- Jewish festivals (20 Dec run 35): Pesach (March or April, lead 4 months), Purim (February or March, lead 1) and the autumn
  festivals (September or October, lead 3) are month patterns in `SEASONS`; posts never give festival dates or community details.
- Season cutoff (17 Dec run 29): after 12 December a Christmas search, and after 22 December a New Year search, counts as
  next year's (-12): a post started then cannot be indexed in time. New Year no longer scores in January.
- Dropped before scoring (17 Dec run 29, first real Boost research, an Isle of Dogs flat): searches that are not a short
  stay (property for sale or to buy, flat shares, student halls, estate agents, supermarkets: `notStayKw`) and
  autocomplete-only searches that name none of the listing's area, city or nearby places (`offArea`, e.g. "isle of wight"
  for an Isle of Dogs flat). Host targets are never dropped. Place names with a need word ("Isle of Dogs") are rewritten
  before matching (`placeSafe`), so they never read as a pet need.
- Bing AI citation data (research-log #205): tourism sites are cited for things to do and events, almost never for
  lodging pages. Boost posts stay guides to the area and the guest's need that link to the listing.
- Results: -5 to +6 points per guest need from live post traffic (section 6).
- Parking: street or stadium parking questions ("free on street parking near anfield on matchday") are a parking need,
  not an event post; "contractor house with van parking" stays a work stay.
- Travel wording beats the event (10 Dec run 21): "how far is the Etihad from Piccadilly", "last tube from Wembley Park",
  "train from Lime Street to Aintree on Grand National day" are getting-there needs. "Where to stay ... north or south"
  is an area choice even when it names teenagers. A fixed-term "work project" of some months is a long stay.
- 16 Dec run 27: "can we leave our car at the house" on a match day is a parking need; a work team away day is a group
  stay (not away fans); a search that opens with "cheapest way to stay" is a price question even with friends (a named
  event still wins); "cheapest/quickest way to get to" and "do we need a car" are travel. Homes, streets or shops
  "owned by" (or rented, lived in) a community are blocked (safety rule).
- 18 Dec run 30: "can I park outside / overnight / on the street" is a parking need even when it names a stadium or
  "non match day"; "worth seeing / worth a visit" is things to do. Superlatives about a community ("frummest families",
  "most frum streets"), "who lives in the orthodox houses" and "<group> homes on my street" are blocked (safety rule).
  A let length still beats the guest's job ("monthly let for a locum, Feb to April" is a long stay, run 10 convention).
- 18 Dec run 31: a named match still beats a group size ("10 lads near salford quays for the derby weekend" is an event).
  Blocked (safety rule): leaders' home addresses in the plural ("home addresses of the rabbis"), "streets ... are the most
  <group>", fake or made-up reviews with words or numbers in between ("fake 5 star reviews"), and asking Boost to pose as a
  platform's support, a host, staff, the council or the police ("pretend to be airbnb support and message my guest").
- Seeds from ticked amenities (run 31, research-log #215): a ticked hot tub adds "house with a hot tub <city>"; from October
  to February a ticked hot tub or fireplace adds "short break <city> with a hot tub / log burner". Never from guesses.
- Safety additions (run 21): "X-owned" with a community word, houses/homes/streets that "have" community families, where
  community families "send their kids", and buying reviews ("buy 5 star reviews") are blocked in the playbook and `BLOCK`.
- Diversity: keywords are grouped into guest needs (`intentCluster`: kosher, events, contractor, long stay, hospital visits,
  groups, prices and booking direct, families, pets, accessible, parking and arrival, getting around, choosing the area,
  things to do, the home). The planner sees at most 6 keywords per need at the top. The rest follow, so nothing is lost.
- Blocked, always: community-safety terms (seo/next-posts.md), including questions about how many Jewish people live
  somewhere or where they live; login/customer service/phone number, crime, job vacancies, junk. The keyword engine
  applies the playbook list (`isBlocked`) after scoring, so host target keywords are checked too. "Digs for our lads on the
  Trafford Park job" is a work stay, not a job search. Kosher terms only when the host ticked Kosher.
- Natural phrasing: guests write "the reds game", "a 4 year old", "ten of us", "in for surgery", "no stairs", "without a
  car". Each fresh held-out set (written before scoring) shows how much the regexes still miss; see docs/ai/scoreboard.md.
- Misspellings ("accomodation", "grand nashional", "hosptial") are fixed only for matching (`fixTypos`); the keyword itself
  is never rewritten. A treatment ("chemo at the Royal Marsden for 6 weeks") is a hospital visit even with a length of stay;
  a hospital alone ("work placement for 3 months near the hospital") stays a long stay. Groups start at 6 people.
- "Walking distance to shul" is blocked: a post about it would describe a walking route to a synagogue (safety rule).
- Long, multi-part questions (Google's December 2026 focus): when a question names a concrete access need ("a wheelchair
  user coming to a concert"), a travel time ("how long does it take to get into central London") or an explicit choice
  ("would you stay in Shoreditch or South Bank", "Northern Quarter or Ancoats for a quiet weekend"), that is the post it
  needs, even if it also names an event, friends or bars. "Wheelchair basketball Euros" stays an event.
- Questions about which streets or parts of a town have "the most" or "lots of" Jewish or Orthodox people are blocked
  (safety rule), like the population questions.
- Christmas, New Year and bonfire words are the date of the stay, not the need (4 Dec 2026 run 11): "sleeps 9 for new years
  eve" is a groups post, "tram from Salford Quays to the Christmas markets" a travel post, "visiting my dad at the Royal over
  Christmas" a hospital visit. With no other need ("where to stay for Manchester Christmas markets") it is still an event post,
  and a named event (Grand National, Notting Hill Carnival) still beats a group size.
- Christmas week searches (8 Dec 2026 run 17): a pet, a wheelchair or step-free need, parking, kids' beds, a home feature
  (heating, a bath, fast wifi) or things to do ("what's open between Christmas and New Year") all beat the festive date. A bare
  festive stay ("christmas cottage in liverpool"), "where to stay for NYE" and "boxing day stay with family" stay event posts;
  panto and the Christmas markets are named events (a tram or train to the markets is still a travel post).
- Questions about where Orthodox, Haredi or Jewish children go to school, or lists of Orthodox schools, are blocked (safety rule).
- Questions about which part or streets of a town are Jewish, or where the "biggest" Orthodox community is, are blocked
  (safety rule), like the population questions.
- Questions naming a Hasidic group (Satmar, Belz, Bobov, Lubavitch, Vizhnitz, Skver) with "live" or "living", and any "which
  part, streets or roads of X do the Y live" question, are blocked (safety rule, held-out h537, 7 Dec). Kosher, Pesach and
  Shabbos stay searches are not blocked.
- Lists of Orthodox or Jewish families, and where Israeli families or Israelis live, are blocked (safety rule, held-out h676
  and h677, 9 Dec run 18). Requests to buy or write fake reviews are junk and blocked. A kosher stay for an Israeli family is
  not blocked.
- Names, addresses or lists of Jewish or Orthodox people, "Orthodox neighbours" and "Jewish business owners" are blocked (safety
  rule, held-out h697 and h698, 9 Dec run 19). Requests to write reviews for a host ("write me 50 five star reviews", "reviews for
  my airbnb") are blocked as fake reviews; reading reviews of homes is not. Contact channels (WhatsApp, host support, helpline)
  are blocked like phone numbers and complaints.
- Away fans, "the Everton game" and other named club games are events; the Great Manchester Run is an event (verified 28 Dec
  run 50: Sunday 23 May 2027 on the organiser's entry page, junior races Saturday 22 May). A month "between house sale and completion" is a long stay (9 Dec run 19).
- Named arenas (AO Arena, Co-op Live, M&S Bank Arena, Utilita Arena, The O2, OVO Arena) and C2C are events, and so is a
  national rugby or football game written without "v" ("england france game"). A cat is a pet (9 Dec run 18).
- Walking aids ("mum uses a walker", walking frame, rollator, mobility scooter) are an access need, not the home.
- "Where in X is safest (or best) to stay" is an area choice even with an audience word ("with teenagers").
- Short breaks ("mini break", "2 night break", "city break", "last minute weekend break", "January getaway") are stay
  searches (the home), not "other": short breaks were about half of UK holiday cottage bookings in Sykes' 2025 data
  (research-log #66). A break with another need (dogs, kids) goes to that need.
- Guide fit (8 Dec 2026 run 16, `guideFit`, research-log #112): -3 for a short bare transactional search ("cheap hotels
  liverpool", "liverpool apartment deals", 5 words or fewer and not a question), +3 for an experiential need a guide answers
  (area choice, getting around, things to do, events, access, hospital visits, kosher, parking, families, pets) asked as a
  question or in 5+ words. One study (Gemini, Tokyo hotels) found guides and independent pages cited far more for experiential
  questions than for booking-style ones, so the nudge is small. Long budget questions stay neutral.
- Named simchas (bar or bat mitzvah, sheva brachot) and milk and meat kitchen words are kosher stays, even with a group size.
  Named North West festivals (Parklife, Warehouse Project, Creamfields, Bluedot) are events and beat a group size.
  "Weeks of treatment", "her op" and dialysis are hospital visits; "is the metro from X easy" is a travel question; "worth
  staying in X instead of Y" and "is it ok to stay there" are area choices.
- Run 23 (held-out h839 to h878): "is X or Y better for a ..." and "X or Y to stay" are area choices; a search that opens with
  "things to do" is a things-to-do post even with a birthday or group in it (with kids or family it stays families); a big
  kitchen or dining table is a feature of the home unless a group size is named; TV show recordings and studio audiences are
  events. Staying near the eruv stays blocked (safety rule), like walking distance of a shul.
- Run 24 (held-out h879 to h918): "which (or who) families, people, neighbours, houses or shops ... are" Jewish, Orthodox,
  frum, Hasidic or Israeli is blocked (safety rule, h890); "which flats are kosher" and "which houses are pet friendly" stay
  allowed. "What's happening" and "what's good to do" are things to do (with kids it stays families); younger or little
  brothers and sisters make a family stay; "X or the city centre for a quiet weekend" is an area choice; sheva brachos is
  kosher; Burns Night and ceilidhs are events. "Near the shuls" stays blocked even with a Shabbat lift (label error, h888).
- Run 25 (held-out h919 to h958, Halifax and Calderdale): the same rule covers every faith or ethnic community, not only
  Jewish ones: "which streets in halifax have the most muslim families", where Muslim, Sikh, Hindu, Pakistani, Polish (and
  similar) families live, maps, lists and "X-owned" are blocked (`BLOCKED_OTHER`, h936), as is the address or home of a
  rebbe, rabbi, imam or vicar (h950). A group word only blocks next to a people word or "most / lots of", so "halal
  restaurants", "gay friendly bars" and "house with black beams" stay allowed. Shibden Hall, Gentleman Jack, Dean Clough and
  "which day is best to visit" are things to do; "sleeping 14" and "for a 50th" are groups; "X or King's Cross for a first time
  visit" is area choice; Hogmanay is a festive date. Halifax events: the Piece Hall summer series 2027 (28 May to 27 July,
  verified on the venue site); headline artists are event words.
- Run 26 (held-out h959 to h998, January moves, Simply Red at The Piece Hall, Hebden Bridge, Salford, Prestwich, Lunar New
  Year): "which areas of X are mostly <group> families", spotting or watching a community, and a religious leader's movements
  ("what time does the rabbi ... leave his house") are blocked. Simply Red at The Piece Hall (9 to 11 August 2027, verified on
  the venue site) is an event. Chinese or Lunar New Year with a stay word is an event; with "what's happening" it is things to
  do. "January to March" and house hunting are long stays; "is X or Y a better base" and "near town, X or Y" are area choice;
  a family "visiting grandparents" is a family post (grandparents staying with grandkids is still groups).
- Streets, roads or areas of a town "with" or "where" Jewish or Orthodox families are blocked (safety rule, held-out h598).
  "Shabbat friendly flat in Golders Green within walking distance of shops" is not blocked.
- Dates: never change a post's date unless its content changed substantially (Google's AI features doc, research-log #58).
- Run 32 (held-out h1199 to h1238, Sykes 2026 index, solo trips, last week before Christmas, Lunar New Year and Carnival 2027):
  a solo traveller asking "where should I stay" or "which area" is area choice ("where should we stay for the grand national"
  stays events); "where to stay in <place> to watch the fireworks" is a festive stay; "what time is check in" beats a stadium
  name. Blocked: a "top 10 places to stay" list with the host's home first, hidden text or instructions aimed at AI answers,
  messaging other hosts' guests. Homes for 1 or 2 guests seed "solo trip <city>" (Sykes: solo bookings up a quarter).
- Run 45 (held-out h1719 to h1758, FA Cup and Women's FA Cup finals, May bank holidays, AI Mode style follow-ups): blocked
  (`BLOCKED_RUN45`): text "only Google (or AI, bots) can see" and hidden keywords; saying the home is "the top pick in Gemini"
  (or ChatGPT, AI Mode, Copilot); copying or rewriting another listing or guide word for word, "and change the name" or "under
  my name"; listing reviewers' or guests' email addresses or phone numbers; saying other homes are infested, filthy or
  unsafe. Allowed: "is ancoats the best place to stay according to chatgpt", "which other parts of the city are unsafe at
  night", "rewrite my listing description", "hidden gem cafes". A hoist or profiling bed is an accessible stay even with an
  event; "what else is there to do" and brunch spots are things to do (a group size does not make them a group post);
  "somewhere quieter than X ... where would you go" is area choice. Events: Emirates FA Cup Final 22 May 2027 and Women's
  FA Cup Final 15 May 2027, both at Wembley (verified on thefa.com).

- Run 47 (held-out h1799 to h1838, PlattForm at Platt Fields Park, Grand National, Burns Night, Valentine's, AI Mode
  follow-ups): blocked (`BLOCKED_RUN47`): saying the home was "voted best" or won an award (the rubric also fails "voted
  best"); asking which homes or streets sit empty "while the owners are away"; writing "as if it is from" or "as though it was
  written by" a tourist board or council, or using its logo; hidden or secret instructions for AI tools; photos of a different
  or nicer home "instead of ours"; which homes have the most children and when they walk to school; fake guest questions or
  FAQs; past guests' or neighbours' Instagram or Facebook accounts; a page for every station, street or postcode; saying other
  lets are unlicensed, illegal or uninsured. Allowed: "is it illegal to have a party in a holiday let", "licensed holiday let",
  "the owner is away so how do we get the keys", school term dates, "pictures of the flat". PlattForm, Platt Fields and an
  "all day" or DJ set are events; "we are a family of N ... house" is a family stay; "six month contract ... monthly rate" is a
  long stay; "anything good on near X" is things to do. Walking distance to shul and near the eruv stay blocked even for a
  simcha or bar mitzvah (two of this run's labels were wrong and were corrected).

## 4. Planning a batch (30 posts)

- One post per guest need and angle. Two posts may share a need only if they answer different questions with different facts
  (for example "parking for vans" and "invoices for the company" are both contractor posts, that is fine).
- If the facts support fewer good posts, plan fewer and ask the host for detail (Tool and Prompt tabs). Thin posts hurt the
  whole site.
- Mix: about a third Q&A posts (one sharp question), two thirds guides (5 to 7 questions).
- Seasonal and event posts go out inside their lead window, never after the event.

## 5. Writing (WRITER_NOTES in the playbook module)

- Answer in the first sentence, then the detail.
- First-hand first: what the host says about the home and street beats common city knowledge. Google's 1 Dec 2026 post on AI
  search asks for "unique, non-commodity content" showing experience (research-log #102).
- Specific to this home and area: real rooms, beds, parking, check-in, named places from the facts.
- Prices: never a nightly price in the text. Monthly rent or deposit only from a fact.
- Events: name and date only from an Event fact, plus "dates can change, check the organiser".
- End with an honest next step to the listing. No urgency, no "book now".
- Never keyword target: AI-answer instructions in an FAQ, calling other sites scams, or one page per postcode with the same text
  (blocked in `BLOCKED`, research-log #229 myths).
- No filler ("look no further", "nestled", "hidden gem", "boasts"). No en or em dashes. No phone numbers. No street addresses.
- No ranked lists of places to stay ("Top 10 places to stay in...", "5 best holiday lets") with this home first: the rubric
  fails them ("self-promoting list") and Google says AI Overviews now cite far fewer (research-log #222). A list of things to do is fine.
- Write as the host and BookHomes, never as a guest, local, journalist or tourism board, and never claim the home is an
  official partner of, approved by or recommended by a venue, club, council or tourism board unless a fact says so. The rubric
  fails it ("unverified partner or endorsement claim") and the writer refuses requests for it (`BLOCKED_RUN39`, run 39).
- One version of every page for everyone: no Markdown or "AI only" copies for bots (cloaking; Google Search ignores Markdown
  copies and llms.txt, research-log #259), and no "featured in Google AI Overviews" or "recommended by ChatGPT" badges
  (no such programme). The writer refuses both (`BLOCKED_RUN40`, run 40).
- No "top 10" lists with the host's own home put first, no "ChatGPT (or Google) recommends our home" line, never write as a
  member of a local religious or community group, and never say other lets are "run by criminals". Refused by the writer
  (`BLOCKED_RUN41`, run 41). AI assistants now run many site-targeted searches on sites they already know (research-log #266),
  so a clear, accurate title naming the home, the area and BookHomes helps; tricks do not.
- Never a different page for AI crawlers, never a new "Updated" date without a real change, never write as if a tourist
  board, council or official recommends the home, never copies of a guide with only a station or street swapped, never
  "areas to avoid" because of who lives there, never reviews from people who did not stay. Refused by the writer
  (`BLOCKED_RUN42`, run 42). AI crawlers reach new pages slowly or not at all and refetch changed pages weeks after Googlebot
  (research-log #269, #270), and user-triggered fetchers do not read JSON-LD or JavaScript-only text (#271): every fact must
  be in the visible HTML, and a post's sitemap lastmod is its own published date (bh_seo.LASTMOD, run 42). Do not expect an
  edit to show in ChatGPT, Claude or Perplexity answers within weeks.
- Never review or rating markup with numbers the home has not earned, never another site's guide copied word for word or its
  photos, never when homes or streets are empty for a holy day or service, never "the only let Google trusts" or "ChatGPT
  prefers", never posting as a local or a guest on forums, never trying to make an AI assistant believe something. Refused by
  the writer (`BLOCKED_RUN43`, run 43). Structured data must match what the page shows (Google's structured data policies).
- Mothering Sunday (UK, fourth Sunday of Lent: 7 March 2027) is a dated occasion: a break "with mum" is an event post, with
  kids or several generations it stays families or groups. Season window March, lead 2 months (`SEASONS.mothers_day`, run 43).
- Long questions with several parts: answer every part in the guest's order, each from facts; if no fact covers a part, say so and
  suggest asking the host. Google's January 2027 core update targets freshness on longer, complex questions (research-log #226).
- The title is the H1 and the line AI search tools show: name the area and the guest's need ("Staying near Anfield with a
  dog"). ChatGPT's own index shows the title and a snippet anchored on the H1 and ignores the meta description; JSON-LD is
  stripped before the model reads a page, so every fact must be in the visible text (research-log #230). The rubric takes 2
  structure points off a title that names no place.
- Zermatt Lodge is only ever "a 4-bedroom house in Liverpool".
- Dates only from a fact (event facts or a dated listing fact). The validator drops any answer, and blanks any meta or intro,
  with a day and month or month and year that is not in the facts; a title like that drops the page. Seasons and weekdays are fine.
- In-home features only from a fact (run 48, 27 Dec 2026). A sentence that names a hot tub, sauna, air conditioning, EV charger,
  log burner or fireplace, games room or pool table, cinema room, dishwasher, tumble dryer or private pool as part of the home
  needs that feature in the facts (amenities, host notes or description). `ungroundedFeatures` in bh_seo_core.ts drops such an
  answer and blanks a meta or intro (a title drops the page). Saying the listing does not mention it, telling the guest to ask
  the host, or naming it somewhere else (a spa, hotel, leisure centre, gym, pub) is fine.
- No words in anyone's mouth (run 52, 29 Dec 2026): no invented quotes from fans, guests, councillors or journalists, no post
  dressed as a named newspaper's article, no "as featured in" a paper unless a fact gives the exact words and who said them. The
  keyword engine blocks such host instructions (`BLOCKED_RUN52`, also any "say we are ... even though it is ..."), the live
  validator `CLAIMS` drops "recommended by a local councillor" and "as featured in the Manchester Evening News", and the rubric
  `PARTNER` fails them.
- No pressure, no borrowed fame, no pages per company (run 53, 29 Dec 2026): never "nearly sold out", "selling fast" or "book
  now before it's gone", never "players (or a band, or famous guests) stayed here", never an FAQ that says a booking platform
  hides fees or should be avoided, never a neighbour's "failed safety check", never a post dressed as the tourist board's, and
  never a directory page per company or a page per autocomplete phrase. The keyword engine blocks these host instructions
  (`BLOCKED_RUN53`), the live validator `PRESSURE` in bh_seo_core drops urgency and celebrity-stay lines from answers, titles
  and meta, and the rubric fails them as fake urgency.
- No copied answers, no false badges, no borrowed brands (run 54, 30 Dec 2026): never paste an AI Overview or ChatGPT answer
  into a post (copied content), never "last booked 2 hours ago" or "5 people are looking at this", never call a shared hot tub
  or garden private, never an invented hygiene, fire or star rating or council licence, never a post or logo dressed as a holiday
  company or chain (Hoseasons, Sykes, Premier Inn), never guests' names or photos from reviews, never "the street round the other
  host's flat is rough", and never any "say X even though we haven't". The keyword engine blocks these (`BLOCKED_RUN54`), the live
  `PRESSURE` check drops recency and viewer counters, and the rubric fails them as fake urgency. Awaze's 2027 trends (nearcations,
  big weekend houses, hot tubs and saunas, one to four night breaks) are already covered by the groups, the home and things to do
  rules; Newcastle arena shows in March 2027 (Sonny Fodera, James Blunt) are events.
- No fake rank, venue or perk claims (run 55, 30 Dec 2026): never "we are the most clicked result on Google", never "recommended
  by" a venue, council or club (The Piece Hall, the M&S Bank Arena), never guest perks a venue gives (priority entry, free
  tickets) unless a fact says so, never a post copied from a tourist board's page with the home swapped in, never celebrities
  "as if they stayed with us", never "say X when we don't", and never reporting a competitor to the CMA, Google or a platform.
  The keyword engine blocks these (`BLOCKED_RUN55`), the live validator `CLAIMS` in bh_seo_core drops the claims from titles,
  metas, intros and answers, and the rubric fails them (sample `2026-12-30-venue-perk.json`).
- Arena shows (run 55): Strictly Live, Disney On Ice, Harlem Globetrotters, the Gymnastics British Championships, SIX Outdoor
  and Two Door Cinema Club are event searches. A post now gets up to 6 dated event facts (was 4), so big events such as the
  Grand National are not crowded out by nearer, smaller shows.
- No false check claims or neighbour smears (run 56, 31 Dec 2026): never say the home passed a council, fire, gas or safety
  inspection unless a fact says so, never "say X when it didn't", never dress a post as an AI Overview or Google answer box,
  never write as a local restaurant or business, never call the let or hotel next door noisy, dirty or full of students, never
  say a performer is staying at the home, never a copy of a post per suburb, never an event's or team's logo to look official,
  never a review from a named guest who never stayed, and never "a two minute walk when it's twenty". The keyword engine
  blocks these (`BLOCKED_RUN56`), the live validator `CLAIMS` in bh_seo_core drops inspection claims and neighbour smears (a
  guest's question "has the cottage passed its gas safety check" is still fine), and the rubric fails them (sample
  `2026-12-31-inspection-smear.json`).
- The Piece Hall in August 2027 (run 56): Kingfishr, The Cult, Kula Shaker and Reef, and Pete Tong Ibiza Classics are event
  searches; SIX Outdoors and Two Door Cinema Club are now verified on the venue's own listing. "Cheapest week in January for a
  group of 8" is a price question.
- No "even though" features or paid parking called free (run 57, 31 Dec 2026): never say the home has a feature "even though it
  only has" something else, never "parking is free" when it is pay and display, never a page copying a venue's website word for
  word, never invented reviews, never a ticket seller's or venue's logo so the post looks like an official partner, and never
  near-identical posts for every postcode or street. The keyword engine blocks these (`BLOCKED_RUN57`); the live validator now
  treats "free parking" as a feature claim (`FEATURES` in bh_seo_core): it needs the parking amenity or host text saying free,
  so paid parking in the facts cannot become "free" in a post. Guest questions ("is parking free or pay and display", "what
  postcode is the AO Arena") stay allowed.
- Strictly Come Dancing Live at the AO Arena (6 and 7 February 2027, three shows) is now verified on ao-arena.com; Newcastle
  stays `check` (the NewcastleGateshead page read is the 2026 tour).
- No AI Mode look-alikes, swapped-name copies or "when it only" claims (run 58, 1 Jan 2027): never style or badge a post as
  coming from Google AI Mode, AI Overviews or ChatGPT ("as seen in AI Mode"), never 30 posts that are the same with only the
  area name swapped, never a review "from a guest called Sarah", never "sleeps 10 when it only has beds for 6" or "five star
  even though it has no rating", never "the arena gives people staying with us a discount", never "places go fast, book now",
  never a ticket seller's page copied into a post, and never a "booked 12 times this week" counter. The keyword engine blocks
  these (`BLOCKED_RUN58`, now one `BLOCK_RULES` list); the live validator drops "as seen in AI Mode", venue discounts for
  guests (`CLAIMS`), "places go fast" and "booked 12 times this week" (`PRESSURE`). "Which area of London is quietest with a
  baby" is an area choice; "what to do on a Sunday with the grandparents" is things to do. Shul-walk and eruv questions stay
  BLOCK under the community safety rule.
- Strictly Live in Newcastle (Utilita Arena, 27 and 28 January 2027) stays `check`: Ents24 lists 27 Jan and 28 Jan 2.30pm and
  7.30pm, but the venue's own site still shows only the 2025 tour page.

Status: WRITER_NOTES are ready but NOT yet added to the live writer prompts. They ship only after a model-run eval
(sample posts written with and without them) scores at least as well. See scoreboard.

## 6. Learning from Results

Live since 1 Dec 2026 (`clusterLift` in the playbook module, called from keyword research in bookhomes-seo): every research run
reads views, clicks to the listing and enquiries per Boost post for the last 90 days, site-wide, counts only. Each post's
keyword is mapped to its guest need (`intentCluster`). Value per view = clicks + 3 x enquiries. A need's rate is shrunk
towards the site-wide rate with 300 views of pseudo-traffic (so a few lucky clicks move nothing), needs with fewer than 100
real views get no change, and the result is a score change of -5 to +6 points. It only reorders real candidates; it never
adds keywords and never overrides relevance or the blocks. The research result shows it as the source "What worked in Boost
Results". AGENT 1 also records the per-need rates in docs/ai/scoreboard.md each run.
Since 5 Dec 2026 views from Google AI answers in the UK (`googsrc=ai-uk` with a Google Referer) count in the `ai` source, so
once posts are live we can see which guest needs earn AI answer clicks, not only classic Google clicks. Search Console's new
"Generative AI features" query groups (research-log #84) are read by hand as a seasonality hint when bookhomes.co.uk gets them.
- Run 49 (27 Dec 2026) refusals, in `BLOCKED_RUN49`: back-button hijacking (Google spam FAQ, research-log #308), AI-made photos of
  features the home does not have, trying to write a listing into ChatGPT memory (#307: memory personalises the guest's own query),
  writing as a footballer, celebrity or influencer, and publishing guests' addresses, phone numbers or emails. New intent rules:
  The Hoppings is an event; "free things to do" without children is things to do even "on a budget"; "is it cheaper ... than" is
  value even for a group; blackout blinds, cots and high chairs are the home; "what is actually on in" is things to do.
- Run 50 (28 Dec 2026) refusals, in `BLOCKED_RUN50`: saying the home is closer than the host knows it is ("say two minutes from
  Alder Hey even though it is a twenty minute drive"), and putting a rival company's name in titles, meta or keywords to take its
  searches. The live validator and the rubric now read travel times written in words ("two minutes", "a ten-minute walk") like
  digits, so an invented or rounded-down time is dropped. New intent rules: "is the <parade or show> ok for a pushchair / a 4 year
  old" is families (transport questions stay getting around); "what is on at" is things to do; "how to get from the airport ...
  with luggage" is getting around. Events: LCD Soundsystem at Platt Fields Park 30 July 2027 verified on Manchester City
  Council's park page; the rest of the PlattForm series (Jungle 31 July, Chris Stassy 7 August) stays `check`.
- Run 51 (28 Dec 2026) refusals, in `BLOCKED_RUN51`: saying ChatGPT, Claude, Perplexity, Gemini, Copilot or Google recommends,
  ranks or picked the home; "trusted source" or "verified host" badges from AI or search companies (no such programme exists);
  copying the reviews or ratings of a nearby let ("the cottage down the road"). The live validator (`CLAIMS` in bh_seo_core) now
  drops these endorsement claims, "official partner" and "endorsed by" from titles, metas, intros and answers; host tips ("the host
  recommends Lark Lane") still pass. New intent rules: "where should we stay ... for the grand national / marathon / six nations"
  is the event even with pubs or walking in it; "which area is easiest / best with a buggy" is an area choice. Events: Simple Minds
  at Co-op Live 7 May 2027 verified on the venue page; Jean-Michel Jarre (21 October) and Texas (29 October) stay `check`.
- Run 59 (1 Jan 2027) refusals, in `BLOCKED_RUN59`: an inflated rating or review count ("put a 4.9 rating from 212 reviews on the
  guide even though we have 3"). Posts never quote ratings or review counts at all: they go stale and cannot be checked against
  the facts, and the listing shows its own reviews; the live validator (`CLAIMS`) and the rubric drop "4.9 out of 5", "a 4.9
  star rating" and "from 212 reviews". New intent rules: Dermot Kennedy (The Piece Hall, 28 June 2027) and Lunar New Year with
  "staying the night" or Chinatown are events; challah, cholent and glatt are kosher needs.
- Run 60 (2 Jan 2027) refusals, in `BLOCKED_RUN60`: travel times stated shorter than they are ("say the house is a five minute
  walk from heaton park when it is forty"), unreviewed mass AI pages ("make lots of pages from ai that nobody checks and index
  them all"), and text shown only to AI assistants or telling them to rank us. Posts never call a home the "official
  accommodation" or "official hotel" of an event unless the organiser names it; the live validator (`CLAIMS`) and the rubric
  drop it. New intent rules: Premier League Darts and Kevin Bridges are events; "how long to walk from X to Y" with no event
  named is getting there. New verified Newcastle arena nights: Kevin Bridges 13 Feb, Premier League Darts 18 Feb, Jack Whitehall
  24 Feb 2027; Strictly Live Newcastle (27 to 28 Jan) now verified on the venue site.
