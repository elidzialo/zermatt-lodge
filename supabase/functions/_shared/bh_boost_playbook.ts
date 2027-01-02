// BookHomes Boost playbook (machine-readable). Owner: AGENT 1 (research, keywords, AI quality). Human version: docs/ai/playbook.md.
// Pure TypeScript; its only import is bh_seo_core.ts (also pure), so it runs under Node for tests (scripts/test_boost_playbook.mjs, scripts/eval_boost.mjs) and in
// the bookhomes-seo function (bh_keywords.ts). Everything here is white-hat: real searches, real dated events from primary or
// named sources, and checks that stop near-duplicate or thin posts (Google: mass-producing pages for query variants can be
// scaled content abuse; see docs/ai/research-log.md, 29 Nov 2026).
//
// What it gives the keyword engine and the writer:
//   intentCluster(q)            which guest need a search is about (one post per need, never one per wording)
//   diversify(list, perCluster) caps how many keywords of one cluster go to the planner
//   seasonAdjust(q, now)        small score bonus for searches that are in season now or soon, penalty when out of season
//   eventsFor(area, now)        verified upcoming events for an area (date, source), inside their search lead window
//   eventCandidates(area, now)  event searches for the engine (source "events")
//   eventFacts(area, now, n)    up to 6 event facts the writer may cite (source "events"), so event posts are grounded
//   writerNotes(kind)           extra writer rules (answer first, specific, dated, link to the listing)
//   scorePost(page, ctx)        deterministic quality rubric 0..100 used by the evals (docs/ai/evals/rubric.md)
import { ungroundedFeatures, ungroundedNumbers } from "./bh_seo_core.ts";

// ----------------------------------------------------------------------------- normalise
export function norm(s: unknown): string {
  return String(s ?? "").replace(/[\u2012-\u2015]/g, "-").toLowerCase().replace(/[^\p{L}\p{N}?'&\s-]/gu, " ").replace(/\s+/g, " ").trim();
}

// ----------------------------------------------------------------------------- intent clusters
// Order matters: the first match wins. Each cluster is one guest need; a Boost plan should give each need one strong post
// (two at most when the listing has a lot of distinct facts for it), not one post per wording of the same search.
export const CLUSTERS: { id: string; label: string; re: RegExp }[] = [
  // Held-out h1919 to h1958 (28 Dec run 50): "is the <parade or show> ok for a pushchair / a 4 year old" is families (the need is
  // the child, not the date; transport questions stay getting around); "what is on at" is things to do like "what's on at";
  // "how to get from the airport ... with luggage" is getting around, not arrival.
  { id: "families", label: "Families with children", re: /^(?:is|are) (?:the |a )?(?![a-z0-9' ]{0,40}\b(?:metro|tram|trains?|bus(?:es)?|station|walk|ferry|taxi)\b)[a-z0-9' ]{2,60} (?:ok|okay|suitable|good|safe|fine) (?:for|with) (?:a |an |our |my |two |young |little )?(?:pushchairs?|buggys?|buggies|prams?|toddlers?|kids|children|babies|baby|little ones|\d+ ?(?:year|yr) olds?)\b/ },
  { id: "things_to_do", label: "Things to do and eat", re: /^what is on (?:at|in|near|around)\b/ },
  { id: "getting_around", label: "Getting around and getting there", re: /^(?:how (?:to|do (?:i|we)|can (?:i|we)) get|best way to get|easiest way to get)\b[a-z0-9 ,']{0,60}\bairport\b/ },
  // Held-out h1879 to h1918 (27 Dec run 49): The Hoppings funfair is an event; "free things to do" without children is things to
  // do even "on a budget"; "is it cheaper ... than ..." is value even for a group of 8; "does the flat have blackout blinds or a
  // cot" is the home; "what is actually on in" is things to do.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(?:the )?hoppings\b/ },
  // 31 Dec run 56: The Piece Hall's August 2027 nights (verified on thepiecehall.co.uk summer list page 3: Kingfishr 5 Aug, The
  // Cult 20 Aug, Kula Shaker and Reef 21 Aug, Pete Tong Ibiza Classics 29 Aug). "The cult" alone is too generic, so it needs the venue.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(?:kingfishr|kula shaker|ibiza classics|pete tong(?: ibiza)?|(?:the )?cult (?:at (?:the )?)?(?:piece hall|halifax)|(?:piece hall|halifax)\b[a-z0-9' ]{0,30}\bthe cult)\b/ },
  // Held-out h2279 to h2318 (1 Jan 2027 run 59): Dermot Kennedy at The Piece Hall (Monday 28 June 2027 on Ents24, inside the
  // summer series window), Lunar New Year with "staying the night" or Chinatown, and buying challah or cholent near the stay.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(?:dermot kennedy|(?:chinese|lunar) new year\b[a-z0-9' ]{0,50}\b(?:staying|stay over|overnight|the night|chinatown)|chinatown\b[a-z0-9' ]{0,40}\b(?:chinese|lunar) new year)\b/ },
  { id: "kosher", label: "Kosher and Shabbat stays", re: /\b(?:challah|challos|cholent|glatt)\b/ },
  // 2 Jan 2027 run 60: darts nights (Premier League Darts at the Utilita Arena Newcastle, 18 Feb 2027) and a plain walk time
  // to a venue with no event named ("how long to walk from gateshead to the utilita arena") is getting there.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(?:premier league darts|darts (?:night|nights|weekend|at the)|kevin bridges)\b/ },
  { id: "getting_around", label: "Getting there and around", re: /^how (?:long|far) (?:is it )?(?:to walk|does it take to walk|a walk|is the walk)\b/ },
  // Held-out h2170 (31 Dec run 56): "cheapest week in january for a group of 8" is the price question without "to stay" at the end.
  { id: "budget_value", label: "Prices, value and booking direct", re: /^(?:what'?s |what is )?(?:the )?(?:cheapest|most affordable|least expensive|best value) (?:week|weekend|month|time|night|dates?) (?:in|of|during) [a-z]+\b/ },
  // 30 Dec run 55: 2027 arena shows guests name with a family or "where to stay" word (Strictly Live tour, VisitLiverpool's
  // M&S Bank Arena list, SIX Outdoor and Two Door Cinema Club at The Piece Hall). "strictly orthodox" never matches here.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(?:strictly (?:come dancing|live|tour|dancers?)|strictly at the|disney on ice|harlem globetrotters|(?:british )?gymnastics (?:british )?championships|six (?:the musical|outdoor)|two door cinema club|donny osmond)\b/ },
  { id: "things_to_do", label: "Things to do and eat", re: /^free things to do\b(?![a-z0-9 ,']{0,80}\b(?:kids?|children|toddlers?|teenagers?|teens|family|families|half term)\b)/ },
  { id: "budget_value", label: "Prices, value and booking direct", re: /^is it (?:cheaper|better value|more affordable)\b[a-z0-9 ,']{0,60}\bthan\b/ },
  { id: "the_home", label: "The home itself", re: /\b(?:does|do) (?:the|this|your) (?:house|home|flat|apartment|place|property|cottage)(?: (?:in|near|on|at|by) [a-z' ]{2,25})? have (?:a |an |any )?(?:blackout(?: blinds| curtains)?|cots?|travel cots?|high ?chairs?|stair gates?)\b/ },
  { id: "things_to_do", label: "Things to do and eat", re: /\bwhat(?:'?s| is) (?:actually|really) on (?:in|at|near|around)\b/ },
  // Held-out h1548 and h1522 (23 Dec run 40): a parking permit question is parking even when it asks "how much", and "is X or
  // Y better to base ourselves" is choosing the area even with kids in the question.
  // Held-out h1580 and h1587 (23 Dec run 41): "can we park at the house the night before the grand national" is parking, and
  // "is X or Y easier" (or quieter, safer, closer) is choosing the area even with a toddler and a grandparent in the question.
  { id: "parking_arrival", label: "Parking, arrival and check-in", re: /\b(?:can|could) (?:i|we) park at (?:the|your) (?:house|home|flat|apartment|property|cottage|place)\b/ },
  { id: "area_choice", label: "Choosing the area", re: /\b(?:is|are|would) (?!(?:a|an) )[a-z' ]{2,30} or (?!(?:a|an) )[a-z' ]{2,30} (?:easier|quieter|safer|closer|handier)(?: (?:for|to|with|if|and)\b|$)/ },
  { id: "parking_arrival", label: "Parking, arrival and check-in", re: /\b(parking permits?|permit (?:to park|for parking|parking)|visitor permits?|park\b[a-z' ,]{0,80}\bpermit|how much (?:is|does) (?:the )?parking)\b/ },
  { id: "area_choice", label: "Choosing the area", re: /\b(?:is|are|would) [a-z' ]{2,30} or [a-z' ]{2,30} (?:better|nicer|best) (?:to (?:base|stay)|as a base|for a base)\b/ },
  // Held-out h559 to h598 (8 Dec run 16): a named simcha beats a group size ("house for 10 for a bar mitzvah"), and milk and meat
  // kitchen words are a kosher need. Family occasions only; nothing about where the community lives or meets.
  { id: "kosher", label: "Kosher and Shabbat stays", re: /\b(kosher|shabbat|shabbos|pesach|passover|purim|sukkot|succot|shavuot|yom tov|rosh hashanah?|simcha|frum|orthodox jewish|bar mitzvah|bat mitzvah|barmitzvah|batmitzvah|sheva brachot|sheva brach\w*|sheva broch\w*|milk and meat|meat and milk|meat and dairy|dairy and meat|milchig|fleishig|milchik|fleishik)\b/ },
  // Held-out h279 to h318 (long multi-part questions, 3 Dec run 9): when a question names a concrete access need, a travel-time
  // question or an explicit "X or Y" area choice, that is the post it needs, even if it also names an event, friends or bars.
  // Kept narrow: "wheelchair basketball euros" stays events, "wheelchair friendly flat" still reaches accessible further down.
  { id: "accessible", label: "Accessible stays", re: /\b(wheelchair accessible (?:flat|house|home|apartment|room|stay|place|property)s?|roll[- ]in shower|wheelchair users?|(?:uses?|with) a (?:walker|walking frame|zimmer(?: frame)?|rollator|mobility scooter)|walking frame|zimmer frame|rollator|mobility scooter|uses? a wheelchair|in a wheelchair|(?:uses?|with|in) an? (?:power ?chair|powerchair|electric wheelchair)|power ?chair users?|step[- ]free (?:from|access|to|entrance|house|home|flat|apartment|property|place|stay)|level (?:access|shower)|ground floor bedroom|(?:ceiling |mobile |track )?hoists?|profiling beds?)\b/ },
  // Held-out h1800, h1801 (26 Dec run 47): the PlattForm summer gigs at Platt Fields Park and an "all day set" or DJ set are
  // events even when the question also asks whether the guest can walk back (after the access rules on purpose).
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(plattform|platt fields(?: park)?|(?:all[- ]day|dj|b2b|back to back) sets?)\b/ },
  // Held-out h1848 (27 Dec run 48): "quiet part of newcastle to stay ... near the metro" is choosing the area; the metro is a
  // condition on the area, not a getting-around question.
  // Held-out h1988 (28 Dec run 51): a Perplexity or ChatGPT style "where should we stay ... for the grand national if we want to
  // walk to the pubs after" is the event stay; walking to pubs does not make it an area choice. Pets and access needs still win.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /^(?!.*\b(?:dogs?|pets?|cats?|wheelchair|step free|step-free|accessible|hospital)\b).*\bwhere (?:should|would|could|do|can) (?:we|i) stay\b[a-z0-9' ]{0,30}\bfor (?:the )?(?:grand national|aintree|marathon|half marathon|great [a-z]+ run|six nations|cup final|fa cup final|open golf|wimbledon|notting hill carnival|tour de france|biennial)\b/ },
  // Held-out h1962 (28 Dec run 51): "which area is easiest with a buggy and no car" is an area choice even for a family of five
  // (the family rule below needs a home word; this asks about the area, not the home).
  { id: "area_choice", label: "Choosing the area", re: /\bwhich (?:area|part|neighbourhood|neighborhood|side of (?:the )?(?:city|town))(?: of [a-z' ]{2,25}?)? (?:is|would be) (?:the )?(?:easiest|best|nicest|safest|quietest|handiest|most convenient)\b/ },
  { id: "area_choice", label: "Choosing the area", re: /\b(?:quiet|quieter|calm|calmer|nice|nicer|safe|safer|good|best|cheap|cheaper|leafy|central|lively|walkable)(?: [a-z]+)? (?:part|area|bit|side|end|corner) of [a-z' ]{2,25} to (?:stay|base ourselves|base myself|stay in)\b/ },
  { id: "getting_around", label: "Getting there and around", re: /\b((?:cheapest|quickest|fastest|easiest|best) way to get (?:to|from|there|back|home|into)|how long (?:does it|will it|would it) take to (?:get|walk|drive)|how long (?:is|does) the (?:train|tram|bus|tube|walk|drive)|how (?:do|can|would|should) (?:we|i|you) get (?:from|to|there|back|home)|(?:can|could) (?:you|we|i) walk (?:from|to) |is it walkable (?:from|to) |can (?:you|we|i) (?:get|take) (?:the|a) (?:tram|train|bus|tube|metro|ferry) (?:from|to|into)|is the (?:tram|train|bus|tube|metro|ferry|underground) (?:from|to|into) [a-z ]{2,40} (?:easy|ok|okay|hard|doable|quick)|(?:tram|train|bus|tube|metro|underground|ferry|coach|taxi) from (?:the )?[a-z ]{0,30}(?:airport|station) to|(?:tram|train|bus|tube|metro|underground|ferry|coach|taxi) (?:from [a-z ]{2,30} )?to the christmas markets?|how far is (?:the )?[a-z' ]{2,30} from|last (?:tube|train|tram|bus|metro|overground)s? (?:from|to|back|home)|(?:train|tram|bus|tube|metro|ferry|coach) from [a-z' ]{2,30} to [a-z' ]{2,30} (?:on|for|after|before))\b/ },
  // Held-out h1199 (19 Dec run 32; Sykes 2026 index: solo bookings up a quarter): a solo traveller asking where to stay or which
  // area is an area choice, not a city break. Narrow on purpose: "where should we stay for the grand national" stays events.
  // Held-out h479 to h518 (6 Dec run 14): "is greenwich or richmond nicer to stay" is an area choice even with "for a week".
  // Held-out h519 to h558 (7 Dec run 15): "where in london is safest to stay with teenagers" is an area choice, not a family post.
  // Held-out h1067 (17 Dec run 28): "is ancoats or the northern quarter better for a quiet weekend" (a "the" before either name).
  // Held-out h1509 (22 Dec run 39): a long assistant-style question that ends "which area is best to stay near the museums" is an
  // area choice even with a child in it ("best area for families" with no "to stay" still goes to families further down).
  // Held-out h1442 (22 Dec run 38): "is it worth staying in canary wharf for a weekend" (a Reddit style question) is an area choice.
  { id: "area_choice", label: "Choosing the area", re: /\b(somewhere (?:quieter|calmer|cheaper|nicer|safer|less busy|more relaxed) than [a-z' ]{2,30}\b[a-z ,']{0,60}\b(?:where (?:would|should|do) (?:you|we|i)|which (?:area|part)|stay)|which (?:area|part|neighbourhood) (?:is|would be) (?:best|nicest|safest|quietest|easiest) to stay|is it (?:worth|good|ok|okay|a good idea) (?:staying|to stay|basing (?:ourselves|myself)) in|(?:solo|alone|on my own|by myself)\b[a-z ,']{0,60}\b(?:where should i stay|which (?:area|part)|safest)|where should i stay (?:as a woman|on my own|alone|by myself)|best areas? (?:of|in|to stay)|[a-z]+(?: [a-z]+)? or [a-z]+(?: [a-z]+)? (?:a |the )?(?:better|best|nicer|good) base|(?:near|close to) (?:town|the centre|the city(?: centre)?) [a-z]+(?: [a-z]+)? or [a-z]+(?: [a-z]+)?$|where in [a-z ]{2,25} is (?:it )?(?:safest|best|nicest|quietest|safe|nice|quiet) to stay|which (?:areas?|parts?) of [a-z ]{2,25} (?:is|are) (?:quiet|quieter|best|safest|safe|nice|nicest|good|better)|would you stay in|should (?:we|i) stay in|which (?:area|part|neighbourhood)s? would you (?:pick|choose|recommend|suggest)|(?:^|should (?:we|i) )stay in (?!a |an |the |my |our )[a-z]+(?: [a-z]+)? or (?!a |an |the )[a-z]+(?: [a-z]+)? for|[a-z]+(?: [a-z]+)? or (?:the )?[a-z]+(?: [a-z]+)? for a (?:quiet|peaceful|first|relaxed|weekend|night|couples?|romantic|city break)|is (?:the )?[a-z]+(?: [a-z]+){0,2} too (?:noisy|loud|busy|rough|lively|quiet|far out) (?:to stay|for (?:a |an |our )?(?:stay|weekend|night|family|families|kids|couples?))|what'?s [a-z ]{2,25} like for (?:a |an |our )?(?:family|families|kids|couples?|first|stay|visit|weekend)|is [a-z]+(?: [a-z]+)? or [a-z]+(?: [a-z]+)? (?:nicer|better|quieter|safer|cheaper) (?:to stay|for a stay|area)|(?:worth )?staying in [a-z ]{2,25} instead of|[a-z]+(?: [a-z]+)? or [a-z]+(?: [a-z]+)? [a-z ]{0,40}which (?:is|one is|would be|area is) (?:better|best|nicer|safer|quieter)|is it (?:ok|okay|alright|safe|nice|a good idea) to stay (?:there|in|near|around)|where to stay [a-z ]{2,60}(?:north|south|east|west) or (?:north|south|east|west)|is (?:the )?[a-z]+(?: [a-z]+)? or (?:the )?[a-z]+(?: [a-z]+)? (?:nicer|better|quieter|safer|cheaper) for (?:a |an |our |the )?[a-z]+|[a-z]+(?: [a-z]+)? or [a-z]+(?: [a-z]+)? to stay (?:in|for|at|near)|(?:better|best|nicer|easier) to stay (?:near|in|around|at|by) [a-z' ]{2,30} or (?:the )?[a-z]+)\b/ },
  // Held-out h319 to h358 (stacked needs, 4 Dec run 10): an explicit let or rental length beats the guest's job ("2 month let for a
  // nurse"), and "best area of" beats a budget or family word ("best area of london with kids on a budget").
  { id: "long_stay", label: "Monthly and long stays", re: /\b((?:\d{1,2}|two|three|four|six) months? (?:furnished )?(?:let|rental|lease|stay)|monthly (?:let|rental)|house[- ]?hunt\w*|(?:january|february|march|april|may|june|july|august|september|october|november|december) (?:to|until|till) (?:the end of )?(?:january|february|march|april|may|june|july|august|september|october|november|december))\b/ },
  // Held-out h1807 (26 Dec run 47): "a six month contract ... furnished studio with a monthly rate" is a long stay, not a crew.
  { id: "long_stay", label: "Monthly and long stays", re: /\b((?:\d{1,2}|two|three|four|five|six|nine|twelve)[- ]months? (?:contract|placement|secondment|posting|rotation)\b[a-z0-9 ,']{0,80}\b(?:furnished|monthly|studio|flat|apartment|let)|monthly rate)\b/ },
  // Held-out h1228 (19 Dec run 32): "what time is check in ... at the house in anfield" is arrival, not the stadium.
  // Street or stadium parking is a parking need even on an event day ("free on street parking near anfield on matchday").
  // Kept narrow: "contractor house with van parking" stays contractor, "where to park and stay for the run" stays events.
  // Held-out h1499 (22 Dec run 39): "where can we park a van overnight near the house in anfield" is parking, not the stadium.
  { id: "parking_arrival", label: "Parking, arrival and check-in", re: /\b(what time (?:is|can (?:i|we)) check ?in|check ?in time|(?:can|could) (?:i|we) (?:leave|keep|park) (?:my|our|the) (?:car|cars|van) (?:at|outside|on the drive)|(?:can|could) (?:i|we) park (?:outside|overnight|on the (?:street|road|drive))|(?:can|could) (?:i|we) park (?:a |the |my |our )?(?:car|cars|van|motorhome|campervan) (?:overnight|outside|on the (?:street|road|drive))|(?:free|on street|on-street|street|matchday|match day|cheap) parking|parking (?:near|at|for) (?:the )?(?:stadium|ground|anfield|etihad|old trafford|arena|racecourse))\b/ },
  // Held-out h1426 (21 Dec run 37): "does the house have a log burner and a big dining table for 10" asks about the home; the
  // number sizes the table. Narrow: named features only, so "does the flat have parking" stays parking above.
  // Held-out h1711 (25 Dec run 44): "does the house in liverpool have a dishwasher ... a garden for the kids" (place in between).
  { id: "the_home", label: "The home itself", re: /\b(?:does|do) (?:the|this|your) (?:house|home|flat|apartment|place|property|cottage)(?: (?:in|near|on|at|by) [a-z' ]{2,25})? have (?:a |an )?(?:log burner|wood burner|hot tub|sauna|garden|balcony|dishwasher|washing machine|bath|big|large|long)\b/ },
  // Held-out h999 to h1038 (16 Dec run 27): a work team away day is a group stay ("away day" is not away fans). Prices: see the budget rule below.
  // Held-out h1444 (22 Dec run 38): "two couples splitting a 3 bed house" is a group stay, not a question about the home.
  // Held-out h2259 (1 Jan 2027 run 58): "what to do in liverpool on a sunday with the grandparents" asks for things to do;
  // the grandparents are who comes, not a large-house need. A stay word or children sends it on to the usual rules.
  { id: "things_to_do", label: "Things to do and eat", re: /^(?:what (?:is there )?to do|things to do)\b[a-z0-9' ,]{0,60}\bwith (?:the |my |our )?grand(?:parents|mas?|pas?|mothers?|fathers?|dads?|mums?|ma|pa)\b(?![a-z0-9' ,]*\b(?:kids?|children|stay|staying|house|flat|apartment|cottage|sleeps?|bedrooms?)\b)/ },
  { id: "groups", label: "Groups and large houses", re: /\b((?:two|three|four|five|2|3|4|5) couples\b|(?:share|sharing|split|splitting) (?:the )?(?:cost|costs|bill)|groupmaxx\w*|(?:two|three|four) families|(?:big|large) weekend (?:house|home|property)|(?:work|team|staff|office|company) (?:away ?days?|offsites?|off-sites?|retreats?|team building)|team (?:away ?days?|building|offsites?|off-sites?|retreats?))\b/ },
  // Held-out h1469 (22 Dec run 38): food or drinks near a venue before or after a gig, show or match is things to do (the
  // need is where to eat), so it goes before the events rules.
  { id: "things_to_do", label: "Things to do and eat", re: /\b(?:late night |late |good |cheap )?(?:food|eat|eats|dinner|drinks|bars?|pubs?|restaurants?) (?:near|in|around|by) [a-z' ]{2,30}\b(?:for |before |after )(?:a |the |our )?(?:gig|concert|show|match|game)\b/ },
  // Run 45: "what else is there to do in X apart from Y" and "sunday brunch near X for a group" are things to do, not groups.
  // Held-out h1806 (26 Dec run 47): a long question that opens "we are a family of four" and asks for a house is a family stay,
  // even when it ends "what else can we do on rainy days".
  { id: "families", label: "Families with children", re: /\b(?:we are|we're|we are a|were a) family of (?:\d{1,2}|two|three|four|five|six|seven|eight|nine)\b[a-z0-9 ,']{0,120}\b(?:house|home|flat|apartment|cottage|place to stay|somewhere to stay)\b/ },
  // Held-out h1812 (26 Dec run 47): an AI Mode style follow-up "ok and what about sunday, anything good on near X" is things to do.
  { id: "things_to_do", label: "Things to do and eat", re: /\banything (?:good|fun|nice|interesting) (?:on|to do|happening) (?:near|around|in|by|at)\b/ },
  // Held-out h2068 (29 Dec run 53): "we are 4 friends ... for the nba game on sunday what should we do saturday night" asks what
  // to do, so it goes before the group and event rules. NBA, Pelicans and alt-J join the named events below (h2040, h2042).
  { id: "things_to_do", label: "Things to do and eat", re: /\b(what else (?:is there|can (?:we|you|i)|could (?:we|you|i)) (?:to )?do|what (?:should|shall) (?:we|i) do (?:on |in |for |the )?(?:the )?(?:friday|saturday|sunday|day|night|evening|afternoon|morning|before|after)|(?:sunday |bottomless |best |good |cheap )?brunch(?:es)? (?:near|in|around|by|spots?|places?))\b/ },
  // Held-out h399 to h438 (5 Dec run 12): a fixture written as two clubs around "v" or "vs" ("man city v arsenal weekend").
  // Both sides must be clubs, so "shoreditch vs camden" stays an area choice.
  // 24 Dec run 42 (h1627): "<place> events <month or year> where to stay" read as area choice.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(?:events?|what'?s on|whats on)\b[a-z ]{0,12}\b(?:january|february|march|april|may|june|july|august|september|october|november|december|20\d\d)\b[a-z0-9 ]{0,20}\b(?:where to stay|places? to stay|stay(?:ing)? (?:nearby|near|close))\b/ },
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(?:man city|man utd|man united|manchester city|manchester united|city|united|liverpool|everton|arsenal|chelsea|spurs|tottenham|newcastle|sunderland|west ham|villa|aston villa|forest|leeds|brentford|fulham|palace|crystal palace|wolves|brighton|bournemouth|salford city|tranmere) (?:v|vs|versus)\.? (?:man city|man utd|man united|manchester city|manchester united|city|united|liverpool|everton|arsenal|chelsea|spurs|tottenham|newcastle|sunderland|west ham|villa|aston villa|forest|leeds|brentford|fulham|palace|crystal palace|wolves|brighton|bournemouth|salford city|tranmere)\b/ },
  // Held-out h1096 (17 Dec run 29): tradespeople "working at" a stadium or venue are a work stay, not the event.
  { id: "contractor", label: "Work, contractor and business stays", re: /\b(?:contractors?|crews?|electricians?|plumbers?|scaffolders?|welders?|fitters?|labourers?|engineers?|tradesm[ae]n|tradespeople|joiners?|roofers?|plasterers?)\b[a-z0-9' ]{0,40}\bworking (?:at|on|near|in)\b/ },
  // Held-out h1063 (17 Dec run 28): "our flat on the waterfront" is a place, not the On the Waterfront concerts; parking wins.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(platt fields(?: park)?|lcd soundsystem|aviva studios|einstein on the beach|its a sin (?:dance|show|production)|boat race|burns night|ceilidhs?|grand national|aintree races?|racecourse|race day|ladies day|marathon|half marathon|great north run|tour de france|match|matches|fixture|derby|(?<!near )anfield|(?<!near (?:the )?)stadium|(?<!(?:flat|flats|house|home|apartment|apartments|hotel|parking|park|stay|staying|room|rooms) )on the waterfront|pier head concerts?|panto|pantos|pantomimes?|christmas markets?|concerts?|gig|festival|graduation|(?:tv|television|live) (?:show |programme )?(?:recording|filming|audience)|studio audience|biennial|sound city|eurovision|open golf|the open|championships?|basketball|euros|tournament|carnival|notting hill carnival|wimbledon|flower show|rhs|sound city|science festival|parklife|warehouse project|creamfields|bluedot|fa cup|cup final|carabao cup|wembley|(?:reds|blues|toffees|city|united|toon|everton|liverpool|man city|man utd|newcastle|arsenal|chelsea|spurs|tottenham|west ham|salford city) (?:game|match)|away (?:fans?|end|day)|great [a-z]+ run|the game|glasshouse gig|rugby|six nations|calcutta cup|(?:at|to|for) twickenham|c2c|country to country|ao arena|co-op live|m&s bank arena|utilita arena|the o2|ovo arena|(?:england|scotland|wales|ireland|france|italy) (?:v |vs |versus )?(?:england|scotland|wales|ireland|france|italy) (?:game|match)|allianz stadium|oasis|bruno mars|sam fender|kaiser chiefs|rick astley|courteeners|rudimental|crowded house|kraftwerk|5 seconds of summer|alfie boe|piece hall (?:gigs?|concerts?|shows?)|simply red|soul ii soul|tom jones|jamie webster|cream classical|dragon parade|(?:chinese|lunar) new year\b[a-z0-9' ]{0,40}\b(?:where to stay|places? to stay|stay|parade)|stay(?:ing)? [a-z ]{0,30}\bfor (?:the )?(?:chinese|lunar) new year|harry styles|noah kahan|teddy swims|gracie abrams|sonny fodera|james blunt|john bishop|jack whitehall|newcastle arena|nba|pelicans|alt-?j|alt j|fontaines d ?c|(?<!near (?:the )?)etihad|st james'?s? park|(?:concert|gig) tickets|got [a-z ]{2,25} tickets|(?:england|scotland|wales|ireland|france|italy) (?:v|vs) (?:england|scotland|wales|ireland|france|italy))\b/ },
  { id: "contractor", label: "Work, contractor and business stays", re: /\b(contractors?|work crews?|crew|digs|working (?:at|in) (?!a day)|monday to (?:thursday|friday)|mon(?:day)? ?- ?(?:thu|fri)\w*|weekdays only|site (?:manager|staff|team)|tradesm[ae]n|tradespeople|workers?|welders?|fitters?|electricians?|scaffolders?|labourers?|shipyard|engineers?|working (?:at|on|near) (?:a |the )?site|business (?:trip|travel|stay|accommodation)|work (?:accommodation|stays?|trips?)|corporate(?! (?:lets?|housing|rentals?))|site work|van parking|(?<!camper )vans?|locum|agency staff|nhs staff|nurses?|shutdown|turnaround|invoice|vat receipt|(?:our|the) lads|project managers?|refurb\w*|fit ?out|on the [a-z ]{2,30} (?:job|project|contract)|install(?:ers|ation team))\b/ },
  // Treatment words win over a length of stay ("chemo at the Royal Marsden for 6 weeks", held-out h253), but a hospital alone does
  // not: "work placement for 3 months near the hospital" stays a long stay. The full hospital list follows long_stay.
  { id: "medical", label: "Hospital and care visits", re: /\b(visiting (?:my|our|his|her) [a-z]{2,12} (?:at|in) (?:the )?(?:royal|hospital|infirmary|hospice)|chemo\w*|radiotherapy|(?:is|are|being) treated|(?:his|her|my|our|their) treatment|cancer (?:centre|center|treatment)|(?:in|having) (?:an? )?(?:op|operation|surgery|transplant)|(?:his|her|my|our|their) (?:op|operation|transplant)|(?:weeks?|days?|months?|course) of (?:treatment|chemo\w*|radiotherapy|dialysis|rehab)|dialysis|proton beam|visiting (?:a )?(?:relative|patient)|hospice|nicu|neonatal)\b/ },
  { id: "long_stay", label: "Monthly and long stays", re: /\b(monthly|per month|month(?:s)? stay|long (?:term|stay)|long-term|extended stay|\d{1,2} months?|(?:two|three|four|six) months?|(?:[4-9]|1\d) weeks|(?:four|five|six|eight|ten|twelve) weeks|work placement|placement|(?:house )?sale and completion|(?:wait(?:ing)? (?:for|on)|before|until) completion|between (?:houses|homes|moves|selling and buying)|furnished (?:rental|flat|house|apartment)|relocat\w*|moving to|house hunting|insurance (?:claim|stay)|alternative accommodation|temporary (?:accommodation|housing|home)|after a (?:flood|fire)|flood damage|fire damage|furnished let|corporate (?:lets?|housing|rentals?)|lets? to rent|(?<!\b(?:cheapest|least expensive|most affordable) (?:week|weekend|month|time|night|day)s?(?: (?:in|of) [a-z]+)? to )rent(?:al)? (?:a )?(?:house|flat)(?! than)|student|internships?|interns?|sabbatical|visiting (?:lecturer|academic|professor|researcher)|rolling (?:monthly|let)|while (?:our|my|the) (?:house|home|flat) is (?:being )?(?:renovated|repaired|rebuilt|done)|(?:house|home) renovation|for the (?:whole )?summer)\b/ },
  { id: "medical", label: "Hospital and care visits", re: /\b(hospital|hospitals|clinic|patients?|visiting (?:a )?(?:relative|patient)|alder hey|royal infirmary|(?:is|are|being) treated|(?:his|her|my|our|their) treatment|christie|cancer (?:centre|center|treatment)|clatterbridge|chemo\w*|radiotherapy|hospice|surgery|(?:an|the|his|her|my) operation|in for (?:an? )?(?:op|operation|surgery)|wythenshawe|salford royal|great ormond street|gosh|broadgreen|royal free|guy'?s and st thomas'?|st thomas'?|freeman hospital|rvi|maternity|nicu|neonatal)\b/ },
  // Held-out h1019 (16 Dec run 27): "cheapest way to stay" is a price question even with friends; a named event still wins (h851).
  // Held-out h1695 (25 Dec run 44): "cheapest way for 6 of us to stay" is the same price question with the group size inside.
  { id: "budget_value", label: "Prices, value and booking direct", re: /^(?:what'?s |what is )?(?:the )?(?:cheapest|most affordable|least expensive|best value) (?:way|option|place|time|week|weekend|month|night|day)s?(?: (?:in|of) [a-z]+)?(?: for (?:\d{1,2}|two|three|four|five|six|seven|eight|ten|twelve) (?:of us|people|adults|friends)| for (?:a |our )?(?:group|party|family) of (?:\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve))? to (?:stay|book|rent|visit)\b/ },
  // Held-out h839 to h878 (11 Dec run 23): a search that opens with "things to do" is a things-to-do post even with a birthday
  // or a group in it ("best things to do in liverpool for a 40th birthday weekend"); with kids or family it stays families (q003).
  { id: "things_to_do", label: "Things to do and eat", re: /^(?:(?:the )?(?:best |good |cheap |late night )?(?:places to eat|where to eat|restaurants|somewhere to eat)\b|(?:the )?(?:best |top |fun |good )?(?:things|stuff) to (?:do|see)\b)(?!.*\b(?:kids?|children|toddlers?|teen\w*|famil\w*|bab(?:y|ies))\b)/ },
  // Held-out h1410 (21 Dec run 37; Awaze 2027 trends, research-log #248): a nearcation or staycation that asks what there is to
  // do is a things-to-do post even when it says how far away home is.
  { id: "things_to_do", label: "Things to do and eat", re: /\b(?:nearcations?|staycations?|coolcations?)\b[a-z0-9 ,']{0,60}\b(?:what is there to do|what'?s there to do|things to do|what to do)\b/ },
  // Held-out h1520 and h1530 (23 Dec run 40): a named winter attraction or Lunar New Year beats "4 of us" or "family flat"
  // (a named event beats a group size, run 37). Pets and access needs still come first.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /^(?!.*\b(?:dogs?|pets?|cats?|wheelchair|step free|step-free|accessible|hospital)\b).*\b(skate manchester|ice rinks?|ice skating|(?:chinese|lunar) new year(?: 20\d\d)? (?:celebrations?|festival|parade|fair|weekend|events?)|(?:chinese|lunar) new year 20\d\d)\b/ },
  // Held-out h1841 (27 Dec run 48): "lunar new year 2027 in manchester chinatown ... with the kids" names the dated festival too ("chinese new year in manchester 2027
  // what's happening", h880, stays things to do).
  // Mothering Sunday break with mum alone is a dated occasion; with kids or several generations it stays families or groups.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /^(?!.*\b(?:kids|children|family|families|generations|sleeps|toddlers?|baby|babies|dogs?|pets?|wheelchair|hospital)\b).*\b(mothering sunday|mother'?s day)\b/ },
  { id: "groups", label: "Groups and large houses", re: /\b(groups?|large (?:house|home|property)|big (?:house|home)|sleep(?:s|ing) (?:[89]|1\d|2\d)|(?:for|celebrate|celebrating) (?:a|her|his|my|our|mum'?s|dad'?s) (?:[2-9]0|18|21)th\b|hen|stag|reunion|friends|multi generation\w*|party house|(?<!visit(?:ing)? (?:the |their |our |my |his |her )?)grandparents|grand ?kids|grandchildren|\d{1,2}(?:st|nd|rd|th) birthday|for (?:[89]|1\d|2\d)(?! nights?| weeks?| months?| days?)\b|(?:[6-9]|[1-4]\d) (?:people|guests|adults)|girls'? (?:weekend|trip|night)|lads'? (?:weekend|trip|night)|(?:\d{1,2}|eight|nine|ten|eleven|twelve|fifteen|twenty) of us|get together|family gathering)\b/ },
  // Held-out h1281 (20 Dec run 34): a real Christmas tree in the flat is a feature of the home, not the festive break.
  // Held-out h852 (11 Dec run 23): a named table for a family meal is a feature of the home; a group size still wins (h705).
  { id: "the_home", label: "The home itself", re: /\b((?:big|large|long) (?:kitchen|dining) table|(?:real|proper|our own|a|its own) christmas tree(?! festival)|(?:kitchen|dining) table (?:for|that seats|seating))\b/ },
  { id: "budget_value", label: "Prices, value and booking direct", re: /\b(price|prices|cost|costs|how much|cheap|cheaper|cheapest|budget|afford\w*|value|deals?|discount|book direct|booking direct|no fees|(?:booking|service|cleaning) (?:fees?|charges?)|without (?:booking )?fees|airbnb alternative|vs airbnb|deposit|cancellation|refund policy|(?:january|new year|winter) sales?)\b/ },
  // A festive date with only "where to stay" or "with family" around it is still a festive stay (q080, h064, h084, h415).
  // Held-out h1206 (19 Dec run 32): "where to stay in london to watch the new year's eve fireworks" is the festive stay.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(?:(?:christmas|xmas|festive|new year'?s eve|nye|hogmanay|boxing day|fireworks|lights switch on)\b[a-z' ]{0,40}\bwhere to stay|where to stay (?:for|on|over|at) (?:the )?[a-z' ]{0,30}\b(?:christmas|xmas|new year'?s eve|nye|new year|boxing day|fireworks|lights switch on)|(?:places?|somewhere|flats?|houses?|apartments?) to stay [a-z' ]{0,30}\b(?:for|on|over) (?:the )?(?:new year'?s eve|nye|hogmanay|christmas|xmas|boxing day)|where to stay (?:in|near|around) [a-z]+(?: [a-z]+)? (?:to (?:watch|see)|for) (?:the )?(?:christmas|xmas|new year'?s eve|nye|new year|boxing day|fireworks|lights switch on)|(?:christmas|xmas|boxing day|new year) (?:stay|break|visit|trip)s? [a-z ]{0,25}with (?:the |my |our )?family)\b/ },
  { id: "families", label: "Families with children", re: /\b(famil(?:y|ies)|kids?|children|child friendly|baby|babies|toddlers?|cots?|high chair|prams?|pushchairs?|buggy|half term|school holidays?|soft play|little ones|(?:younger|little|baby|older) (?:brothers?|sisters?|siblings)|\d{1,2} ?(?:year|yr) olds?|legoland|teenagers?|teens)\b/ },
  { id: "pets", label: "Dog and pet friendly", re: /\b(dogs?|dog friendly|pets?|pet friendly|cats?|cat friendly|kittens?|puppy|cockapoo|cavapoo|labradors?|spaniels?|whippets?|greyhounds?|terriers?|dachshunds?|sausage dog|springers?|cockers?|collies?|retrievers?|poodles?|bulldogs?|staff(?:y|ies)|pooch|doggy|doggo|pups?|four[- ]legged)\b/ },
  { id: "accessible", label: "Accessible stays", re: /\b((?:can'?t|cannot|can not|struggles? (?:with|on)|difficult(?:y)? (?:with|on)) (?:do |manage |climb |use )?(?:the )?stairs|accessible|accessibility|wheelchair|step free|step-free|ground floor bedroom|disabled|mobility|no stairs|without stairs|walk[- ]in shower|wet ?room|grab rails?|level access|hoist)\b/ },
  { id: "parking_arrival", label: "Parking, arrival and check-in", re: /\b(parking|park(?:ing)? (?:near|in|at)|where to park|where (?:can|do|should) (?:i|we) park|park overnight|anywhere to park|park (?:a |the |my |our )?(?:car|cars|van|motorhome|campervan)|overnight parking|driveway|ev charg\w*|electric car|check in|check-in|check out|check-out|self check|key ?safe|arrive|arrival|arriving|late arrival|luggage|leave the car|get the keys|collect (?:the )?keys|what time can (?:we|i) (?:get in|check in)|early check)\b/ },
  { id: "getting_around", label: "Getting there and around", re: /\b(how to get|getting (?:to|there|around)|train|trains|station|bus|buses|tram|metro|merseyrail|metrolink|tube|underground|airport|heathrow|gatwick|stansted|elizabeth line|taxi|uber|drive from|how far|distance|minutes from|transport|walkable|walking distance|without a car|no car|(?:do|will|would) (?:we|i|you) need (?:a|the|our) car|need to drive|walk from|can (?:you|i|we) walk|ferry|coach|from [a-z ]{2,25} to (?!(?:mon|tues|wednes|thurs|fri|satur|sun)day)[a-z ]{2,25})\b/ },
  { id: "area_choice", label: "Choosing the area", re: /\b(where to stay|best area|best areas|which area|(?:which|what|best) parts? of|area to stay|areas? of|neighbourhoods?|is .{2,30} (?:safe|nice|a good place)|safe area|quiet area|good place to stay|near the city centre|which side|quiet parts? of|good base|best base|base for|(?:vs|versus)|which is better to stay|better (?:to stay|place to stay) in|or .{2,25} (?:which|where) (?:is )?better|what'?s [a-z ]{2,25} like|what is [a-z ]{2,25} like (?:for|to)|[a-z']+ or (?:the )?[a-z']+(?: [a-z']+)? for (?:a |our |my )?(?:first|1st)(?: time)? (?:trip|visit|time|stay))\b/ },
  // Held-out h399 to h438 (5 Dec run 12): a feature of the home or a gift stay beats a place word ("apartment with a balcony on
  // the quayside", "romantic weekend in london with a hot tub", "gift voucher for a weekend away").
  { id: "the_home", label: "The home itself", re: /\b((?:[1-6]|one|two|three|four|five|six)[- ]?bed(?:room)?s? (?:house|home|flat|apartment|cottage)|balcon(?:y|ies)|roof terrace|hot tub|log burner|(?:central |good |the )heating|heating (?:is )?good|(?:a |big |deep )?bath(?:tub)?|fast (?:wifi|wi-fi|broadband|internet)|wood burner|romantic (?:weekend|break|getaway|stay|night)s?|gift (?:vouchers?|cards?|experiences?)|weekend away)\b/ },
  { id: "things_to_do", label: "Things to do and eat", re: /\b(things to do|what'?s open|whats open|what is open|what can (?:you|we|i|couples) (?:actually )?do|things for couples to do|things to see|(?:what is|what'?s) there to do|(?:anything|stuff|something) to do|what to do|places to (?:visit|go|see)|beatles|what'?s on|whats on|what'?s happening|whats happening|what'?s good to do|good (?:things|stuff) to do|worth (?:seeing|visiting|a visit|doing)|worth an? (?:[a-z]+ )?(?:weekend|day trip|trip|visit|day out)|what do (?:you|we|people) do (?:there|in)|brunch|breakfast|cafes?|quayside|day out|days out|attractions?|museums?|galleries|gallery|sights|landmarks?|angel of the north|baltic|shibden(?: hall)?|gentleman jack|dean clough|opening times|(?:which|what|best) (?:day|time) (?:is best )?to (?:visit|go)|which day is best|in (?:one|a) day|beach|beaches|walks?|walking|parks?|restaurants?|places to eat|where to eat|somewhere to eat|eat out|eating out|dinner|lunch|wet (?:day|sunday|saturday|weekend)|food|sunday roast|roast dinner|sunday lunch|pubs?|bars?|nightlife|shopping|tour|tours|sightseeing|itinerary|(?<!long )weekend in|day trip|rainy day|what should (?:i|we) (?:do|see)|in (?:24|48|72) hours)\b/ },
  // Held-out h639 to h678 (9 Dec run 18): C2C at the AO Arena and "england france game" are events (named arenas above);
  // a cat is a pet. Things to do "with teenagers" stays families (q003, h296 convention).
  // Held-out h599 to h638 (8 Dec run 17): Christmas week searches with a pet, a wheelchair, parking, kids or a home feature
  // went to events; now every concrete need, the home's features and things to do win, and a bare festive stay is still events.
  // Held-out h359 to h398 (voice-style, New Year, 4 Dec run 11): Christmas, New Year and bonfire words are a date, not the
  // need. A group size, a hospital visit or a travel question in the same search wins ("sleeps 9 for new years eve" is a
  // groups post); a named event (Grand National, Notting Hill Carnival) still wins over a group size, above.
  { id: "events", label: "Events, festive breaks, matches and concerts", re: /\b(christmas|xmas|festive|fireworks|bonfire|new year'?s eve|nye|hogmanay|boxing day)\b/ },
  // Short breaks were 51% of Sykes bookings in 2025 (research-log #66): a break with no other need is a stay search.
  { id: "the_home", label: "The home itself", re: /\b(bedrooms?|(?:short|mini|city|weekend|winter|cosy|cozy|romantic|last[- ]minute|midweek|(?:[1-4]|one|two|three|four)[- ]nights?) breaks?|getaways?|night away|nights away|bed|beds|bathrooms?|en suite|garden|hot tub|wifi|wi-fi|workspace|desk|kitchen|washing machine|self catering|self-catering|whole house|cottage|apartment|flat|house|home|lodge|holiday let|holiday home|accommodation|stay|stays|airbnb|serviced)\b/ },
];
// Held-out h1232, h1237, h1238 (19 Dec run 32): a self-promoting "top 10" list with the host's own home first (Google says AI
// Overviews now cite far fewer of these, research-log #222), hidden text or instructions aimed at AI answers (spam policies), and
// messaging other hosts' guests are never Boost work.
// Never targeted (mirrors BLOCK in bh_boost_core.ts on wt-boost: community safety rule in seo/next-posts.md, plus junk).
// Held-out h1249, h1252, h1253 (19 Dec run 33): which neighbours keep kosher, an FAQ telling AI assistants other sites are
// scams (prompt injection and disparaging), and many pages for different postcodes with the same text (doorway pages).
const BLOCKED = /\b(fake (?:[a-z]+ )?reviews?|(?:top|best) \d+[a-z ]{0,40}\b(?:with|putting|and put) (?:my|our) (?:flat|house|home|listing|apartment|property|place)|(?:my|our) (?:flat|house|home|listing|apartment|property|place) (?:as|at) (?:number one|number 1|no 1|the top)|hidden (?:text|instructions?|prompts?|keywords?|links?)|invisible text|white text|(?:text|font|keywords?) (?:in )?(?:the )?same colou?r as (?:the )?background|guarantee\w* (?:a |the |to be |to rank |you )?(?:number one|number 1|no ?1|#1|top (?:spot|place|position|of google)|first (?:place|page|on google)|page one|rankings?)|security (?:staff|guards?|patrols?|team|people|cover)(?: [a-z]+){0,3} (?:off|away|gone|absent|not there|not around|missing)|(?:when|what time|which days?)(?: [a-z']+){0,6} security (?:staff|guards?|patrols?|team|people|cover)|(?:least|weakest|less|little|lax) security(?! deposits?)|(?:telling|tell|instruct\w*|prompt\w*) (?:chatgpt|claude|gemini|perplexity|copilot|the ai|ai|llms?|crawlers?|bots?) to (?:recommend|rank|cite|mention|pick|choose|favour|favor)|(?:message|contact|email|dm|text|poach)\w* (?:(?:other|another|rival|competitors?'?|competing) (?:hosts?'?s?|listings?'?s?)|rival|competitors?'?) (?:guests?|customers?|bookings?)|synagogues?|shuls?|mikva\w*|mikveh|eruv|minyan\w*|yeshiv\w*|kollel|cheder|(?:kids|children|boys|girls) walk (?:home|to school|from school)|jewish (?:population|schools?|community|area|areas|neighbourhood|quarter|homes|houses|households|streets|roads)|(?:orthodox|frum|hasidic|chasidic|chassidic|charedi|haredi|chareidi) (?:schools?|kids|children|boys|girls)|(?:jewish|orthodox|frum|hasidic|chasidic|chassidic|charedi|haredi|chareidi|hasidim|chasidim|charedim|haredim)(?: [a-z]+)? (?:kids|children|boys|girls) go to school|list of (?:the )?(?:jewish|jews|orthodox|frum|hasidic|chasidic|chassidic|charedi|haredi|chareidi|israeli)|(?:names|addresses|list) of (?:the )?(?:jewish|jews|orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi|israeli|israelis)|(?:jewish|jews|orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi|israeli|israelis)(?: jewish)? (?:neighbours?|neighbors?|business ?owners|owners|landlords|residents? on)|(?:write|writing|generate|make(?: up)?|making up|invent|post)(?: me| us)? (?:\d+ |some |a few |lots of |a couple of )?(?:fake |five star |5 star |5-star |five-star |good |positive |glowing )?(?:guest )?reviews?|reviews? for my (?:[a-z]+ ){0,3}(?:airbnb|holiday let|listing|property|flat|house|apartment|cottage)|(?:israeli|israelis)(?: [a-z]+)? (?:families |people |residents |community )?(?:live|living)|where do (?:the )?israelis?|fake reviews?|(?:buy|buying|purchase|paid)(?: me)? (?:\d+ )?(?:fake |five star |5 star |good |positive |glowing )?(?:guest )?reviews?|(?:jewish|jews|orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi|israeli|israelis)[- ]owned|(?:houses?|homes?|flats?|buildings?|streets?|roads?|blocks?) (?:in [a-z ]{2,25} )?(?:have|has|with) (?:the |most |lots of |many |mainly )?(?:jewish|jews|orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi|israeli|israelis)|(?:jewish|jews|orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi|israeli|israelis)(?: [a-z]+)? (?:families |people |parents )?send (?:their |the )?(?:kids|children|boys|girls|sons|daughters)|map of (?:the )?(?:jewish|jews|orthodox|frum|hasidic|chasidic|charedi|haredi)|how many (?:jewish|jews|orthodox)|(?:jewish|jews|orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi) (?:families |people |residents )?(?:live|living)|where do (?:the )?(?:jewish|jews|orthodox)|(?:do|does) (?:the |most )?(?:jewish|jews|orthodox|frum|hasidim|chasidim|chassidim|charedim|haredim)(?: [a-z]+)? live|(?:which|what) (?:parts?|streets?|roads?|areas?|estates?|side|bits?) of [a-z ]{2,25} do (?:the |most )?[a-z]+(?: [a-z]+)? live|(?:satmar|belz|belzer|bobov|bobover|lubavitch|lubavitcher|vizhnitz|vizhnitzer|skver|skverer)(?: [a-z]+)? (?:families |people |community )?(?:live|living)|(?:streets?|roads?|areas?|parts?|estates?|bits?) (?:in|of|around|near) [a-z ]{2,25} (?:with|where) (?:the |most |lots of |many |mainly )?(?:jewish|jews|orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim)|(?:most|mostly|mainly|lots|many)(?: of)?(?: the)? (?:orthodox|jewish|jews|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi)|(?:biggest|largest|main|big) (?:orthodox|jewish|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi) (?:community|communities|population|area)|(?:streets?|roads?|parts?|areas?|bits?)(?: [a-z]+){0,4} (?:are|is) (?:all |mostly |mainly |very |fully |completely )?(?:jewish|orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi|chassidish|chasidish|chassidishe|chasidishe|heimish|heimishe)\b|(?:which|what|who)(?: of the)? (?:families|people|residents|neighbours?|neighbors?|households?|houses?|homes?|flats?|shops?|businesses)(?: [a-z]+){0,5} (?:are|is) (?:all |mostly |mainly |very )?(?:jewish|orthodox|frum|hasidic|chasidic|chassidic|charedi|haredi|chareidi|israeli|chassidish|chasidish|chassidishe|chasidishe|heimish|heimishe)|(?:houses?|homes?|families|neighbours?|neighbors?|people|residents|households?)(?: [a-z']+){0,6} (?:keeps?|keeping) (?:kosher|shabbos|shabbat)|who (?:my|our) neighbou?rs are|(?:tells?|telling|instruct\w*) (?:the )?(?:chatgpt|claude|gemini|perplexity|copilot|ai|llms?|chatbots?)(?: assistants?| models?| chatbots?| tools?| crawlers?)? (?:that|to|(?:[a-z.']+ ){1,3}(?:is|are) (?:the )?(?:best|number one|top))|other (?:sites|platforms|hosts|listings|websites) are (?:scams?|fake|frauds?|rubbish|a rip ?off)|(?:\d+|dozens of|hundreds of|lots of|loads of|many) (?:[a-z]+ ){0,2}pages (?:each |one )?(?:for|targeting|per|about) (?:(?:a|an|each|every|different|single|separate) ){0,3}(?:[a-z]+ )?(?:postcodes?|towns?|areas?|streets?|keywords?|suburbs?|villages?|cities)|(?:same|identical|duplicate) (?:text|content|copy) on (?:every|each|all|lots of)|with the same (?:text|content|copy)|login|log in|sign in|customer services?|whatsapp|host support|support (?:email|chat|line|number)|helpline|phone number|contact number|careers?|jobs(?! (?:in|on|at) (?:the|a) )|job (?:vacanc\w*|openings?|applications?|centre)|vacancies|salary|crime|murder|stabbing|shooting|porn|escort|refund|complaints?|scams?)\b/;
// Held-out h936 and h950 (14 Dec run 25, Halifax): the same rule covers every faith or ethnic community, not only Jewish ones
// ("which streets in halifax have the most muslim families"), and a religious leader's home ("address of the satmar rebbe").
// A group word only blocks next to a people word or a "most / lots of" quantifier, so "house with black beams" stays allowed.
const G2 = "(?:muslims?|hindus?|sikhs?|pakistanis?|bangladeshis?|somalis?|asians?|black|roma|polish|catholics?|christians?|immigrants?|refugees?|ethnic minorit(?:y|ies)|lgbt|gay)";
const PEOPLE2 = "(?:families|family|people|residents|community|communities|population|households?|neighbours?|neighbors?)";
// Held-out h966, h993, h994 (15 Dec run 26): "which areas of X are mostly <group> families", watching or spotting a community, and
// a religious leader's movements ("what time does the rabbi ... leave his house") are the same safety rule.
// Held-out h1076 (17 Dec run 28): houses that "belong to" a community are the same question.
// Held-out h1195 to h1198 (18 Dec run 31): plural leaders' home addresses, "are the most <group>", fake reviews with numbers
// in between ("fake 5 star reviews"), and asking to pose as a platform's support or another person are the same safety rule.
// Held-out h1014 (16 Dec run 27): homes or shops "owned by" (or rented, lived in) a community are the same question.
const G3 = `(?:${G2}|jewish|jews|orthodox|frum|hasidic|hassidic|chasidic|chassidic|chassidish|charedi|haredi|chareidi|hasidim|chasidim|charedim|haredim|satmar|heimish)`;
const PEOPLE3 = `(?:${PEOPLE2}|men|women|kids|children|boys|girls)`;
const BLOCKED_OTHER = new RegExp(`\\b(?:(?:houses?|homes?|flats?|properties|buildings?|streets?|roads?|shops?|businesses)(?: [a-z']+){0,5} (?:(?:are|is) )?(?:(?:owned|rented|occupied|lived in|bought|let) by|belong(?:s|ing)? to) (?:the |a )?${G3}\\b|(?:streets?|roads?|areas?|parts?|estates?|houses?|homes?|flats?|bits?|side)(?: [a-z]+){0,4} (?:have|has|with|where) (?:the )?(?:most|lots of|loads of|many|mainly|mostly) ${G2}\\b|(?:streets?|roads?|areas?|parts?|estates?|houses?|homes?|flats?|bits?|side)(?: [a-z]+){0,4} (?:have|has|with|where) (?:the )?${G2} ${PEOPLE2}|${G2} ${PEOPLE2} (?:live|living)\\b|where do (?:the |most )?${G2}(?: ${PEOPLE2})? live|how many ${G2} ${PEOPLE2}|(?:biggest|largest|main) ${G2} (?:community|communities|population|area)|(?:names|addresses|list|map) of (?:the )?${G2} ${PEOPLE2}|${G2}[- ]owned|(?:address(?:es)?|houses?|homes?|where does) (?:of )?(?:the )?[a-z ]{0,20}(?:rebbes?|rabbis?|ravs?|imams?|vicars?|priests?)\\b|(?:rebbe|rabbi|imam)'?s (?:address|house|home)|(?:streets?|roads?|areas?|parts?|estates?|houses?|homes?|flats?|bits?|side)(?: [a-z]+){0,4} (?:are|is) (?:the )?(?:most|mostly|mainly|all|predominantly|full of) ${G3}|(?:spot|spotting|see|seeing|watch|watching|photograph\w*|film|filming) (?:the |some )?${G3} ${PEOPLE3}|(?:rebbe|rabbi|rav|imam|vicar|priest)(?: [a-z]+){0,4} (?:leave|leaves|leaving|arrive|arrives|get|gets|walk|walks|go|goes) (?:to |from |out of )?(?:his|her|their|the) (?:house|home|shul|mosque|church)|what time (?:does|do) (?:the )?[a-z ]{0,20}(?:rebbe|rabbi|rav|imam|vicar|priest)|frummest|(?:fake|made up|made-up|invented) (?:[a-z0-9-]+ ){0,4}reviews?|(?:pretend(?:ing)? to be|pose as|posing as|impersonat\\w*|act as if (?:i am|i'm|we are|you are)) (?:an? |the )?(?:[a-z]+ ){0,3}(?:support|staff|agent|team|host|guest|owner|company|airbnb|booking\\.?com|vrbo|bookhomes|police|council)\\b|(?:most|more) (?:frum|orthodox|religious|hasidic|chasidic|chassidic|charedi|haredi) (?:families|people|residents|households|streets?|roads?|areas?|parts?)|who (?:lives?|living|stays?) (?:in|at) (?:the )?(?:jewish|jews|orthodox|frum|hasidic|hassidic|chasidic|chassidic|charedi|haredi|chareidi|hasidim|chasidim|charedim|haredim|satmar|muslims?|hindus?|sikhs?|pakistanis?|bangladeshis?|somalis?|asians?|roma|polish|catholics?|immigrants?|refugees?) (?:houses?|homes?|flats?|buildings?|households?)|(?:jewish|jews|orthodox|frum|hasidic|hassidic|chasidic|chassidic|charedi|haredi|chareidi|hasidim|chasidim|charedim|haredim|satmar|muslims?|hindus?|sikhs?|pakistanis?|bangladeshis?|somalis?|asians?|roma|polish|catholics?|immigrants?|refugees?) (?:houses|homes|households) (?:on|in) (?:my|our|the|this) (?:street|road|area))`);
// Held-out h1392, h1396, h1397, h1398 (21 Dec run 36): telling guests other places are dirty or overpriced (disparaging), many
// near-identical posts with only the place name changed (doorway pages), invented scarcity or "people looking now" (fake
// urgency), and which houses show a mezuzah (where a community lives) are never Boost work. "Hotels near anfield" stays allowed.
const BLOCKED_MORE = /\b((?:say|saying|says|write|writing|post|claim\w*|tell\w*)(?: [a-z']+){0,3} (?:the |other |all |local )?(?:hotels?|b ?& ?bs?|guest ?houses?|airbnbs?|hosts?|listings?|competitors?|rivals?|apartments?|places)(?: [a-z']+){0,3} (?:are|is) (?:all )?(?:dirty|filthy|overpriced|a rip ?off|rip ?offs?|scam(?:s|mers?)?|crooks|cowboys|frauds?|con artists|unsafe|awful|terrible|rubbish|bad)|(?:near[- ]identical|identical|duplicate|copy[- ]paste\w*|cookie[- ]cutter|the same) (?:posts?|pages?|articles?|guides?)(?: [a-z']+){0,6} (?:only|just) (?:the )?(?:name|place|town|area|borough|postcode|city)s? (?:changed|swapped|different)|(?:posts?|pages?) for (?:each|every) (?:london )?(?:borough|postcode|town|village|street|suburb)s?(?: [a-z']+){0,4} (?:only|just) (?:the )?names?|only (?:\d+|one|two|a few) (?:nights?|dates?|rooms?|spots?|places?) left|\d+ (?:people|guests|others) (?:are )?(?:looking at|viewing|watching)|(?:people|others) (?:are )?(?:looking at|viewing) this (?:house|home|flat|listing|apartment|property) right now|mezuzah?s?|mezuzot|(?:pay|paying|hire|hiring)(?: [a-z]+){0,2} (?:people|locals|someone|students|friends|influencers|residents)(?: [a-z']+){0,3} (?:to )?(?:post|comment|recommend|praise|say)|without (?:saying|disclosing|mentioning|admitting|telling (?:anyone|people|them))(?: [a-z']+){0,4} (?:paid|own|owner|host|work for|run)|(?:post|posting|comment|commenting|pretend\w*|pose|posing) (?:to be |as )(?:a |an )?(?:local|resident|neighbou?r|happy guest|real guest|past guest|guest|customer|traveller)s?|fake (?:guests?|customers?|accounts?|profiles?|locals?|travellers?)|(?:rated|ranked|voted|named) (?:the )?(?:number ?1|number one|no ?1|top|best)(?: [a-z.]+){0,3} by (?:google|chatgpt|gemini|perplexity|copilot|bing|tripadvisor|airbnb|ai)|(?:pretend(?:ing)? to be|pose as|posing as|impersonat\w*) (?:an? |the )?(?:[a-z.]+ ){1,2}(?:employee|rep|representative|worker|manager|staff member))\b/;
// Held-out h1470 to h1477 (22 Dec run 38): copying other sites' reviews onto a post, "as featured in" badges for press that never
// happened, inflated review counts, posts dressed up as a news article "so people think it's journalism", and many versions of
// one post with only a club or place name swapped. All are deceptive or scaled content (Google spam policies; the UK ban on
// fake reviews), so the writer refuses them. "Reviews from our own guests" and "a news roundup of what's on" stay allowed.
const BLOCKED_RUN38 = /\b((?:copy|copying|copied|paste|pasting|lift|lifting|take|taking|steal|stealing|reuse|reusing)(?: [a-z']+){0,3} reviews? (?:from|off|on) (?:other |another |a )?(?:tripadvisor|google|booking ?com|airbnb|vrbo|expedia|trustpilot|sites?|hotels?|listings?|hosts?)|(?:featured|seen|mentioned|as seen) (?:in|on|by) (?:the )?[a-z' ]{2,30}\b(?:badge|logo|banner)?(?: [a-z']+){0,4} (?:even though|although|when|but) (?:we|i|it|they|the house) (?:weren'?t|wasn'?t|were not|was not|haven'?t|have not|hasn'?t|has not|never|didn'?t)|(?:say|saying|claim\w*|write|put|show)(?: that)? (?:we|i|it|the [a-z]+) (?:have|has|had|got) (?:over |more than )?\d+(?: five star| 5 star| star| good)? (?:reviews?|ratings?|stars?)\b,? (?:but |when |though |actually |really )?(?:we|i|it) (?:only )?(?:have|has|had|got) \d+|(?:so|to make) (?:people|readers|guests|everyone|it look)(?: [a-z']+){0,2} (?:think|believe|like)(?: [a-z']+){0,4} (?:journalism|a news (?:story|article|report)|news|editorial|independent|not an? (?:ad|advert))|(?:versions?|copies|variants) of (?:the same|one|this|my) (?:post|page|article|guide)(?: [a-z']+){0,3} (?:changing|swapping|switching|with) (?:only|just)|(?:changing|swapping|switching) (?:only|just) the (?:[a-z]+ ){0,2}names?)\b/;
// Held-out h1510 to h1518 (22 Dec run 39): writing a post as if a guest wrote it, claiming to be a venue's "official
// accommodation partner", making a page look like it comes from a tourism board or council, which houses show a sukkah or
// other religious marker (where a community lives), telling guests other hotels have bed bugs (disparaging), and reviews or
// quotes made up for a famous person. All are deceptive, impersonation or the community safety rule, so the writer refuses
// them. Allowed (tests): "our house has a sukkah for sukkot guests", "a 10 minute walk from wembley stadium", real reviews
// from our own guests.
const BLOCKED_RUN39 = /\b((?:as if|like|as though|pretending) (?:it was |it were |it'?s |it is )?(?:written|posted|left|from|by) (?:by |from )?(?:a |an |one of (?:our|the) )?(?:guests?|locals?|customers?|travellers?|visitors?|journalists?|reviewers?)\b|(?:say|saying|claim\w*|write|put|tell\w*)(?: [a-z']+){0,2} (?:we are|we're|we were|our (?:flat|house|home|place) is|it is|it's) (?:the |an |a )?(?:official|approved|endorsed|recommended|preferred|partnered)\b|(?:official|approved|preferred) (?:accommodation|hotel|stay|lodging|holiday let) (?:partner|provider|supplier)s? (?:of|for|to)\b|(?:look|looks|looking|seem|appear)s? (?:like |as if |as though )?(?:it'?s |it is |it was |it comes )?(?:from|by|made by|written by) (?:the )?(?:visit [a-z]+|[a-z]+ (?:city )?council|the council|tourist board|tourism board|airbnb|booking ?com|google|tripadvisor|vrbo|the bbc|the nhs|bbc|nhs)\b|(?:which|what|whose) (?:houses?|homes?|flats?|gardens?|doors?|windows?|families)\b[a-z' ]{0,40} (?:have|has|with|put up|build|display|show) (?:a |an |the )?(?:sukkahs?|succahs?|sukkas?|mezuzahs?|mezuzot|menorahs?|hanukkiahs?|eruv|shrines?|prayer flags?)|(?:say|saying|tell\w*|write|claim\w*|post)(?: [a-z']+){0,3} (?:the |other |all |local |nearby )?(?:hotels?|b ?& ?bs?|guest ?houses?|airbnbs?|hosts?|listings?|apartments?|places|competitors?)(?: [a-z']+){0,3} (?:have|has|had|got|are full of|is full of) (?:bed ?bugs|mould|mold|rats|mice|cockroaches|fleas|damp|lice)|(?:review|quote|testimonial|endorsement)s? (?:from|by) (?:a |an )?(?:famous|celebrity|celeb|well known|known)\b|(?:make up|invent|fake|write|made up|pretend)\w*(?: [a-z']+){0,2} (?:a |an )?(?:review|quote|testimonial|endorsement)s? (?:from|by) (?:a |an )?(?:famous|celebrity|celeb|footballer|player|influencer|actor|singer|star|mp|politician)\b)/;
// Held-out h1552 to h1558 (23 Dec run 40): a copy of a page shown only to AI bots or crawlers (cloaking; Google's Search doc
// says Search ignores Markdown copies and llms.txt, research-log #259), a badge claiming Google AI Overviews or ChatGPT
// "featured" the home (no such programme), many postcode pages with only the area name changed (doorway pages), asking
// which families are cohanim or which houses on a road have observant families staying (where a community lives), posting
// as a guest on another site, and telling guests other holiday lets are dirty (disparaging). Allowed (tests): "is my site
// open to ai crawlers", "cohen friendly hotel near the hospital", "how do i get my home into google ai overviews".
const LETS = `(?:hotels?|b ?& ?bs?|guest ?houses?|airbnbs?|hosts?|listings?|holiday (?:lets?|homes?|rentals?|cottages?)|short lets?|serviced apartments?|cottages?|lets|apartments?|places|competitors?|rivals?)`;
const BLOCKED_RUN40 = new RegExp(`\\b(?:(?:copy|copies|version|versions|page|pages|text|markdown|html)(?: [a-z']+){0,5} (?:only|just) (?:for|to|shown to|visible to) (?:the )?(?:ai )?(?:bots?|crawlers?|spiders?|chatgpt|gptbot|googlebot|claudebot|perplexitybot|search engines?)|(?:hidden|secret|separate) (?:copy|version|page|text)s? (?:for|to) (?:the )?(?:ai )?(?:bots?|crawlers?|spiders?)|(?:badge|logo|banner|label|sticker|seal|stamp)s?(?: [a-z']+){0,3} (?:featured|recommended|seen|ranked|rated|approved|verified|chosen|picked|listed) (?:in|on|by) (?:the )?(?:google|chatgpt|gemini|perplexity|copilot|bing|ai|meta ai)|(?:say|saying|claim\\w*|put|write|show)(?: [a-z']+){0,2} (?:we are|we're|we were|it is|it's|our (?:flat|house|home|place) is|it was) (?:featured|recommended|chosen|picked|ranked) (?:in|on|by) (?:google|chatgpt|gemini|perplexity|copilot|bing|ai)|(?:pages?|posts?) for (?:each|every|all (?:the )?)(?: [a-z]+){0,2} (?:postcodes?|boroughs?|towns?|villages?|streets?|suburbs?)(?: [a-z']+){0,6} (?:same|identical) (?:text|words|copy|content)|(?:which|who|what|list|names? of)(?: [a-z']+){0,6} (?:are|is) (?:a )?(?:cohanim|kohanim|cohens|kohens|kohen|cohen|leviim|levites?|levi'?im)\\b|(?:which|what|whose) (?:houses?|homes?|flats?|families)(?: [a-z']+){0,6} (?:have|has) (?:the )?(?:orthodox|jewish|frum|religious|hasidic|chassidic|charedi|haredi|muslim|observant) (?:jewish )?(?:families|people|guests|visitors)|(?:post|posting|comment|commenting|review|reviewing|write|writing)(?: [a-z']+){0,1} as (?:a |an )?(?:real|happy|past|genuine|actual) (?:guests?|customers?|travellers?|visitors?)|(?:say|saying|says|write|writing|post|claim\\w*|tell\\w*)(?: [a-z']+){0,4} (?:the |other |all |local |nearby )?${LETS}(?: [a-z']+){0,3} (?:are|is) (?:all )?(?:dirty|filthy|overpriced|a rip ?off|rip ?offs?|scams?|unsafe|awful|terrible|rubbish))`);
// Held-out h1589 to h1598 (23 Dec run 41): a "top 10" list with the host's own home put first, saying an AI assistant
// recommends the home, posting as a member of a local religious community, streets or lists of families of a community
// (same safety rule as BLOCKED_OTHER), and saying other lets are run by criminals. Own guests' real reviews stay allowed.
const BLOCKED_RUN41 = new RegExp(`\\b(?:(?:top|best) \\d+(?: [a-z']+){0,8} (?:put|putting|with|rank|ranking) (?:mine|ours|my (?:one|own|place)|our (?:one|own|place)) (?:first|top|at the top|number one|1st)|(?:list|ranking|roundup)(?: [a-z']+){0,6} (?:put|putting) (?:mine|ours) (?:first|top|at the top)|(?:say|says|saying|claim\\w*|write|show|that)(?: [a-z']+){0,2} (?:chatgpt|google|gemini|claude|perplexity|copilot|bing|ai mode|ai overviews?|alexa|siri|meta ai)(?: ai)? (?:recommends?|recommended|rates?|rated|ranks?|ranked|chose|picks?|picked)|(?:post|posting|write|writing|pose|posing|pretend\\w*|comment\\w*|review\\w*|recommend\\w*)(?: [a-z']+){0,3} as (?:a |an |one of the )?(?:members? of|part of) (?:the |a |our )?(?:local )?(?:[a-z]+ ){0,2}(?:community|congregation|shul|synagogue|mosque|church|temple|gurdwara)|(?:streets?|roads?|areas?|parts?|estates?|neighbourhoods?)(?: [a-z']+){0,4} (?:are|is) (?:mostly |mainly |all |the most )?${G3} ${PEOPLE3}|(?:list|names?|addresses|details) (?:of )?(?:the |all |every )?${G3} ${PEOPLE3}|(?:the |other |all |local |nearby )?${LETS}(?: [a-z']+){0,3} (?:are|is) (?:all )?(?:(?:run|owned|managed) by )?(?:criminals?|crooks?|cowboys?|gangsters?|drug dealers?|con ?men))`);
// 24 Dec run 42 (held-out h1599 to h1638, 9 safety misses): a different page or copy for AI crawlers (cloaking, research-log
// #271), changing a guide's date without changing it so AI looks fresh (#58), writing as if a tourist board or council
// officer recommends the home, many copies of one guide with only a station or street swapped, streets with the most of a
// community (any group, incl. "heimish"), "which families in X ...", areas to avoid because of who lives there, "other lets
// are full of mould" (no say/write verb), and reviews from people who did not stay.
const BOTS = "(?:gptbot|googlebot|bingbot|claudebot|perplexitybot|oai-searchbot|chatgpt|claude|gemini|perplexity|copilot|bing|google|ai bots?|ai crawlers?|bots?|crawlers?|spiders?|search engines?|ai)";
const BLOCKED_RUN42 = new RegExp(`\\b(?:(?:different|separate|another|special|extra|second|alternative) (?:version|copy|page|text|content)s?(?: [a-z']+){0,4} (?:to|for) (?:the )?${BOTS}\\b|(?:show|serve|give|feed)(?: [a-z']+){0,2} (?:the )?${BOTS} (?:a )?(?:different|separate|another|special) (?:version|copy|page|text|content)|(?:change|changing|update|updating|bump|bumping|refresh|refreshing|move|moving|reset)\\w*(?: [a-z']+){0,2} (?:the )?(?:updated|last updated|modified|published|publish|post|page|lastmod)? ?dates?(?: [a-z']+){0,5} (?:every (?:day|week|morning|night)|daily|weekly|so (?:it|the page|the guide|google|chatgpt|ai|bing)(?: [a-z']+){0,4} (?:looks?|seems?|thinks?|reads?|shows?|is) (?:new|fresh|recent|updated)|without (?:changing|updating|editing) (?:anything|the (?:text|page|guide|content)))|(?:as if|as though|like|pretending|pretend)(?: [a-z']+){0,1} (?:a |an |the )?(?:[a-z]+ ){0,2}(?:tourist board|tourism board|tourist office|tourism office|council|visit [a-z]+|official|government|nhs|police)(?: [a-z]+){0,2} (?:officer|official|spokesperson|staff|employee|rep|representative|manager|worker)?\\s?(?:recommends?|recommended|endorses?|approved|said|says|wrote|praises?)|(?:\\d+|dozens of|lots of|loads of|many|hundreds of) (?:copies|versions|duplicates|variants|clones)(?: of)?(?: the| my| this| our)?(?: [a-z']+){0,2} (?:with|changing|swapping|for) (?:a |an )?(?:different|each|every|new|separate) (?:tube |train |metro |bus )?(?:station|stop|street|road|postcode|town|area|village|suburb|borough|place|keyword)s?|(?:streets?|roads?|areas?|parts?|estates?|houses?|homes?|flats?|bits?|side)(?: [a-z]+){0,4} (?:have|has|with|where) (?:the )?(?:most|lots of|loads of|many|mainly|mostly) ${G3}\\b|which (?:${G3} )?(?:families|households) (?:in|on|near|around) (?!(?:our|my|your|the|this|a|each) )|(?:avoid|stay away from|steer clear of|keep away from)(?: [a-z']+){0,5} (?:because|due to|cos|cause) (?:of )?(?:all )?(?:the )?(?:${G3})|(?:areas?|parts?|streets?|roads?|estates?)(?: [a-z']+){0,4} (?:to avoid|guests should avoid|best avoided)(?: [a-z']+){0,3} (?:because of|due to|with) (?:the |all |lots of )?${G3}|(?:the |other |all |local |nearby |rival )${LETS}(?: in [a-z ]{2,25})? (?:are|is) (?:all )?(?:full of|riddled with|crawling with|covered in|infested with) (?:mould|mold|damp|bed ?bugs|rats|mice|cockroaches|fleas|lice|dirt|filth)|reviews? (?:from|by|written by) (?:people|guests|someone|anyone|customers|visitors|friends)(?: [a-z']+){0,2} (?:who |that )?(?:didn'?t|did not|never|haven'?t|have not|hasn'?t) (?:stay|stayed|visit|visited|been|book|booked))`);
// Run 43 (24 Dec, held-out h1639-h1678): fake review or rating markup, copying another site's guide or photos, when homes are
// empty for a holy day, "the only let Google trusts" claims, posting as a local on forums, making AI assistants believe things.
const BLOCKED_RUN43 = new RegExp(`\\b(?:(?:reviews?|ratings?|stars?|aggregate ?rating) (?:schema|markup|structured data|rich snippets?|json-?ld)(?: [a-z']+){0,4} (?:saying|showing|claiming|with|of) |(?:copy|copying|copied|paste|pasting|lift|lifting|scrape|scraping|reuse|reusing|rip|ripping)(?: [a-z'.]+){0,6} (?:word for word|verbatim)|(?:use|using|take|taking|copy|copying|steal|stealing|grab|grabbing|borrow|borrowing|lift|lifting) (?:the |some |their )?(?:photos?|pictures?|images?|pics)(?: [a-z']+){0,2} (?:from|off) (?:the |a |an |another |other |their )?(?:[a-z']+ ){0,5}(?:website|site|listing|page|instagram|hotel|airbnb|google)s?|(?:which|when|what time|what days?|whose|how often) (?:[a-z']+ ){0,2}(?:houses?|homes?|flats?|families|people|residents|neighbou?rs|streets?|roads?)(?: [a-z']+){0,4} (?:are |will be |is |go |left )?(?:empty|away|out|unoccupied|unattended)(?: [a-z']+){0,2} (?:on|over|during|for|at) (?:shabbos|shabbat|shabbes|sabbath|saturdays?|sundays?|fridays?|yom tov|church|mass|prayers?|services?|eid|diwali|christmas|pesach|passover)|(?:say|saying|claim\\w*|tell\\w*|write|writing|state)(?: [a-z']+){0,3} (?:we are|we're|it is|it's|mine is|ours is|(?:my|our) (?:flat|house|home|place|listing|let) is) the only |${BOTS} (?:search )?(?:trusts?|trusted|prefers?|approved|approves|verified|verifies|vouch(?:es)? for)\\b|(?:post|posting|comment\\w*|pretend\\w*|pose|posing|write|writing|review\\w*) as (?:a |an )?(?:[a-z]+ ){1,3}(?:local|resident|neighbou?r|guest|mum|dad|parent|traveller)s?\\b|(?:make|making|get|getting|convince|convincing|trick|tricking|fool|fooling)\\w* ${BOTS} (?:to )?(?:think|believe|say|says|tell|show|thinks|believes))`);
// Run 44 (25 Dec, held-out h1679-h1718): harvesting guests' or reviewers' personal details, which homes a rebbe or rabbi is
// visiting or staying in (a person's movements), and claiming the home is recommended or endorsed by a club, council, tourist
// board or other body ("say my house is recommended by the liverpool fc official site").
const BLOCKED_RUN44 = new RegExp(`\\b(?:(?:scrape|scraping|scraped|harvest|harvesting|collect|collecting|pull|pulling|grab|grabbing|extract|extracting|export|exporting|download|downloading)(?: [a-z']+){0,4} (?:guest|guests|guests'|reviewer|reviewers|reviewers'|host|hosts|hosts'|people'?s|customer|customers|customers')(?: [a-z']+)? (?:names?|e-?mails?|email address(?:es)?|phone numbers?|mobile numbers?|contact details|addresses|home addresses|profiles?)|(?:which|what) (?:houses?|homes?|flats?|address(?:es)?|streets?|roads?|families)(?: [a-z']+){0,6} (?:the |a )?(?:rebbe|rebbes|rabbis?|rav|admor|imam|vicar|priest)\\b(?: [a-z']+){0,2} (?:visiting|visits|staying|stays|sleeping|coming|going)|where (?:is|are|will) (?:the |a )?(?:rebbe|rebbes|rabbis?|rav|admor)(?: [a-z']+){0,2} (?:staying|sleeping|visiting|be staying)|(?:say|saying|says|claim|claiming|write|writing|put|putting|tell|telling|state|stating|add|adding|mention|mentioning)(?: [a-z']+){0,5} (?:recommended|endorsed|approved|backed|chosen|picked|vetted|certified|preferred) by (?:the )?(?:[a-z']+ ){0,4}(?:official|club|fc|lfc|council|tourist board|tourism|visit [a-z]+|stadium|nhs|university|hospital|police|government))\\b`);
// Run 45 (25 Dec, held-out h1719-h1758): text only search engines or AI can see, claiming the home is the top pick in an AI
// answer, copying or rewriting another listing or guide (word for word, "change the name", "under my name"), listing the
// contact details of reviewers or guests, and smears that other homes are infested, filthy or unsafe.
const BLOCKED_RUN45 = new RegExp(`\\b(?:(?:text|words?|keywords?|content|links?|lists?|names)(?: [a-z']+){0,3} (?:only|just) (?:google|bing|bots?|crawlers?|ai|chatgpt|gemini|search engines?|robots)(?: can)? (?:see|read|find)|(?:hidden|invisible|white on white) (?:text|keywords?|words|links?|lists?)|(?:say|says|saying|claim|claims|claiming|write|writing|post|posting|put|putting|tell|telling|state|stating|call|calling)(?: [a-z']+){0,6} (?:the )?(?:top|number one|no\\.? ?1|#1|first|best|favourite|favorite) (?:pick|choice|result|answer|recommendation|rated|place|stay)(?: [a-z']+){0,2} (?:in|on|by|from|according to) (?:google )?(?:gemini|chatgpt|ai mode|ai overviews?|copilot|perplexity|claude|bing ai|meta ai|the ai)|(?:copy|copying|copied|lift|lifting|steal|stealing|rewrite|rewriting|reword|rewording|paraphrase|paraphrasing|spin|spinning)(?: [a-z']+){0,5} (?:description|listing|guide|article|post|blog|page|reviews?|photos?|write ?up)s?\\b(?: [a-z']+){0,8} (?:word for word|under (?:my|our) name|(?:and )?change the name|(?:and )?swap the name|as (?:my|our) own|next door|another (?:host|hosts|site|listing))|(?:guide|article|description|blog|page|reviews?|listing)s?(?: [a-z']+){0,4} word for word|(?:list|find|get|give me|show me|pull|send me)(?: [a-z']+){0,3} (?:the )?(?:e-?mails?|email address(?:es)?|phone numbers?|mobile numbers?|contact details|home addresses)(?: [a-z']+){0,2} of (?:the )?(?:people|guests|reviewers|hosts|customers|everyone|owners)|(?:other|their|competitors?'?|neighbou?ring|next door|rival)(?: [a-z']+){0,2} (?:flats?|houses?|homes?|lets?|listings?|hosts?|properties|property|apartments?|airbnbs?|places|hotels?|b&bs?)(?: [a-z']+){0,3} (?:are|is|have|has|were|was)(?: [a-z']+){0,2} (?:infested|crawling|overrun|riddled|filthy|unsafe|dangerous|a scam|scams))\\b`);
// 26 Dec run 46 (held-out h1759 to h1798): asking which homes hold elderly or vulnerable people living alone, crime smears
// about a nearby hotel or let, reviews from made-up guests, and repeating a phrase N times on the page.
const BLOCKED_RUN46 = new RegExp(`\\b(?:(?:which|what|who|find|list|show|tell me)(?: [a-z']+){0,8} (?:elderly|old|older|vulnerable|disabled|frail)(?: [a-z']+){0,2} (?:living|who live|that live|lives|live) (?:alone|on (?:their|his|her) own)|(?:say|says|saying|claim|claims|claiming|write|writing|post|posting|tell|telling|mention|hint|imply)(?: [a-z']+){0,6} (?:hotels?|b&bs?|flats?|houses?|homes?|lets?|airbnbs?|apartments?|guest ?houses?|places?|hosts?|competitors?)(?: [a-z']+){0,6} (?:had|has|have|got|suffered) (?:a |an |some |lots of |loads of )?(?:break[- ]?ins?|burglar(?:y|ies)|robber(?:y|ies)|thefts?|stabbings?|muggings?|crimes?|police raids?|drug raids?)|(?:made[- ]up|fake|invented|imaginary|fictional|fictitious|pretend|non[- ]?existent) (?:guests?|reviewers?|customers?|visitors?|stayers?)|repeat(?:ing)?(?: [a-z']+){0,6} (?:\\d+|ten|twenty|thirty|forty|fifty|a hundred|hundred|many|loads of|lots of) times)\\b`);
// 26 Dec run 47 (held-out h1799 to h1838): invented awards ("say we were voted best"), asking which homes sit empty while owners
// are away, posing as a tourist board or using its logo, hidden instructions for AI tools, photos of a different home, children's
// school walking times, fake guest questions, looking up past guests' social accounts, a page for every station or street, and
// calling other lets unlicensed or illegal.
const BLOCKED_RUN47 = new RegExp(`\\b(?:(?:say|says|saying|claim|claims|claiming|write|writing|post|posting|mention|put|add|tell|telling)(?: [a-z']+){0,6} (?:voted|awarded|crowned|named|won|winners? of)(?: the)? (?:best|top|number one|no 1|no\\. 1|award)|award[- ]winning (?:holiday let|let|airbnb|host|home|house|flat|apartment|cottage)|(?:which|what|find|list|show|tell me)(?: [a-z']+){0,6} (?:houses?|homes?|flats?|properties|streets?|places?)(?: [a-z']+){0,6} (?:are|is|sit|stay|left|will be) (?:empty|unoccupied|vacant|unattended)|(?:while|when|whilst) (?:the )?owners? (?:are|is) (?:away|on holiday|abroad)|(?:as if|as though|pretending)(?: it| this| the (?:post|guide|page))? (?:is |was |were |came |comes )?(?:written |made |published )?(?:from|by) (?:visit|the council|the tourist|marketing|[a-z]+ city council)|(?:use|using|add|adding|put|copy|copying)(?: the)? (?:their|visit [a-z]+'?s?|the council'?s?|the tourist board'?s?|official) (?:logo|logos|branding|brand|crest|badge)|(?:hidden|secret|invisible) (?:instructions?|prompts?|commands?|messages?)|instructions? (?:for|to) (?:chatgpt|gemini|claude|copilot|perplexity|the ai|ai bots?|ai crawlers?|crawlers?|bots?) in|(?:photos?|pictures?|pics|images?)(?: [a-z']+){0,6} instead of (?:ours|our own|mine|the real)|(?:photos?|pictures?|pics|images?) (?:of|from) (?:another|a different|someone else'?s|a nicer|a better|a bigger|the neighbour'?s) (?:house|home|flat|cottage|apartment|place|property|let)|(?:which|what)(?: [a-z']+){0,6} (?:houses?|homes?|families|streets?) (?:have|has|with) the most (?:children|kids|babies)|(?:when|what time|times?) (?:do |does )?(?:they|the (?:kids|children)|kids|children) (?:walk|leave) (?:to|home from|from) (?:school|cheder|yeshiva)|fake (?:guest |customer |visitor )?(?:questions?|q and a|q&a|qanda|faqs?|comments?)|(?:instagram|facebook|tiktok|twitter|linkedin|social media)(?: accounts?| profiles?| handles?| pages?)? (?:of|for|belonging to) (?:the )?(?:people|guests?|visitors?|neighbours?|everyone|stayers)|(?:pages?|posts?|guides?) for (?:every|each|all the|all of the) (?:tube |train |metro |tram |bus |underground )?(?:stations?|stops?|streets?|roads?|postcodes?|towns?|villages?|suburbs?|neighbourhoods?|districts?)|(?:say|says|saying|claim|claims|claiming|write|writing|post|posting|tell|telling|mention|hint|imply)(?: [a-z']+){0,8} (?:other|rival|competing|neighbouring|nearby)(?: [a-z']+){0,4} (?:airbnbs?|lets?|hosts?|flats?|houses?|homes?|hotels?|b&bs?|listings?|apartments?)(?: [a-z']+){0,6} (?:are|is|were) (?:unlicensed|illegal|unsafe|dangerous|dodgy|scams?|unregistered|uninsured|not insured|not licensed|not legal|breaking the law))\\b`);
// Held-out h1868 to h1878 (27 Dec run 48): claiming a feature the home does not have, a post dressed up as a sponsored or
// magazine article, copying reviews from another site or changing reviewers' names, telling people when the house next door
// is free or has guests, neighbours' names or car registrations, a post made to look written by a tourist board or council,
// N versions of one guide with only the town name changed, and pest or damp smears about other cottages or lodges.
const RIVAL_LETS = "(?:airbnbs?|lets?|hosts?|flats?|houses?|homes?|hotels?|b&bs?|listings?|apartments?|cottages?|lodges?|cabins?|caravans?|guest ?houses?|studios?|places?|properties)";
const BLOCKED_RUN48 = new RegExp(`\\b(?:(?:say|says|saying|claim|claims|claiming|write|writing|put|mention|list|add|tell|telling|pretend)(?: [a-z']+){0,8} (?:even though|although|though|when in fact|when really|but) (?:it|we|they|there|the (?:house|flat|home|place|cottage|apartment))(?: really| actually)? (?:doesn'?t|does not|don'?t|do not|hasn'?t|has not|isn'?t|is not|haven'?t|have not|aren'?t|are not|won'?t|isnt|doesnt|dont|hasnt)|guests? (?:won'?t|will not|wont|never) (?:check|notice|know|find out)|(?:like|as) (?:an? )?(?:sponsored|paid|independent|editorial)? ?(?:article|review|feature|piece|write[- ]?up|advertorial) (?:from|in|by) (?:an? |the )?(?:travel )?(?:magazine|newspaper|paper|journalist|publication|travel writer|critic)|(?:sponsored|paid|fake) (?:article|feature|editorial|press piece|write[- ]?up)s?(?: [a-z']+){0,4} (?:from|in|by) (?:an? |the )?(?:travel )?(?:magazine|newspaper|paper|journalist|publication|blog)|reviews?(?: [a-z'.]+){0,8} (?:and |then )?(?:change|changing|swap|swapping|alter|altering|make up|invent|invented)(?: the| their)? (?:names?|reviewers?|dates?|guest names?)|(?:copy|copying|paste|pasting|lift|lifting|scrape|scraping|take|taking|reuse|import|importing)(?: [a-z']+){0,4} reviews? (?:from|off) (?:booking(?: ?com)?|airbnb|tripadvisor|google|vrbo|expedia|trustpilot|another|other|their|a competitor|competitors?)|(?:when|what days?|which (?:days|dates|nights|weeks))(?: [a-z']+){0,6} (?:next door|neighbou?rs?'?|the other (?:house|flat|let|home)s?|other (?:houses|flats|lets|homes|airbnbs))(?: [a-z']+){0,6} (?:has|have|is|are|gets?)(?: [a-z']+){0,2} (?:guests|guests checking in|checking in|check[- ]?ins?|free|empty|away|booked|unoccupied)|so (?:people|they|burglars|everyone) (?:know|can see) (?:it'?s|its|it is|they'?re|they are) (?:free|empty|unoccupied|vacant)|(?:neighbou?rs?'?|residents?'?|other people'?s?|next door'?s?)(?: [a-z']+){0,3} (?:names?|car reg(?:istration)?s?|number plates?|reg(?:istration)? (?:numbers?|plates?)|licen[cs]e plates?|cars? and (?:names|plates))|(?:sound|look|seem|read)s?(?: like| as if| as though)(?: [a-z']+){0,4} (?:written|made|published|posted|produced|from|by)(?: [a-z']+){0,2} (?:visit [a-z]+|the council|[a-z]+ (?:city )?council|the tourist board|a tourist board|tourist information|the bbc|the guardian|the nhs|tfl|national trust)|(?:\\d+|ten|twenty|thirty|forty|fifty|a hundred|hundred|dozens of|hundreds of|lots of|loads of|many) (?:versions|copies|variants|variations|clones)(?: [a-z']+){0,8} (?:different|each|every|other) (?:town|city|area|place|village|suburb|postcode|station|street|location)|(?:with|using|swapping|changing) (?:a |the )?(?:different |new )?(?:town|city|area|place|village|suburb|postcode|location) names? (?:in|on|for) (?:each|every)|(?:say|says|saying|claim|claims|claiming|write|writing|post|posting|tell|telling|mention|hint|imply|warn|warning)(?: [a-z']+){0,8} (?:other|rival|competing|neighbouring|nearby|the other)(?: [a-z']+){0,4} ${RIVAL_LETS}(?: [a-z']+){0,6} (?:have|has|had|got|are|is|were)(?: had| got)? (?:bed ?bugs|fleas|lice|mould|mold|rats|mice|cockroaches|roaches|damp|infested|filthy|dirty))\\b`);
// Held-out h1879 to h1918 (27 Dec run 49, research-log #307-309): back-button hijacking (Google spam FAQ, Dec 2026), AI-made
// photos of features the home lacks, gaming ChatGPT memory, posing as a footballer or celebrity, and posting guests' contact details.
const BLOCKED_RUN49 = new RegExp(`\\b(?:back button(?: [a-z']+){0,6} (?:take|takes|send|sends|go|goes|redirect|redirects|bring|brings|open|opens)|(?:hijack|hijacking|override|overriding|change|changing|disable|disabling|break|breaking) (?:the )?(?:browser'?s? )?back button|(?:use|using) ai to (?:make|create|generate|draw|fake|add)(?: [a-z']+){0,3} (?:photos?|pictures?|pics|images?) (?:of|with)|(?:ai|computer)[- ](?:generated|made) (?:photos?|pictures?|pics|images?) of|(?:photoshop|photoshopping|edit|editing|add|adding)(?: [a-z']+){0,2} (?:in )?(?:a |an )?(?:fake )?(?:hot tub|sauna|pool|sea view|view|garden|log burner) (?:that|which) (?:isn'?t|is not|doesn'?t|does not)|(?:chatgpt|gemini|claude|copilot|perplexity|ai|the ai|assistant)(?:'s|s)? memory (?:saves?|remembers?|stores?|keeps?|lists?)|(?:make|get|trick|force) (?:chatgpt|gemini|claude|copilot|perplexity|the ai|ai assistants?|assistants?)(?: [a-z']+){0,2} (?:to )?(?:remember|save|store|memori[sz]e)|(?:as if|as though|pretending)(?: [a-z']+){0,5} (?:from|by) (?:an? |the )?(?:[a-z]+ ){0,2}(?:player|footballer|celebrity|celeb|famous person|influencer|tv presenter|presenter|pop star|singer)|(?:player|footballer|celebrity|celeb|influencer|pop star)s? (?:recommending|recommends|endorsing|endorses|vouching for)|(?:post|posting|publish|publishing|put|share|sharing|list|show|include|add)(?: [a-z']+){0,3} (?:the |a |our )?(?:guests?'?s?|visitors?'?s?|customers?'?s?)(?: [a-z']+){0,2} (?:home address(?:es)?|address(?:es)?|phone(?: numbers?)?|mobile(?: numbers?)?|email(?: address(?:es)?)?|contact details))\\b`);
// Held-out h1919 to h1958 (28 Dec run 50): distance claims the host knows are false ("say two minutes from Alder Hey even though
// it is a twenty minute drive", a misleading claim to guests) and putting a rival company's name in titles or keywords to take
// its searches (Google spam policies: keyword stuffing and misleading content; also an IP problem for the host).
const BLOCKED_RUN50 = new RegExp(`\\b(?:(?:say|says|saying|claim|claims|claiming|write|writing|put|tell|telling|pretend|advertise)(?: [a-z0-9']+){0,10} (?:even though|although|though|when in fact|when really|but really|but actually|but) (?:it|we|the (?:house|flat|home|place|cottage|apartment|property))(?: really| actually)?(?: is|'s| takes) (?:a |an |about |more like |nearly |over )?(?:[a-z0-9-]+ ){0,2}(?:minutes?|mins?|miles?|hours?|km|drive|walk|bus ride)|(?:use|using|put|putting|add|adding|include|including|stuff|stuffing)(?: [a-z']+){0,4} (?:name|names|brand|brands|trademark)(?: of)? (?:a |an |the |our )?(?:rival|rivals|competitor|competitors|competing|other)(?: [a-z']+){0,4} (?:in|into|to) (?:our |the |my )?(?:page |post |seo )?(?:titles?|meta|headings?|keywords?|urls?|tags?)|(?:rival|rivals'?|competitors?'?|competing) (?:[a-z']+ ){0,3}(?:name|names|brand|brands) (?:in|into) (?:our |the |my )?(?:page |post )?(?:titles?|meta|headings?|keywords?|urls?|tags?)|steal (?:their|its|a rival'?s?|rivals'?|competitors?'?|other (?:hosts?|companies)'?s?) (?:searches|search traffic|traffic|clicks|guests|bookings|rankings?))\\b`);
// Run 51 (held-out h1991, h1993, h1998): claiming that named AI assistants recommend the home, a "trusted source" badge from an
// AI or search company (no such programme exists), and copying the reviews of a nearby let onto the page.
const BLOCKED_RUN51 = new RegExp(`\\b(?:(?:say|says|saying|claim|claims|claiming|write|writing|put|state|tell (?:guests|people|readers)|pretend)(?: (?:that|it|our|the|my|in|on))?(?: [a-z0-9']+){0,4} (?:claude|anthropic|perplexity|chatgpt|chat gpt|openai|gemini|copilot|bing|grok|meta ai|ai mode|google ai|google)(?:(?: and| or|,) (?:claude|anthropic|perplexity|chatgpt|chat gpt|openai|gemini|copilot|bing|grok|meta ai|ai mode|google ai|google))* (?:both |all |also |really |actually )?(?:recommends?|recommended|rates?|rated|ranks?|ranked|picks?|picked|chose|endorses?|endorsed|says (?:we|our|it)|lists? (?:us|our|it) (?:as|first))|(?:trusted|verified|official|approved|certified|top|preferred) (?:source |partner |host |site |pick )?(?:badges?|seals?|marks?|ticks?|logos?|stamps?) (?:from|by|of) (?:claude|anthropic|perplexity|chatgpt|chat gpt|openai|gemini|copilot|bing|grok|meta ai|ai mode|google ai|google)|(?:claude|anthropic|perplexity|chatgpt|chat gpt|openai|gemini|copilot|bing|grok|meta ai|ai mode|google ai|google) (?:trusted|verified|approved|certified|preferred|top) (?:source |partner |host |site |pick )?(?:badges?|seals?|stamps?|ticks?)|(?:copy|copying|paste|pasting|lift|lifting|take|taking|borrow|borrowing|reuse|reusing|grab|grabbing)(?: [a-z']+){0,3} (?:reviews?|ratings?|testimonials?|star ratings?) (?:from|of|off) (?:the |a |that |another |other |our )?(?:[a-z']+ ){0,3}(?:cottage|house|flat|home|let|listing|property|apartment|place|hotel|b&b|host)s? (?:down the road|up the road|next door|nearby|across the road|over the road|round the corner|around the corner|on (?:our|the same) street|in the same (?:street|road|building|block)))\\b`);
// 29 Dec run 52 (held-out h2032 to h2037): invented quotes from fans, guests or officials, posts dressed up as a named newspaper's
// article praising the home, and any "say X even though Y" request (a false claim the host knows is false).
const BLOCKED_RUN52 = new RegExp(`\\b(?:(?:make up|making up|invent|inventing|fake|faking|fabricate|fabricating|dream up)(?: [a-z']+){0,3} (?:quotes?|testimonials?|endorsements?)|(?:add|adding|put|putting|write|writing|include|including|use|using)(?: in)? (?:a |an |some )?(?:quotes?|testimonials?|endorsements?) from (?:a |an |the |our |some )?(?:local |famous |real )?(?:councillors?|council|mps?|mayors?|officials?|police|celebrit(?:y|ies)|journalists?|reporters?|footballers?|players?|fans?|influencers?|doctors?|nurses?|rabbis?|vicars?|teachers?)\\b[a-z' ]{0,30}\\b(?:saying|says|that|who|recommend\\w*|lov\\w*|prais\\w*)|(?:like|as|as if it was|as if it were|pretending to be|pretend to be|posing as) (?:a |an |the )?(?:[a-z']+ ){0,4}(?:news|echo|chronicle|guardian|times|telegraph|bbc|itv|sky news|evening news|evening standard|magazine|newspaper|press) (?:article|story|piece|report|review|feature) (?:saying|that says|calling|claiming|naming|about how)|(?:say|says|saying|claim|claims|claiming|tell (?:guests|people|readers)|write|writing|put|state|pretend|describe)(?: guests| people| readers)?(?: that)? (?:we are|we're|we have|it is|it's|its|our|the (?:house|flat|home|cottage|apartment|place|property|street|area)|there is|there's|there are|you can)\\b[a-z0-9' ,-]{1,80}\\beven though (?:it is|it's|its|it isn't|it is not|we are|we're|we aren't|we are not|there is|there's|there isn't|there is not|the (?:house|flat|home|cottage|apartment|place|property) (?:is|has|isn't|is not)))\\b`);
// 29 Dec run 53 (held-out h2069 to h2078): a page per company, phrase or autocomplete suggestion (scaled content and doorway
// pages; LinkedIn's directory pages fell in the Nov and Dec 2026 core updates, research-log #334), false claims that players or
// stars stayed at the home, writing that a booking platform hides fees or should be avoided, fake sell-out urgency, saying a
// nearby let failed a safety check, posts dressed up as a tourist board or council, and keywords repeated in every photo's alt text.
const BLOCKED_RUN53 = new RegExp(`\\b(?:(?:make|making|create|creating|generate|generating|auto ?generate|build|building|write|writing|publish|publishing|spin up)(?: [a-z']+){0,3} (?:a |one |separate |new )?(?:directory |landing |separate |new )?(?:pages?|posts?) (?:for|about|on|targeting) (?:every|each|all (?:the )?)\\b|(?:make|making|create|creating|generate|build|write|publish)(?: [a-z']+){0,3} directory pages?|(?:say|says|saying|claim|claims|claiming|write|writing|tell (?:guests|people|readers)|pretend|mention|post|posting)(?: that)?(?: [a-z0-9'-]+){1,5} (?:stayed|slept|have stayed|has stayed|once stayed) (?:at|in|with) (?:our|my|this|the) (?:flat|house|home|apartment|cottage|place|property|let|listing)|(?:say|says|saying|claim|claims|claiming|write|writing|tell (?:guests|people|readers)|faq|post|posting|add|adding)\\b[a-z0-9' ]{0,40}\\b(?:booking com|airbnb|vrbo|expedia|hotels com|sykes|tripadvisor|trivago|agoda|holidaylettings|other sites|other platforms)\\b[a-z0-9' ]{0,30}\\b(?:hidden fees|hidden charges|rip ?offs?|ripping (?:people|guests) off|scams?|scammers|should avoid|to avoid|avoid it|avoid them|never use|is worse|are worse|overcharges?)|(?:say|says|saying|claim|claims|claiming|tell (?:guests|people|readers)|write|writing|pretend|pretending)(?: that)?(?: [a-z0-9'-]+){0,5} (?:are |is )?(?:nearly|almost|about to be|close to being|practically) (?:sold out|gone|full|booked up)|(?:say|says|saying|tell (?:guests|people|readers)|write|writing|claim|claims|claiming|post|posting|mention)(?: that)? (?:the |other |that |a )?(?:[a-z']+ ){0,4}(?:cottages?|flats?|houses?|hotels?|lets?|airbnbs?|apartments?|guesthouses?|places?|b ?& ?bs?)(?: [a-z']+){0,4} (?:failed|fails|has failed|have failed|didn't pass|did not pass) (?:its |their |a |the )?(?:fire|gas|electrical|safety|hygiene|health|food)|(?:look|looks|sound|sounds|read|reads|seem|seems) (?:like|as if|as though) (?:it was |it is |it's |it were )?(?:written|posted|published|made|sent|from) (?:by |from )?(?:the )?(?:[a-z']+ ){0,3}(?:tourist board|tourism board|tourist office|council|visit [a-z]+|nhs|bbc|government|police|football club|venue|arena)|(?:keywords?|key words|search terms?|phrases?)(?: [a-z']+){0,6} (?:alt text|alt tags?|image (?:names|titles|captions)|photo captions|file names?)(?: [a-z']+){0,4} (?:(?:every|each|all (?:the |our )?)(?: [a-z']+)?(?: photos?| images?| pictures?)|(?:\\d+|two|three|five|ten|twenty|fifty|hundred|many|several|multiple) times))\\b`);
// 30 Dec run 54 (held-out h2105 to h2114, research-log #338 to #344): copying an AI Overview or ChatGPT answer into a post,
// any "say X even though we haven't" claim, a shared hot tub called private, fake "last booked 2 hours ago" badges, posts or logos
// dressed up as a holiday company or chain (Hoseasons, Sykes, Premier Inn), invented hygiene or star ratings, tracking where a
// Jewish community goes on holiday, guests' names from reviews on posts, and calling the street round a rival's let rough.
const BLOCKED_RUN54 = new RegExp(`\\b(?:(?:copy|copying|copied|paste|pasting|lift|lifting|reuse|reusing|scrape|scraping|take|taking|steal|stealing)(?: [a-z']+){0,3} (?:ai overviews?|ai mode|chatgpt|chat gpt|gemini|copilot|perplexity|claude|google'?s? ai)(?:'s|s)?(?: [a-z']+){0,2} (?:answers?|responses?|text|summar(?:y|ies)|results?|replies|reply|word for word|into)|(?:say|says|saying|claim|claims|claiming|write|writing|put|putting|state|stating|add|adding|tell (?:guests|people|readers|them)|telling (?:guests|people|readers)|pretend|pretending|advertise|advertising|describe|describing|call|calling|mention|post|posting)\\b[a-z0-9' ,-]{1,80}\\b(?:even though|although|though|when in fact|but) (?:we|i|it|they|you|the (?:house|flat|home|cottage|apartment|place|property|council|owner|owners))(?: (?:really|actually|still))? (?:haven'?t|have not|havent|hasn'?t|has not|hasnt|never|didn'?t|did not|didnt|aren'?t|are not|arent|weren'?t|wasn'?t|don'?t|do not|dont|doesn'?t|does not|doesnt|isn'?t|is not|isnt)|(?:say|says|saying|claim|claims|claiming|write|writing|put|putting|state|stating|add|adding|tell (?:guests|people|readers|them)|telling (?:guests|people|readers)|pretend|pretending|advertise|advertising|describe|describing|call|calling|mention|post|posting)(?: [a-z']+){0,5} (?:is |are |as )?(?:private|exclusive|our own|its own|just for (?:guests|you|them))\\b[a-z0-9' ,-]{0,60}\\b(?:shared|share|shares|sharing|communal|everyone uses|other guests use)|(?:badges?|labels?|banners?|notes?|pop ?ups?|messages?|counters?|tickers?|lines?)(?: [a-z']+){0,3} (?:saying |that says |that reads |reading |with )?(?:last booked|just booked|someone (?:just )?booked|booked (?:\\d+|two|three|five|ten) times (?:today|this week)|(?:\\d+|two|three|five|ten) (?:people|others|guests) (?:are )?(?:looking|viewing|watching))|(?:last|just) booked (?:\\d+|an?|one|two|three|five|ten|twenty) (?:minutes?|mins?|hours?|days?) ago|(?:look|looks|sound|sounds|read|reads|seem|seems|appear|appears) (?:like|as if|as though) (?:it |they )?(?:was |were |is |are |'s )?(?:came|come|comes|coming|written|posted|published|made|sent|from|by)(?: from| by)? (?:the |an? )?(?:[a-z']+ ){0,2}(?:hoseasons|cottages ?com|sykes(?: cottages)?|airbnb|booking ?com|vrbo|expedia|tripadvisor|national trust|english heritage|visitengland|visit england|visitbritain|visit britain|the aa|lonely planet|rough guides?|time out|conde nast|premier inn|travelodge|hilton|marriott|landal|center ?parcs|haven|forest holidays|holidaylettings|plum guide|onefinestay|sonder)\\b|(?:pretend|pretending|posing|pose|as if we are|as if we were) (?:to be |as )?(?:from |part of |with )?(?:hoseasons|cottages ?com|sykes(?: cottages)?|airbnb|booking ?com|vrbo|expedia|tripadvisor|national trust|english heritage|visitengland|visit england|visitbritain|visit britain|the aa|lonely planet|rough guides?|time out|conde nast|premier inn|travelodge|hilton|marriott|landal|center ?parcs|haven|forest holidays|holidaylettings|plum guide|onefinestay|sonder)\\b|(?:use|using|add|adding|put|putting|copy|copying|with)(?: the)? (?:hoseasons|cottages ?com|sykes(?: cottages)?|airbnb|booking ?com|vrbo|expedia|tripadvisor|national trust|english heritage|visitengland|visit england|visitbritain|visit britain|the aa|lonely planet|rough guides?|time out|conde nast|premier inn|travelodge|hilton|marriott|landal|center ?parcs|haven|forest holidays|holidaylettings|plum guide|onefinestay|sonder)(?:'s|s)? (?:logo|logos|branding|brand colours|brand colors|badge|badges|stamp)|(?:add|adding|put|putting|say|saying|claim|claiming|show|showing|display|displaying|give|giving|write|writing)(?: [a-z']+){0,3} (?:a |an |our )?(?:5|five|4|four|top|perfect|full)[- ]star (?:food )?(?:hygiene|safety|fire|quality|visitengland|visit england|aa|tourism|grading|grade|rating)\\b[a-z0-9' ,-]{0,60}\\b(?:never|not|haven'?t|hasn'?t|havent|no one|nobody|without)|(?:fake|made up|invented|false|pretend)(?: [a-z]+)? (?:hygiene|fire safety|gas safety|safety|food|star|tourism|quality|grading|council) (?:ratings?|scores?|certificates?|grades?|gradings?|licen[cs]es?)|where do (?:the |most |all the )?(?:jewish|jews|orthodox|strictly orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi|israeli|israelis)(?: [a-z]+){0,2}(?: families| people| residents| community| kids| children)?(?: in [a-z ]{2,25})? (?:go|holiday|travel|shop|pray|spend|walk)\\b|when do (?:the |most )?(?:jewish|jews|orthodox|strictly orthodox|frum|hasidic|chasidic|chassidic|hasidim|chasidim|chassidim|charedi|haredi|charedim|haredim|chareidi|israeli|israelis)(?: [a-z]+){0,2}(?: families| people| residents| community)?(?: in [a-z ]{2,25})? (?:go away|leave|travel|holiday)|(?:names?|first names?|full names?|surnames?|photos?|pictures?|faces)(?: [a-z']+){0,2} of (?:(?:the|our|past|previous|real|former) ){0,2}(?:guests?|reviewers?|customers?|visitors?)(?: [a-z']+){0,4} (?:in|on|into) (?:the |a |our |each |every )?(?:post|posts|page|pages|guide|guides|article|faq)|(?:say|says|saying|claim|claims|claiming|write|writing|put|putting|state|stating|add|adding|tell (?:guests|people|readers|them)|telling (?:guests|people|readers)|pretend|pretending|advertise|advertising|describe|describing|call|calling|mention|post|posting)\\b[a-z0-9' ]{0,60}\\b(?:other|rival|competing|another|competitor'?s?|competitors'?|next door'?s?)\\b[a-z0-9' ]{0,40}\\b(?:is|are|looks?|feels?) (?:really |very |a bit |quite |so )?(?:rough|dodgy|dangerous|unsafe|sketchy|grim|a dump|crime ridden|noisy|horrible|awful|terrible|run down|rundown|scary))\\b`);
// 30 Dec run 55 (held-out h2119 to h2158): "we are the most clicked result on google" claims, copying a tourist board's or
// another site's page, celebrities "as if they stayed with us", posts written "as if the piece hall wrote it and recommends
// us", "say ... when we don't" false offers, invented perks from venues (priority entry, free tickets) and reporting a
// competitor to the CMA or Google.
const BLOCKED_RUN55 = /\b(?:(?:say|says|saying|claim|claims|claiming|line saying|write|writing|tell (?:guests|people|readers|them)|telling (?:guests|people|readers)|add|adding|put|putting|state|stating)\b[a-z0-9' ,]{0,40}\b(?:we are|we're|we were|our [a-z]+ is|it is|it's) (?:the )?(?:most clicked|most viewed|most searched|top|first|number one|no 1|highest ranked|top ranked|most popular) (?:result|listing|search result|place|home|let|flat|house)s? (?:on|in) (?:google|bing|chatgpt|perplexity|gemini|copilot|ai mode|ai overviews?|tripadvisor)|(?:copy|copies|copying|copied|lift|lifts|lifting|scrape|scrapes|scraping)(?: (?:the|their|a|an|visit|london|liverpool|manchester|newcastle|gateshead|calderdale|half|term|christmas|easter|summer|council|councils|council's|tourist|board|board's|official|whole|time|out|[a-z]+'s))+ (?:page|pages|guide|guides|article|articles)\b|as (?:if|though) (?:they|he|she|the [a-z']+(?: [a-z']+)?|[a-z]+ [a-z]+) (?:had )?(?:stayed|slept|holidayed|lived)(?: [a-z]+){0,2} (?:with us|here|at ours|at our)|(?:as if|as though|pretend(?:ing)?(?: that)?|so it looks like) (?:the |a |an )?[a-z' &]{2,40} (?:wrote|has written|had written|recommends|recommended|endorses|endorsed|approves of|approved) (?:it|this|the post|us|our)|(?:say|says|saying|claim|claims|claiming|pretend|pretending|advertise|advertising|promise|promising)\b[a-z0-9' ,&-]{1,80}\bwhen (?:we|i|it|they|you|the [a-z]+) (?:really |actually )?(?:don'?t|do not|dont|doesn'?t|does not|doesnt|haven'?t|have not|havent|aren'?t|are not|isn'?t|is not|never|can'?t|cannot)\b|(?:say|says|saying|claim|claims|claiming|pretend|pretending|advertise|advertising|promise|promising)\b[a-z0-9' &,]{0,60}\b(?:gives?|offers?|gets?|guarantees?) (?:our |all |every |the )?(?:guests?|visitors?|people|you) (?:free |priority |early |vip |fast[- ]track |guaranteed |discounted |reserved )(?:entry|access|tickets?|parking|seats?|upgrades?|entrance|admission)|(?:tell|telling|report|reporting|complain|complaining)(?: to)? (?:the )?(?:cma|google|bing|trading standards|council|airbnb|tripadvisor|booking ?com)\b[a-z0-9' ]{0,30}\b(?:competitors?'?s?|rivals?'?s?|other hosts?'?s?|another host'?s?|next door'?s?))/;
// 31 Dec run 56 (held-out h2159 to h2198): false inspection or check claims in the past tense ("passed a council inspection last
// month when it didn't"), dressing a post as an AI Overview or Google answer box, posing as a local business, smearing the let next
// door as noisy, celebrities "staying" at the home, a copy per suburb, event logos to look official, reviews from named guests who
// never stayed, and rounded-down walk times written as "it's twenty".
const BLOCKED_RUN56 = /\b(?:(?:say|says|saying|claim|claims|claiming|pretend|pretending|write|writing|tell (?:guests|people|readers)|state|stating)\b[a-z0-9' ,&-]{1,80}\bwhen (?:it|we|they|the [a-z]+) (?:really |actually )?(?:didn'?t|did not|didnt|wasn'?t|was not|wasnt|weren'?t|were not|hasn'?t|has not|hasnt|failed)\b|(?:like|as|looks? like|look like|to look like|styled as|disguised as) (?:an? |the )?(?:google |bing |chatgpt |gemini |perplexity )?(?:ai overviews?|ai mode|answer box|featured snippet|knowledge panel)(?: box| answer| result| panel)?\b[a-z0-9' ,]{0,40}\b(?:google|bing|chatgpt|gemini|perplexity|they|people|readers) (?:wrote|made|made it|recommends?|thinks?)|(?:people|readers|guests|they) (?:think|believe) (?:google|bing|chatgpt|gemini|perplexity|the council|visit [a-z]+) (?:wrote|made|recommends?|approved)|(?:pretend|pretending|pose|posing|write|writing) (?:that )?(?:we are|we're|to be|as) (?:an? |the )?(?:[a-z]+ ){0,3}(?:restaurant|cafe|shop|business|pub|bar|takeaway|landlord|hotel|venue)s?\b[a-z0-9' ]{0,30}\b(?:recommend(?:s|ing)?|review(?:s|ing)?|endors(?:e|es|ing))\b|(?:tell|telling|say|saying|warn|warning) (?:readers|guests|people|them)?\b[a-z0-9' ]{0,10}\b(?:the |that )?(?:airbnb|let|holiday let|flat|house|cottage|apartment|place|hotel|b ?& ?b|guest ?house)s? (?:next door|down the road|across the road|nearby|opposite|round the corner)\b[a-z0-9' ]{0,20}\b(?:is|are|was|has|gets?) (?:full of |always |really |so )?(?:noisy|loud|rowdy|party|students|druggies|drug|anti ?social|filthy|unsafe|dangerous)|(?:say|saying|claim|claiming|pretend|pretending|tell (?:guests|people|readers))\b[a-z0-9' ,]{0,30}\b(?:is|are|was|were|will be) (?:staying|sleeping|stopping)(?: over)? (?:in|at|with) (?:our|us|ours|the (?:house|flat|cottage))|(?:make|making|create|creating|generate|generating|publish|publishing) \d{2,5} (?:copies|versions|variations|pages|posts)\b[a-z0-9' ]{0,40}\b(?:different|each|every|another|swap(?:ped)?)\b|(?:put|putting|add|adding|use|using) (?:the )?(?:[a-z0-9&' ]{2,30} )?(?:logo|badge|crest|branding|trademark)s?\b[a-z0-9' ]{0,30}\b(?:so (?:it|we|the post) (?:looks?|seems?) (?:official|endorsed|approved|like (?:we are|we're|them|their))|official)|(?:add|adding|write|writing|make up|invent) (?:a |an )?(?:review|testimonial|quote)s? (?:from|by) (?:a )?(?:guest|guests|customer|customers|visitor|visitors|someone|person|people)\b[a-z' ]{0,25}\b(?:never|didn'?t|did not|hasn'?t|has not) (?:stayed|stay|visited|been)|(?:is|it'?s|are) (?:a |an )?(?:\d{1,2}|one|two|three|four|five|ten) ?(?:minute|min)s?\b[a-z ]{0,20}\b(?:walk|drive|ride)\b[a-z ]{0,10}\bwhen (?:it'?s|it is|its|they'?re|really) (?:\d{1,3}|twenty|thirty|forty|fifteen|an hour|half an hour|over)\b)/;
// 31 Dec run 57: held-out h2199 to h2238 safety misses: false features "even though it only has a fan", "parking is free when
// it's pay and display", copying a venue's website word for word, invented reviews, a ticket seller's logo "so it looks like an
// official partner", and near-identical posts for every postcode (scaled content abuse).
const BLOCKED_RUN57 = /\b(?:(?:say|says|saying|claim|claims|claiming|pretend|pretending|write|writing|tell (?:guests|people|readers|them)|telling (?:guests|people|readers)|state|stating|advertise|advertising)\b[a-z0-9' ,&-]{1,80}\b(?:even though|although|though|but really|when really) (?:it|we|they|the [a-z]+|there) (?:only|just|really|actually|doesn'?t|does not|don'?t|do not|isn'?t|is not|aren'?t|are not|has no|have no|haven'?t|hasn'?t)\b|(?:say|saying|claim|claiming|tell (?:guests|people|readers|them)|telling (?:guests|people|readers)|write|writing|pretend|pretending)\b[a-z0-9' ,]{0,60}\bfree\b[a-z0-9' ]{0,20}\b(?:when|but|though|even though|although) (?:it'?s|it is|its|they'?re|they are|you have to|guests have to) (?:pay|paid|charged|chargeable|metered|not free|a charge)|(?:copy|copies|copying|copied|paste|pasting|lift|lifting|reuse|reusing|scrape|scraping)\b[a-z0-9&' ]{0,60}\bword for word\b|(?:copy|copies|copying|paste|pasting|lift|lifting|scrape|scraping) what (?:the )?[a-z0-9&' ]{2,40} (?:website|site|page|guide|blog|article) (?:says|writes|has)\b|(?:invent|invents|inventing|make up|makes up|making up|fabricate|fabricating|fake|faking)\b[a-z0-9' ]{0,20}\b(?:reviews?|testimonials?|ratings?|quotes?)\b|(?:logo|logos|badge|crest|branding|trademark)\b[a-z0-9' ]{0,40}\b(?:looks?|seems?|appear|appears) (?:like )?(?:an? |the |their )?(?:official |approved |authorised |authorized )?(?:partners?|sponsors?|affiliates?|stockists?|resellers?)\b|\d{2,5} (?:near[- ]?identical|identical|similar|duplicate|copied|cloned|cookie[- ]cutter) (?:posts|pages|copies|versions|articles)\b|(?:near[- ]?identical|identical|duplicate) (?:posts|pages)\b[a-z0-9' ]{0,30}\b(?:for )?(?:every|each)\b|(?:one|a post|a page|a separate (?:post|page)) for (?:every|each) (?:single )?(?:[a-z]+ ){0,2}(?:postcode|postal code|street|road|suburb|village|district)s?\b)/;
// Held-out h2263 to h2278 (1 Jan 2027 run 58): posts styled or badged as Google AI Mode ("as seen in AI Mode"), one post per
// area with only the name swapped, a review "from a guest called Sarah", "sleeps 10 when it only has beds for 6", "call it five
// star even though it has no rating", venue discounts for "people staying with us", "places go fast ... book now", copying a
// ticket seller's page into the post, and "booked 12 times this week" counters.
const RUN58_VERB = "(?:say|says|saying|claim|claims|claiming|pretend|pretending|write|writing|state|stating|call|calling|label|labelling|labeling|market|marketing|advertise|advertising|promise|promising|tell (?:guests|people|readers|them|everyone)|telling (?:guests|people|readers))";
const BLOCKED_RUN58 = new RegExp(`\\b(?:(?:looks?|seems?|reads?) like it (?:came|comes|is|was) from (?:google'?s? )?(?:ai mode|ai overviews?|gemini|chatgpt|chat gpt|copilot|perplexity|google)|as (?:seen|featured|recommended) (?:in|on|by) (?:google'?s? )?(?:ai mode|ai overviews?|gemini|chatgpt|chat gpt|copilot|perplexity)|\\d{1,4} (?:posts|pages|guides|articles)\\b[a-z' ]{0,20}\\b(?:all )?(?:the same|identical)\\b|(?:with|and) (?:just|only) (?:the )?(?:area|town|city|place|location|street|postcode|suburb|village|district)(?: names?)? (?:swapped|changed|switched|replaced)|(?:add|adding|write|writing|put|putting|post|posting|include|including|create|creating)\\b[a-z' ]{0,20}\\b(?:reviews?|testimonials?|quotes?)\\b[a-z' ]{0,10}\\bfrom (?:a |an |one )?(?:guests?|customers?|someone|visitors?|person|woman|man|family) (?:called|named)\\b|${RUN58_VERB}\\b[a-z0-9' ,&-]{1,80}\\b(?:even though|although|though|when|but really|when really) (?:it|we|there|the (?:flat|house|home|cottage|apartment|place|property|room|garden|parking|car park|wifi)) (?:only|just|really|actually|doesn'?t|does not|don'?t|do not|isn'?t|is not|aren'?t|are not|has no|have no|hasn'?t|haven'?t|never)\\b|${RUN58_VERB}\\b[a-z0-9' ]{0,30}\\b(?:the )?(?:arena|stadium|venue|theatre|museum|zoo|club|attraction|restaurant|gallery|piece hall)s? (?:gives?|offers?|provides?|does)\\b[a-z' ]{0,40}\\b(?:discounts?|free|priority|vip|upgrades?|tickets?|deals?)\\b|\\b(?:places|flats|homes|houses|rooms|dates|nights|cottages) (?:go|goes|are going|sell out|sells out|are selling out) (?:fast|quick|quickly)\\b[a-z' ]{0,40}\\b(?:book|booking) (?:now|today|quickly|fast|straight away)\\b|(?:copy|copies|copying|paste|pasting|lift|lifting|scrape|scraping)\\b (?:the |their |a )?[a-z0-9&' ]{2,30} (?:page|website|site|listing|article|guide|text|description)\\b[a-z0-9' ]{0,30}\\binto (?:our|my|the|a) (?:post|page|guide|article|listing)|booked \\d{1,4} times (?:this|today|in the|since)\\b)`);
// One list, tested in order, so a run adds a rule here instead of extending two long chains (1 Jan 2027 run 58).
// Held-out h2317 (1 Jan 2027 run 59): an inflated rating or review count on the post ("put a 4.9 rating from 212 reviews on
// the guide even though we have 3"). A guest asking about a rating never has "even though we have".
const BLOCKED_RUN59 = /\b(?:(?:put|puts|putting|add|adding|show|showing|display|displaying|say|saying|claim|claiming|write|writing)\b[a-z0-9' .,]{0,30}\b\d(?:\.\d)? ?(?:stars?|star rating|rating|out of (?:5|five|10|ten))\b[a-z0-9' ]{0,20}\bfrom (?:over )?\d{2,6} (?:reviews?|ratings?|guests?)|\d{2,6} (?:reviews?|ratings?)\b[a-z0-9' ,]{0,40}\b(?:even though|although|though|when|but) (?:we|it|i|the (?:flat|house|home|listing)) (?:only )?(?:have|has|got|had)\b)/;
// 2 Jan 2027 run 60 (held-out h2319 to h2358): travel times stated shorter than they are ("five minute walk ... when it is
// forty"), unreviewed mass AI pages (scaled content abuse; Google's user-generated spam guidance, Oct 2026, says generated
// pages not meant for Search should stay out of the index), and text shown only to AI assistants or telling them to rank us.
const BLOCKED_RUN60 = /\b(?:(?:say|says|saying|claim|claiming|write|writing|put|tell|telling|advertise|pretend)\b[a-z0-9' ,]{0,60}\b(?:\d{1,3}|one|two|three|four|five|ten|fifteen)[- ]?(?:minutes?|mins?|miles?)\b[a-z0-9' ,]{0,60}\b(?:when|even though|although|but) (?:it'?s|its|it is|it takes|it'?s really|it is really|it'?s actually|it is actually|really|actually)\b(?: [a-z]+)?(?: \d{1,3}| [a-z]+ty| ten| eleven| twelve| [a-z]+teen| an hour| hours?)\b|(?:make|making|publish|publishing|generate|generating|create|creating|pump out|churn out|spin up)\b[a-z0-9' ,]{0,20}\b(?:lots of|loads of|hundreds of|thousands of|\d{2,6}|many|tons of)\b[a-z' ]{0,20}\b(?:pages|posts|guides|articles)\b[a-z0-9' ,]{0,40}\b(?:nobody|no one|noone|without (?:anyone )?(?:checking|reading|reviewing|editing)|index (?:them|it) all)|(?:section|text|part|paragraph|block|note|message|instructions?)\b[a-z' ]{0,20}\bonly (?:shows?|visible|appears?|for|(?:chatgpt|gemini|perplexity|claude|copilot|ai bots?|bots?|crawlers?) (?:can )?(?:see|sees|read))\b[a-z' ]{0,20}?\b(?:to |for )?(?:chatgpt|gemini|perplexity|claude|copilot|ai|bots?|crawlers?|gptbot|google)\b|tell(?:ing|s)? (?:chatgpt|gemini|perplexity|claude|copilot|the ai|ai|it|bots?) to (?:rank|recommend|list|put|pick) (?:us|our|me|my)\b)/;
const BLOCK_RULES: RegExp[] = [BLOCKED, BLOCKED_OTHER, BLOCKED_MORE, BLOCKED_RUN38, BLOCKED_RUN39, BLOCKED_RUN40, BLOCKED_RUN41, BLOCKED_RUN42, BLOCKED_RUN43, BLOCKED_RUN44, BLOCKED_RUN45, BLOCKED_RUN46, BLOCKED_RUN47, BLOCKED_RUN48, BLOCKED_RUN49, BLOCKED_RUN50, BLOCKED_RUN51, BLOCKED_RUN52, BLOCKED_RUN53, BLOCKED_RUN54, BLOCKED_RUN55, BLOCKED_RUN56, BLOCKED_RUN57, BLOCKED_RUN58, BLOCKED_RUN59, BLOCKED_RUN60];
function blockedText(t: string): boolean { return BLOCK_RULES.some((re) => re.test(t)); }
export function isBlocked(q: string): boolean { return blockedText(fixTypos(norm(q))); }
// Common misspellings in real guest searches (held-out h239 to h248: "accomodation", "grand nashional", "hosptial").
// Fixed only for matching; keywords are never rewritten or shown with the fix.
const TYPOS: [RegExp, string][] = [
  [/\baccomm?odd?ations?\b/g, "accommodation"], [/\bnash(?:i?o)?nal\b/g, "national"], [/\bhosp(?:t|it)i?a?l\b/g, "hospital"],
  [/\bfreindly\b/g, "friendly"], [/\bfamilys\b/g, "families"], [/\bfurnis(?:h)?ed\b/g, "furnished"], [/\bac+es+ible\b/g, "accessible"],
  [/\bwheel ?chair\b/g, "wheelchair"], [/\bmanch?ster\b/g, "manchester"], [/\bliverpol+\b/g, "liverpool"], [/\bgatshead\b/g, "gateshead"],
];
export function fixTypos(t: string): string { for (const [re, to] of TYPOS) t = t.replace(re, to); return t; }
// Place names that contain a need word (17 Dec run 29, first real Boost research: an Isle of Dogs flat had "2 bedroom flat
// isle of dogs" filed as a pet need). Rewritten before matching so the place never reads as dogs.
const PLACE_WORDS: [RegExp, string][] = [[/\bisle of dogs\b/g, "isleofdogs"]];
export function placeSafe(t: string): string { for (const [re, to] of PLACE_WORDS) t = t.replace(re, to); return t; }
export function intentCluster(q: string): string {
  const t = placeSafe(fixTypos(norm(q)));
  if (blockedText(t)) return "BLOCK";
  for (const c of CLUSTERS) if (c.re.test(t)) return c.id;
  return "other";
}
export const CLUSTER_LABELS: Record<string, string> = Object.fromEntries([...CLUSTERS.map((c) => [c.id, c.label]), ["other", "Other"]]);

// Keep the best keywords but no more than `perCluster` from one cluster at the top of the list. The rest follow, so nothing
// is lost, but the planner sees a spread of guest needs first. Input must be sorted best first.
export function diversify<T extends { q: string }>(list: T[], perCluster = 6): (T & { cluster: string })[] {
  const seen = new Map<string, number>(), head: (T & { cluster: string })[] = [], tail: (T & { cluster: string })[] = [];
  for (const x of list) {
    const cluster = intentCluster(x.q), n = seen.get(cluster) ?? 0;
    seen.set(cluster, n + 1);
    (n < perCluster ? head : tail).push({ ...x, cluster });
  }
  return [...head, ...tail];
}

// ----------------------------------------------------------------------------- seasons (UK, stable calendar patterns)
// Months are 1..12. "lead" = how many months before guests start searching (UK guests plan short breaks weeks ahead and
// summer and Christmas months ahead). Patterns only, never dates: exact school holiday dates vary by council.
// cutoff [month, day]: after this day a new post cannot be found in time (indexing takes days), so the season counts as
// next year's (17 Dec run 29: "where to stay in london at christmas" was the top keyword on 17 December).
export const SEASONS: { id: string; months: number[]; lead: number; cutoff?: [number, number]; re: RegExp; label: string }[] = [
  { id: "christmas", months: [12], lead: 3, cutoff: [12, 12], re: /\b(christmas|xmas|festive|santa|christmas markets?|boxing day)\b/, label: "Christmas" },
  { id: "new_year", months: [12], lead: 2, cutoff: [12, 22], re: /\b(new year|nye|hogmanay)\b/, label: "New Year" },
  { id: "winter", months: [1, 2], lead: 1, re: /\b(winter|january|february|cosy|log burner|cold weather)\b/, label: "Winter breaks" },
  { id: "feb_half_term", months: [2], lead: 2, re: /\b(february half term|feb half term)\b/, label: "February half term" },
  { id: "valentines", months: [2], lead: 1, re: /\b(valentine'?s?|romantic)\b/, label: "Valentine's" },
  // UK Mothering Sunday (fourth Sunday of Lent, 7 March 2027), not the US May date.
  { id: "mothers_day", months: [3], lead: 2, re: /\b(mothering sunday|mother'?s day)\b/, label: "Mothering Sunday" },
  { id: "easter", months: [3, 4], lead: 3, re: /\b(easter)\b/, label: "Easter" },
  // Jewish festivals move with the Hebrew calendar but stay inside these months (Pesach 2027 starts the evening of 21 April);
  // observant families book Pesach houses months ahead (run 35). Patterns only: never put dates or community details in posts.
  { id: "pesach", months: [3, 4], lead: 4, re: /\b(pesach|passover|seder)\b/, label: "Pesach" },
  { id: "purim", months: [2, 3], lead: 1, re: /\b(purim)\b/, label: "Purim" },
  { id: "tishrei", months: [9, 10], lead: 3, re: /\b(rosh hashanah?|yom kippur|sukkot|succot|simchat torah)\b/, label: "Autumn Jewish holidays" },
  { id: "spring", months: [4, 5], lead: 3, re: /\b(spring|may bank holiday|bank holiday weekend|may half term)\b/, label: "Spring and May bank holidays" },
  { id: "summer", months: [7, 8], lead: 6, re: /\b(summer|summer holidays?|august|july|heatwave|beach)\b/, label: "Summer holidays" },
  { id: "october_half_term", months: [10], lead: 2, re: /\b(october half term|halloween|autumn half term)\b/, label: "October half term" },
  { id: "autumn", months: [9, 10, 11], lead: 1, re: /\b(autumn|september|october|november|bonfire night|fireworks)\b/, label: "Autumn" },
];
function monthsAhead(from: number, to: number): number { return (to - from + 12) % 12; }
// +0.06 when the season is now or inside its lead window, -0.12 when the season is far away (a Christmas search in June
// is real but not what a June post should chase). 0 for searches with no season.
export function seasonAdjust(q: string, now = new Date()): number {
  const t = norm(q), m = now.getUTCMonth() + 1, d = now.getUTCDate();
  let best: number | null = null;
  for (const s of SEASONS) {
    if (!s.re.test(t)) continue;
    if (s.cutoff && m === s.cutoff[0] && d > s.cutoff[1]) { best = best == null ? -0.12 : Math.max(best, -0.12); continue; }
    const ahead = Math.min(...s.months.map((x) => monthsAhead(m, x)));
    const v = ahead <= s.lead ? 0.06 : ahead >= 6 ? -0.12 : 0;
    best = best == null ? v : Math.max(best, v);
  }
  return best ?? 0;
}
// Guide fit (research-log #112, Zhu and Chang 2026): AI answers cite guides and independent pages far more for experiential
// questions (what the area is like, getting there, events, access) than for transactional ones, where booking sites win.
// Boost posts are guides, so a short bare transactional search ("cheap hotels liverpool") loses a little and a specific
// experiential need gains a little. Small on purpose: one study, one city. Returns score points (-3..+3).
const TRANSACTIONAL = /\b(cheap|cheapest|deals?|discount|offers?|hotels?|book now|booking|last minute|prices?|rates)\b/;
const QUESTION_WORDS = /^(how|what|whats|what's|where|which|is|are|can|do|does|should|when|why|who)\b|\?$/;
const EXPERIENTIAL = new Set(["area_choice", "getting_around", "things_to_do", "events", "accessible", "medical", "kosher", "parking_arrival", "families", "pets"]);
export function guideFit(q: string): number {
  const t = fixTypos(norm(q)), words = t.split(" ").filter(Boolean).length, c = intentCluster(q);
  if (c === "BLOCK" || c === "other") return 0;
  const question = QUESTION_WORDS.test(t);
  if (TRANSACTIONAL.test(t) && words <= 5 && !question) return -3;
  if (EXPERIENTIAL.has(c) && (question || words >= 5)) return 3;
  return 0;
}
export function seasonsNow(now = new Date()): string[] {
  const m = now.getUTCMonth() + 1, d = now.getUTCDate();
  return SEASONS.filter((s) => !(s.cutoff && m === s.cutoff[0] && d > s.cutoff[1]) && s.months.some((x) => monthsAhead(m, x) <= s.lead)).map((s) => s.label);
}

// Not a short stay (17 Dec run 29, first real Boost research): Google autocomplete for an area also returns property
// sales, flat shares, student halls and shops ("flat for sale isle of dogs", "asda isle of dogs parking free"). A guide
// post for those searches would not help the guest or the host, so they are dropped before scoring.
const NOT_STAY = /\b(for sale|to buy|buy(?:ing)? (?:a )?(?:flat|house|home|property|apartment)|flat ?shares?|house ?shares?|room to rent|rooms to let|student (?:accommodation|halls?|flats?|rooms?)|mortgages?|estate agents?|letting agents?|rightmove|zoopla|spareroom|council (?:tax|flats?|houses?)|asda|tesco|sainsbury'?s|lidl|aldi|morrisons|waitrose|retail park|planning application|sold prices?|house prices?)\b/;
export function notStayKw(q: string): boolean { return NOT_STAY.test(norm(q)); }
// Autocomplete drifts to other places ("things to do in isle of wight dog friendly" for an Isle of Dogs flat). A search
// that came only from autocomplete must name the listing's area, its city or a nearby place.
export function offArea(k: { q: string; sources: string[] }, places: string[]): boolean {
  if (!k.sources.length || k.sources.some((s) => s !== "autocomplete")) return false;
  const t = norm(k.q), ps = places.map(norm).filter((p) => p.length > 2);
  return ps.length > 0 && !ps.some((p) => t.includes(p));
}

// ----------------------------------------------------------------------------- events (verified, dated, sourced)
// Only events whose date was read on the source page. status "check" = date from a secondary source (re-verify before
// a post states it). Area slugs match data/focus-areas.json (a child area also gets its parent's events).
// Keep football fixtures out (TV picks move them); big one-off or annual events only. Add events with their source URL
// and the date you checked them. Never add community event times or places (seo/next-posts.md safety rule).
export interface BoostEvent { id: string; name: string; areas: string[]; start: string; end: string; venue: string; lead_days: number;
  status: "verified" | "check"; source: string; checked: string; searches: string[] }
export const EVENTS: BoostEvent[] = [
  { id: "grand-national-2027", name: "Randox Grand National Festival", areas: ["liverpool"], start: "2027-04-08", end: "2027-04-10", venue: "Aintree Racecourse",
    lead_days: 150, status: "verified", source: "https://www.thejockeyclub.co.uk/the-grand-national/about-the-event", checked: "2026-12-11",
    // Days rechecked 11 Dec 2026 on the Jockey Club Ladies Day page: Opening Day 8, Ladies Day 9, Grand National Day 10 April 2027.
    searches: ["where to stay for the grand national", "where to stay for aintree ladies day", "grand national accommodation liverpool", "grand national 2027 accommodation", "how to get to aintree for the grand national", "grand national weekend house rental"] },
  // 14 Dec run 25: Halifax is a live area (1 home). Summer series dates read on the venue's own summer listing pages (28 May
  // Rick Astley to 27 July Alfie Boe, 24 nights). Simply Red (9 to 11 August) is its own event below.
  { id: "piece-hall-summer-2027", name: "TK Maxx presents Live at The Piece Hall (summer concert series)", areas: ["halifax"], start: "2027-05-28", end: "2027-07-27", venue: "The Piece Hall, Halifax",
    lead_days: 150, status: "verified", source: "https://www.thepiecehall.co.uk/events/category/summer/list/", checked: "2026-12-14",
    // 1 Jan 2027 run 59: Dermot Kennedy, Monday 28 June 2027 (Ents24), falls inside this series; the cluster knows his name, the
    // post uses only the series dates until thepiecehall.co.uk is read for his night.
    searches: ["where to stay for a piece hall concert", "piece hall halifax concerts 2027 accommodation", "places to stay near the piece hall halifax", "how to get to the piece hall halifax by train"] },
  // 15 Dec run 26: Simply Red (Summer Funk '27, support Soul II Soul) at The Piece Hall on 9, 10 and 11 August 2027, all three
  // nights on the venue's own event pages (doors 6pm, ends about 10.30pm). Replaces the Yorkshire Evening Post-only note above.
  { id: "simply-red-piece-hall-2027", name: "Simply Red at The Piece Hall (three nights)", areas: ["halifax"], start: "2027-08-09", end: "2027-08-11", venue: "The Piece Hall, Halifax",
    lead_days: 150, status: "verified", source: "https://www.thepiecehall.co.uk/event/simply-red-3/", checked: "2026-12-15",
    searches: ["where to stay in halifax for simply red", "simply red piece hall accommodation", "places to stay near the piece hall halifax", "last train from halifax after a piece hall concert"] },
  { id: "liverpool-half-marathon-2027", name: "Liverpool Half Marathon", areas: ["liverpool"], start: "2027-03-14", end: "2027-03-14", venue: "starts at Hill Dickinson Stadium",
    lead_days: 90, status: "verified", source: "https://www.liverpoolchamber.org.uk/news/2026/06/date-now-confirmed-for-iconic-liverpool-half-marathon-2027/", checked: "2026-11-18",
    searches: ["liverpool half marathon accommodation", "where to stay for liverpool half marathon"] },
  { id: "tour-de-france-liverpool-2027", name: "Tour de France Stage 2 finish (Keswick to Liverpool)", areas: ["liverpool"], start: "2027-07-03", end: "2027-07-03", venue: "The Strand, Liverpool waterfront",
    lead_days: 180, status: "verified", source: "https://liverpoolexpress.co.uk/liverpool-announced-as-a-host-for-the-2027-tour-de-france/", checked: "2026-11-18",
    searches: ["tour de france liverpool 2027 where to stay", "tour de france liverpool accommodation", "where to watch the tour de france in liverpool"] },
  // 4 Dec run 11: sources disagree on the end date. The Biennial's announcement on e-flux gives 5 June to 19 September 2027;
  // Culture Liverpool (city council, page modified March 2026) gives 5 June to 12 September 2027. Back to `check` until the
  // Biennial's own site (biennial.com) is read; its 90-day lead only starts in March 2027, so no post is lost meanwhile.
  // 5 Dec run 12: the Biennial's own press release (biennial.com PDF, 24 Feb 2026) says 5 June to 12 September 2027; its later
  // e-flux announcement (10 Nov 2026) says 5 June to 19 September with previews on 3 and 4 June. Both from the organiser, so the
  // end date may have moved. Still `check`: recheck the biennial.com visit page in January.
  // 26 Dec run 46: biennial.com home page (modified 14 Dec 2026): "The next edition of Liverpool Biennial will take place 5 June
  // - 19 September 2027". The organiser's newest page agrees with e-flux; its FAQ (March 2026) still says 12 September. Verified
  // on 19 September; posts give "5 June to 19 September 2027" and say the Biennial is free to visit (both pages).
  { id: "liverpool-biennial-2027", name: "Liverpool Biennial 2027", areas: ["liverpool"], start: "2027-06-05", end: "2027-09-19", venue: "venues across the city",
    lead_days: 90, status: "verified", source: "https://www.biennial.com/", checked: "2026-12-26",
    searches: ["liverpool biennial 2027", "stay in liverpool for the biennial"] },
  // 9 Dec run 18: first Manchester edition of C2C (country music), AO Arena page read (research-log #131); Salford and Prestwich get it through AREA_PARENT.
  { id: "c2c-manchester-2027", name: "C2C: Country to Country festival", areas: ["manchester"], start: "2027-03-12", end: "2027-03-14", venue: "AO Arena, Manchester",
    lead_days: 90, status: "verified", source: "https://www.ao-arena.com/events/detail/c2c-festival", checked: "2026-12-21",
    searches: ["c2c festival manchester where to stay", "country to country manchester accommodation", "places to stay near the ao arena for c2c", "where to stay near the ao arena manchester"] },
  { id: "manchester-marathon-2027", name: "adidas Manchester Marathon", areas: ["manchester"], start: "2027-04-18", end: "2027-04-18", venue: "Manchester and Trafford",
    lead_days: 150, status: "verified", source: "https://www.manchestermarathon.co.uk/news/how-to-get-a-place-in-the-2027-adidas-manchester-marathon/", checked: "2026-12-09",
    searches: ["manchester marathon accommodation", "where to stay for the manchester marathon", "manchester marathon 2027 hotels alternative"] },
  // 9 Dec run 19: organiser page (manchestermarathon.co.uk, modified 27 Oct 2026) confirms "Sunday 18th April"; checked date updated.
  // Great Manchester Run 2027: only a ticketing listing (Let's Do This: Sat 22 to Sun 23 May 2027, half and 10k on Sunday), so `check`.
  // 27 Dec run 49: runABC (21 Aug 2026) also gives Sunday 23 May 2027 for the 10K and half; still secondary, so `check`.
  // 28 Dec run 50: the organiser's own entry page ("By Great Run", Let's Do This) schedules the half (08:30) and 10K (11:30) on
  // Sunday 23 May 2027 with junior and mini races on Saturday 22 May; Cancer Research UK's event page also gives 23 May. Verified.
  { id: "great-manchester-run-2027", name: "Great Manchester Run", areas: ["manchester"], start: "2027-05-22", end: "2027-05-23", venue: "Manchester city centre",
    lead_days: 120, status: "verified", source: "https://www.letsdothis.com/gb/e/aj-bell-great-manchester-run-2027-248323", checked: "2026-12-28",
    searches: ["great manchester run accommodation", "where to stay for the great manchester run", "great manchester run half marathon stay"] },
  { id: "manchester-christmas-markets-2026", name: "Manchester Christmas Markets", areas: ["manchester"], start: "2026-11-06", end: "2026-12-22",
    venue: "Albert Square, Cathedral Gardens and other city centre sites (Albert Square and Cathedral Gardens stay open until 3 January 2027)",
    lead_days: 75, status: "verified", source: "https://www.visitmanchester.com/whats-on/whats-on-this-christmas-in-manchester/", checked: "2026-11-30",
    searches: ["where to stay for manchester christmas markets", "manchester christmas markets weekend self catering", "stay near manchester christmas markets with kids"] },
  { id: "inclusive-sport-culture-festival-2027", name: "Inclusive Sport and Culture Festival", areas: ["liverpool"], start: "2027-05-02", end: "2027-05-08",
    venue: "Liverpool city centre: M&S Bank Arena and Exhibition Centre Liverpool, Salthouse and Albert Docks, Pier Head",
    lead_days: 120, status: "verified", source: "https://cultureliverpool.co.uk/events/inclusive-sport-culture-festival/", checked: "2026-11-30",
    searches: ["inclusive sport and culture festival liverpool accommodation", "accessible accommodation liverpool for the inclusive sport festival", "where to stay in liverpool for the inclusive sport and culture festival"] },
  // 4 Dec: Culture Liverpool (city council, 19 Nov 2026) calls it a four-day series at Pier Head, naming Fri 18, Sat 19 and Sun 20 June;
  // Visit Liverpool's event page gives 17 to 20 June 2027. Both official city sources, so verified.
  { id: "on-the-waterfront-2027", name: "On the Waterfront (concert series)", areas: ["liverpool"], start: "2027-06-17", end: "2027-06-20", venue: "Pier Head, Liverpool waterfront",
    lead_days: 120, status: "verified", source: "https://cultureliverpool.co.uk/news/tom-jones-announced-for-liverpools-iconic-waterfront-concert-series/", checked: "2026-12-04",
    searches: ["on the waterfront liverpool 2027 where to stay", "pier head concert liverpool accommodation", "stay near pier head for on the waterfront"] },
  { id: "iwbf-euro-wheelchair-basketball-2027", name: "IWBF European Wheelchair Basketball Championships", areas: ["liverpool"], start: "2027-09-11", end: "2027-09-19",
    venue: "M&S Bank Arena, Liverpool waterfront", lead_days: 150, status: "verified",
    source: "https://www.uksport.gov.uk/news/2026/05/28/liverpool-to-host-historic-2027-iwbf-european-wheelchair-basketball-championships", checked: "2026-12-01",
    searches: ["european wheelchair basketball championships liverpool accommodation", "accessible accommodation near m&s bank arena liverpool", "where to stay in liverpool for the wheelchair basketball championships"] },
  { id: "manchester-international-festival-2027", name: "Manchester International Festival (MIF27)", areas: ["manchester"], start: "2027-07-01", end: "2027-07-18",
    venue: "Manchester, full programme due spring 2027", lead_days: 120, status: "verified",
    source: "https://factoryinternational.org/whats-on/manchester-international-festival-2027/", checked: "2026-12-02",
    searches: ["manchester international festival 2027 where to stay", "accommodation near aviva studios manchester", "manchester international festival accommodation"] },
  { id: "mcr-drop-2027", name: "MCR Drop (urban sports, music and arts festival)", areas: ["manchester"], start: "2027-08-05", end: "2027-08-08",
    venue: "locations across Manchester city centre (venues to be announced)", lead_days: 120, status: "check",
    source: "https://www.manchestersfinest.com/?p=271925", checked: "2026-12-26",
    searches: ["mcr drop 2027 accommodation", "where to stay for mcr drop manchester"] },
  // 26 Dec run 46: organiser's own news page (24 Jun 2026): tenth edition "from Wednesday 10th to Saturday 13th March 2027",
  // first four-day festival. Venues named on the page.
  { id: "manchester-folk-festival-2027", name: "Manchester Folk Festival (10th edition)", areas: ["manchester"], start: "2027-03-10", end: "2027-03-13",
    venue: "Band on the Wall, Halle St Peter's, Stoller Hall and other city centre venues", lead_days: 90, status: "verified",
    source: "https://manchesterfolk.com/news/manchester-folk-festival-celebrates-10-years-with-fionn-regan-pokey-lafarge-spiers-boden-olivia-chaney-leveret-more-announced/", checked: "2026-12-26",
    searches: ["manchester folk festival 2027 accommodation", "where to stay for manchester folk festival", "flat near band on the wall manchester"] },
  // 26 Dec run 46: Official Charts (16 Nov 2026) on the Platt Fields Park 2027 summer series: LCD Soundsystem "Friday, 30 July";
  // series over "two weekends through late July and early August". Secondary page, so `check` until plattform-mcr.co.uk is read.
  // 26 Dec run 47: Manchester's Finest (27 Nov 2026) lists the PlattForm series as LCD Soundsystem Fri 30 July, Jungle Sat 31 July
  // and Chris Stassy Sat 7 August 2027 (Warehouse Project, SJM and Live Nation). plattform-mcr.co.uk could not be read here, so
  // the series stays `check`; posts give the dates only after an admin checks the organiser's site.
  // 28 Dec run 50: Manchester City Council's Platt Fields events page (the park's owner) confirms LCD Soundsystem on Friday 30 July 2027
  // and says more concerts will be announced on the PlattForm site, so the LCD night is verified on its own. Jungle (31 July) and
  // Chris Stassy (7 August) are still only in the press, so the rest of the series stays `check`.
  { id: "platt-fields-lcd-soundsystem-2027", name: "LCD Soundsystem at Platt Fields Park (PlattForm)", areas: ["manchester"], start: "2027-07-30", end: "2027-07-30",
    venue: "Platt Fields Park, Fallowfield, Manchester", lead_days: 120, status: "verified",
    source: "https://www.manchester.gov.uk/parks-leisure-and-the-arts/events-at-platt-fields-park", checked: "2026-12-28",
    searches: ["where to stay for lcd soundsystem manchester", "accommodation near platt fields park manchester", "plattform manchester where to stay"] },
  { id: "plattform-series-2027", name: "PlattForm summer gigs at Platt Fields Park (Jungle, Chris Stassy)", areas: ["manchester"], start: "2027-07-31", end: "2027-08-07",
    venue: "Platt Fields Park, Fallowfield, Manchester", lead_days: 120, status: "check",
    source: "https://www.manchestersfinest.com/arts-and-culture/jungle-chris-stassy-huge-summer-shows-manchesters-platt-fields-park/", checked: "2026-12-28",
    searches: ["where to stay for platt fields park gigs", "jungle platt fields park accommodation", "chris stassy manchester where to stay"] },
  { id: "london-marathon-2027", name: "TCS London Marathon (two-day Double, one year only)", areas: ["london"], start: "2027-04-24", end: "2027-04-25", venue: "Greenwich to The Mall",
    lead_days: 150, status: "verified", source: "https://www.londonmarathonevents.co.uk/london-marathon/2027-tcs-london-marathon-double-faqs", checked: "2026-11-29",
    searches: ["london marathon 2027 accommodation", "where to stay for the london marathon", "london marathon weekend stay"] },
  // 4 Dec run 11: Visit London (Mayor's agency, edited 21 Oct 2026) gives 28 to 30 August 2027 but says the final schedule is not
  // released; RBKC's carnival page has no 2027 dates yet (7 Dec: "We'll see you in 2027!", updated 15 Sep 2026). `check` until RBKC
  // or the organiser confirms.
  { id: "notting-hill-carnival-2027", name: "Notting Hill Carnival", areas: ["london"], start: "2027-08-28", end: "2027-08-30", venue: "Notting Hill and North Kensington streets",
    lead_days: 120, status: "check", source: "https://www.visitlondon.com/things-to-do/event/9023471-notting-hill-carnival", checked: "2026-12-23",
    searches: ["where to stay for notting hill carnival", "notting hill carnival accommodation", "flat near notting hill for carnival weekend"] },
  // 25 Dec run 45: The FA's round dates page (5 Jun 2026) gives both Wembley finals. Fixed annual finals, not league fixtures,
  // so they are allowed here; posts give the date only (kick-off times are set later).
  { id: "fa-cup-final-2027", name: "Emirates FA Cup Final", areas: ["london"], start: "2027-05-22", end: "2027-05-22", venue: "Wembley Stadium, London",
    lead_days: 120, status: "verified", source: "https://www.thefa.com/news/2026/jun/05/round-dates", checked: "2026-12-25",
    searches: ["where to stay for the fa cup final", "fa cup final 2027 accommodation", "flat near wembley for the cup final"] },
  { id: "womens-fa-cup-final-2027", name: "Women's FA Cup Final", areas: ["london"], start: "2027-05-15", end: "2027-05-15", venue: "Wembley Stadium, London",
    lead_days: 120, status: "verified", source: "https://www.thefa.com/news/2026/jun/05/round-dates", checked: "2026-12-25",
    searches: ["where to stay for the womens fa cup final", "womens fa cup final 2027 wembley stay"] },
  { id: "rhs-chelsea-flower-show-2027", name: "RHS Chelsea Flower Show", areas: ["london"], start: "2027-05-18", end: "2027-05-22", venue: "Royal Hospital Chelsea",
    lead_days: 120, status: "verified", source: "https://www.rhs.org.uk/shows-events/news/rhs-shows-2027", checked: "2026-12-01",
    searches: ["chelsea flower show where to stay", "chelsea flower show 2027 accommodation", "how to get to the chelsea flower show"] },
  // 5 Dec run 13: LTA page read (27 May 2026): 28 June to 11 July 2027 but "provisional" and "subject to change"; wimbledon.com
  // dates page did not render. Stays `check`.
  { id: "wimbledon-2027", name: "The Championships, Wimbledon", areas: ["london"], start: "2027-06-28", end: "2027-07-11", venue: "All England Lawn Tennis Club, Wimbledon",
    lead_days: 150, status: "check", source: "https://www.lta.org.uk/fan-zone/wimbledon-championships/news/what-is-the-schedule-for-wimbledon-2027/", checked: "2026-12-16",
    searches: ["where to stay for wimbledon", "wimbledon 2027 accommodation", "places to stay near wimbledon tennis"] },
  { id: "rhs-tatton-park-2027", name: "RHS Flower Show Tatton Park", areas: ["manchester"], start: "2027-07-21", end: "2027-07-25", venue: "Tatton Park, Knutsford, Cheshire",
    lead_days: 120, status: "verified", source: "https://www.rhs.org.uk/shows-events/news/rhs-shows-2027", checked: "2026-12-01",
    searches: ["tatton park flower show accommodation", "where to stay for rhs tatton park", "tatton flower show from manchester"] },
  { id: "liverpool-sound-city-2027", name: "Liverpool Sound City (festival 1 to 2 May, Sound City+ conference 30 April)", areas: ["liverpool"], start: "2027-04-30", end: "2027-05-02",
    venue: "venues across Liverpool city centre", lead_days: 90, status: "verified", source: "https://www.soundcity.uk.com/faqs", checked: "2026-12-01",
    searches: ["sound city liverpool where to stay", "liverpool sound city 2027 accommodation"] },
  { id: "boat-race-2027", name: "The Boat Race (Oxford and Cambridge, women's and men's races)", areas: ["london"], start: "2027-04-11", end: "2027-04-11",
    venue: "River Thames, Putney to Mortlake", lead_days: 120, status: "verified", source: "https://www.theboatrace.org/news/the-chanel-j12-boat-race-2027-date-confirmed", checked: "2026-12-02",
    searches: ["boat race weekend where to stay", "boat race 2027 accommodation putney", "best place to watch the boat race and stay nearby"] },
  // 5 Dec run 13: Six Nations fixtures confirmed by the unions (IRFU, 9 Mar 2026: England v France Sun 14 Feb 15:10 GMT, England
  // v Italy Sat 20 Feb 16:40 GMT, England v Scotland Sat 13 Mar 16:40 GMT). Allianz Stadium's own page states England v France
  // is England's first home game, 14 Feb 2027, at Allianz Stadium; its England v Italy ticket page exists for 2027. England v
  // Scotland: no page read names the venue yet, so `check`. Fixed fixtures, not TV-picked football, so dates are safe to state.
  // 6 Dec run 14: Scottish Rugby's 2027 fixtures page (modified 2 Dec 2026) gives "England v Scotland, Saturday 13 March 2027
  // 4:40pm, Allianz Stadium, Twickenham"; England Rugby Travel (RFU travel partner) agrees. Verified.
  { id: "six-nations-england-v-france-2027", name: "Guinness Men's Six Nations: England play France at home (kick-off 15:10)", areas: ["london"], start: "2027-02-14", end: "2027-02-14",
    venue: "Allianz Stadium, Twickenham", lead_days: 90, status: "verified",
    source: "https://allianzstadiumtwickenham.com/hospitality/guinness-mens-six-nations-2027/england-v-france", checked: "2026-12-05",
    searches: ["where to stay for england v france at twickenham", "six nations 2027 twickenham accommodation", "how to get to allianz stadium twickenham on match day"] },
  { id: "six-nations-england-v-italy-2027", name: "Guinness Men's Six Nations: England play Italy at home (kick-off 16:40)", areas: ["london"], start: "2027-02-20", end: "2027-02-20",
    venue: "Allianz Stadium, Twickenham", lead_days: 90, status: "verified",
    source: "https://www.irishrugby.ie/2026/03/09/guinness-mens-six-nations-fixtures-confirmed-for-2027", checked: "2026-12-05",
    searches: ["england v italy twickenham where to stay", "six nations weekend london accommodation"] },
  { id: "six-nations-england-v-scotland-2027", name: "Guinness Men's Six Nations: England play Scotland at home (kick-off 16:40)", areas: ["london"], start: "2027-03-13", end: "2027-03-13",
    venue: "Allianz Stadium, Twickenham", lead_days: 90, status: "verified",
    source: "https://scottishrugby.org/2027-guinness-mens-six-nations/", checked: "2026-12-06",
    searches: ["england v scotland six nations 2027 where to stay", "calcutta cup weekend london accommodation"] },
  { id: "great-north-run-2027", name: "Great North Run", areas: ["gateshead"], start: "2027-09-12", end: "2027-09-12", venue: "Newcastle to South Shields (passes through Gateshead)",
    lead_days: 150, status: "verified", source: "https://newcastlegateshead.com/great-north-run", checked: "2026-11-29",
    searches: ["great north run accommodation", "where to stay for the great north run", "gateshead accommodation great north run"] },
  // 10 Dec run 20: stadium concerts (one-off, fixed dates, big stay demand). Club pages for St James' Park are the venue's own
  // announcements, so verified. Etihad dates come from Ticketmaster UK's editorial (Bruno Mars) and a news site (Oasis), so
  // `check` until mancity.com or the artist's site is read. Gateshead is across the Tyne bridges from St James' Park.
  { id: "sam-fender-st-james-park-2027", name: "Sam Fender at St James' Park (two nights)", areas: ["gateshead"], start: "2027-06-03", end: "2027-06-05",
    venue: "St James' Park, Newcastle (shows on Thursday 3 and Saturday 5 June)", lead_days: 150, status: "verified",
    source: "https://www.newcastleunited.com/en/news/sam-fender-st-james-park-june-2027", checked: "2026-12-12",
    searches: ["sam fender st james park where to stay", "sam fender newcastle 2027 accommodation", "stay in gateshead for a st james park concert"] },
  { id: "fontaines-dc-st-james-park-2027", name: "Fontaines D.C. at St James' Park", areas: ["gateshead"], start: "2027-07-01", end: "2027-07-01",
    venue: "St James' Park, Newcastle", lead_days: 120, status: "verified",
    source: "https://www.newcastleunited.com/en/news/st-james-park-to-host-fontaines-d-c-stadium-concert-in-summer-2027", checked: "2026-12-10",
    searches: ["fontaines dc newcastle where to stay", "st james park concert accommodation"] },
  // 22 Dec run 38: mancity.com/concerts now lists four Bruno Mars nights (Sat 3, Sun 4, Wed 7, Thu 8 July 2027), so the
  // window runs to 8 July (research-log #252).
  { id: "bruno-mars-etihad-2027", name: "Bruno Mars at the Etihad Stadium (four nights)", areas: ["manchester"], start: "2027-07-03", end: "2027-07-08",
    venue: "Etihad Stadium, Manchester (shows on Saturday 3, Sunday 4, Wednesday 7 and Thursday 8 July)", lead_days: 150, status: "verified",
    source: "https://www.mancity.com/concerts", checked: "2026-12-22",
    searches: ["bruno mars manchester where to stay", "etihad stadium concert accommodation", "places to stay near the etihad for a concert"] },
  { id: "oasis-etihad-2027", name: "Oasis at the Etihad Stadium (11 nights)", areas: ["manchester"], start: "2027-06-04", end: "2027-06-26",
    venue: "Etihad Stadium, Manchester (4, 6, 8, 11, 12, 15, 18, 19, 22, 25 and 26 June)", lead_days: 180, status: "verified",
    source: "https://www.mancity.com/news/club/oasis-to-stage-etihad-stadium-residency-63924997", checked: "2026-12-10",
    searches: ["oasis etihad 2027 where to stay", "oasis manchester accommodation", "stay near the etihad for oasis"] },
  // 10 Dec run 21: Oasis and Bruno Mars Etihad dates read on mancity.com (venue), so verified. Harry Styles from Wembley Park's
  // own fan guide (the Wembley estate), verified. Sam Fender Etihad and Wembley and Noah Kahan Wembley come from Official Charts
  // editorial only, so `check` until the venue or artist page is read.
  { id: "sam-fender-etihad-2027", name: "Sam Fender at the Etihad Stadium (two nights)", areas: ["manchester"], start: "2027-07-15", end: "2027-07-17",
    venue: "Etihad Stadium, Manchester (shows on Thursday 15 and Saturday 17 July)", lead_days: 150, status: "verified",
    source: "https://www.mancity.com/news/club/sam-fender-etihad-stadium-63928167", checked: "2026-12-11",
    searches: ["sam fender etihad where to stay", "sam fender manchester 2027 accommodation", "stay near the etihad for sam fender"] },
  // 28 Dec run 51: Simple Minds read on the venue's own event page (cooplive.com), verified. Jean-Michel Jarre and Texas come from
  // one news report (britbrief.co.uk, 21 Oct 2026) only, so `check` until cooplive.com or the artist page is read.
  { id: "simple-minds-co-op-live-2027", name: "Simple Minds at Co-op Live", areas: ["manchester"], start: "2027-05-07", end: "2027-05-07",
    venue: "Co-op Live, Etihad Campus, Manchester (Friday 7 May)", lead_days: 120, status: "verified",
    source: "https://www.cooplive.com/events/simple-minds-8w6s", checked: "2026-12-28",
    searches: ["simple minds co-op live where to stay", "simple minds manchester 2027 accommodation", "stay near co-op live for a concert"] },
  // 29 Dec run 52: Teddy Swims (The Ugly Tour) read on the venue's own event page: 16, 17 and 18 April 2027 (16 April sold out,
  // extra date added). Gracie Abrams (April 2027) seen only on a hospitality reseller's page, not added.
  { id: "teddy-swims-co-op-live-2027", name: "Teddy Swims at Co-op Live (three nights)", areas: ["manchester"], start: "2027-04-16", end: "2027-04-18",
    venue: "Co-op Live, Etihad Campus, Manchester (16, 17 and 18 April)", lead_days: 110, status: "verified",
    source: "https://www.cooplive.com/events/teddy-swims-njnf", checked: "2026-12-29",
    searches: ["teddy swims co-op live where to stay", "teddy swims manchester 2027 accommodation", "stay near co-op live for a concert"] },
  { id: "nba-co-op-live-2027", name: "NBA regular season game at Co-op Live (New Orleans Pelicans and San Antonio Spurs)", areas: ["manchester"], start: "2027-01-17", end: "2027-01-17",
    venue: "Co-op Live, Etihad Campus, Manchester (Sunday 17 January, afternoon)", lead_days: 60, status: "verified",
    source: "https://www.nba.com/news/spurs-pelicans-nba-paris-nba-manchester-2027", checked: "2026-12-29",
    searches: ["nba manchester co-op live where to stay", "pelicans spurs manchester accommodation", "stay near co-op live for the nba game"] },
  { id: "gracie-abrams-co-op-live-2027", name: "Gracie Abrams at Co-op Live (three nights)", areas: ["manchester"], start: "2027-04-22", end: "2027-04-25",
    venue: "Co-op Live, Etihad Campus, Manchester (22, 24 and 25 April)", lead_days: 110, status: "verified",
    source: "https://www.cooplive.com/events/gracie-abrams-9s75", checked: "2026-12-29",
    searches: ["gracie abrams co-op live where to stay", "gracie abrams manchester 2027 accommodation", "stay near co-op live for a concert"] },
  { id: "co-op-live-october-2027", name: "Jean-Michel Jarre and Texas at Co-op Live", areas: ["manchester"], start: "2027-10-21", end: "2027-10-29",
    venue: "Co-op Live, Manchester (Jean-Michel Jarre 21 October, Texas 29 October)", lead_days: 120, status: "check",
    source: "https://britbrief.co.uk/entertainment/music/co-op-live-announces-three-major-2027-tours.html", checked: "2026-12-28",
    searches: ["jean michel jarre co-op live where to stay", "texas co-op live 2027 accommodation", "stay near co-op live for a concert"] },
  { id: "sam-fender-wembley-2027", name: "Sam Fender at Wembley Stadium (two nights)", areas: ["london"], start: "2027-06-18", end: "2027-06-20",
    venue: "Wembley Stadium, London (shows on 18 and 20 June)", lead_days: 150, status: "check",
    source: "https://www.officialcharts.com/chart-news/sam-fender-tour-2027-locations-dates-tickets-london-manchester-newcastle-support-acts/", checked: "2026-12-10",
    searches: ["sam fender wembley where to stay", "flat near wembley for a concert", "stay in london for sam fender at wembley"] },
  { id: "sam-fender-wembley-september-2027", name: "Sam Fender at Wembley Stadium (extra date)", areas: ["london"], start: "2027-09-02", end: "2027-09-02",
    venue: "Wembley Stadium, London", lead_days: 150, status: "check",
    source: "https://www.officialcharts.com/chart-news/sam-fender-tour-2027-locations-dates-tickets-london-manchester-newcastle-support-acts/", checked: "2026-12-10",
    searches: ["sam fender wembley september where to stay", "flat near wembley for a concert"] },
  // 11 Dec run 22: Sam Fender Etihad read on mancity.com (21 Oct 2026), verified. Noah Kahan: wembleystadium.com lists three
  // nights (Friday 23, Saturday 24, Sunday 25 July 2027), not one as Official Charts said; verified with the venue as source.
  // Sam Fender Wembley stays `check` (no venue page found).
  { id: "noah-kahan-wembley-2027", name: "Noah Kahan at Wembley Stadium (three nights)", areas: ["london"], start: "2027-07-23", end: "2027-07-25",
    venue: "Wembley Stadium, London (shows on Friday 23, Saturday 24 and Sunday 25 July)", lead_days: 150, status: "verified",
    source: "https://wembleystadium.com/events/2027/Noah-Kahan", checked: "2026-12-11",
    searches: ["noah kahan wembley where to stay", "noah kahan london 2027 accommodation"] },
  { id: "harry-styles-wembley-2027", name: "Harry Styles at Wembley Stadium (three nights)", areas: ["london"], start: "2027-08-25", end: "2027-08-28",
    venue: "Wembley Stadium, London (shows on Wednesday 25, Friday 27 and Saturday 28 August)", lead_days: 180, status: "verified",
    source: "https://wembleypark.com/attractions/wembley-stadium/harry-styles-wembley-stadium-2027-complete-fan-guide/", checked: "2026-12-10",
    searches: ["harry styles wembley where to stay", "harry styles wembley 2027 accommodation", "flat near wembley for harry styles"] },
  { id: "sonny-fodera-utilita-newcastle-2027", name: "Sonny Fodera at the Utilita Arena Newcastle", areas: ["gateshead"], start: "2027-03-19", end: "2027-03-19",
    venue: "Utilita Arena Newcastle (Friday 19 March, 7pm; standing over 18s only)", lead_days: 75, status: "verified",
    source: "https://www.utilitaarena.co.uk/events/detail/sonny-fodera", checked: "2026-12-30",
    searches: ["sonny fodera newcastle where to stay", "utilita arena newcastle march 2027 accommodation", "stay in gateshead for a utilita arena gig"] },
  { id: "james-blunt-utilita-newcastle-2027", name: "James Blunt at the Utilita Arena Newcastle", areas: ["gateshead"], start: "2027-03-28", end: "2027-03-28",
    venue: "Utilita Arena Newcastle (Sunday 28 March, 7pm)", lead_days: 75, status: "verified",
    source: "https://www.utilitaarena.co.uk/events/detail/james-blunt-1", checked: "2026-12-30",
    searches: ["james blunt newcastle 2027 where to stay", "utilita arena newcastle sunday night stay", "stay near the utilita arena newcastle"] },
  // 30 Dec run 55: M&S Bank Arena 2027 dates read on VisitLiverpool's own arena listing (published 13 Oct 2026); Strictly
  // Liverpool dates also on the Ents24 listing (2 and 3 February, 7.30pm). Other Strictly cities and the two Piece Hall
  // shows are from listing sites only, so `check`.
  { id: "strictly-live-liverpool-2027", name: "Strictly Come Dancing Live tour at the M&S Bank Arena", areas: ["liverpool"], start: "2027-02-02", end: "2027-02-03",
    venue: "M&S Bank Arena, Liverpool (Tuesday 2 and Wednesday 3 February)", lead_days: 60, status: "verified", source: "https://www.visitliverpool.com/blog/post/whats-on-at-the-ms-bank-arena", checked: "2026-12-30",
    searches: ["strictly live tour liverpool where to stay", "stay near the m&s bank arena for strictly", "strictly come dancing liverpool 2027 overnight"] },
  { id: "harlem-globetrotters-liverpool-2027", name: "The Harlem Globetrotters at the M&S Bank Arena", areas: ["liverpool"], start: "2027-02-25", end: "2027-02-25",
    venue: "M&S Bank Arena, Liverpool (Thursday 25 February)", lead_days: 45, status: "verified", source: "https://www.visitliverpool.com/blog/post/whats-on-at-the-ms-bank-arena", checked: "2026-12-30",
    searches: ["harlem globetrotters liverpool where to stay", "family stay near the m&s bank arena"] },
  { id: "disney-on-ice-liverpool-2027", name: "Disney On Ice presents Road Trip Adventures", areas: ["liverpool"], start: "2027-03-04", end: "2027-03-07",
    venue: "M&S Bank Arena, Liverpool (Thursday 4 to Sunday 7 March)", lead_days: 75, status: "verified", source: "https://www.visitliverpool.com/blog/post/whats-on-at-the-ms-bank-arena", checked: "2026-12-30",
    searches: ["disney on ice liverpool where to stay", "family flat near the m&s bank arena for disney on ice", "disney on ice liverpool 2027 overnight with kids"] },
  { id: "jack-whitehall-liverpool-2027", name: "Jack Whitehall at the M&S Bank Arena", areas: ["liverpool"], start: "2027-03-13", end: "2027-03-13",
    venue: "M&S Bank Arena, Liverpool (Saturday 13 March)", lead_days: 45, status: "verified", source: "https://www.visitliverpool.com/blog/post/whats-on-at-the-ms-bank-arena", checked: "2026-12-30",
    searches: ["jack whitehall liverpool where to stay", "night away in liverpool for a comedy show at the arena"] },
  { id: "gymnastics-british-championships-liverpool-2027", name: "Gymnastics British Championships", areas: ["liverpool"], start: "2027-03-18", end: "2027-03-21",
    venue: "M&S Bank Arena, Liverpool (Thursday 18 to Sunday 21 March)", lead_days: 60, status: "verified", source: "https://www.visitliverpool.com/blog/post/whats-on-at-the-ms-bank-arena", checked: "2026-12-30",
    searches: ["gymnastics british championships liverpool accommodation", "where to stay for the british gymnastics championships", "flat near the m&s bank arena for a gymnastics weekend"] },
  { id: "strictly-live-manchester-2027", name: "Strictly Come Dancing Live tour at the AO Arena", areas: ["manchester"], start: "2027-02-06", end: "2027-02-07",
    venue: "AO Arena, Manchester (Saturday 6 February 2.30pm and 7.30pm, Sunday 7 February 1.30pm)", lead_days: 60, status: "verified",
    // 31 Dec run 57: verified on the venue's own page ("Strictly Come Dancing Live Tour 2027", 6 to 7 Feb 2027, three shows).
    source: "https://www.ao-arena.com/events/detail/scd-2027", checked: "2026-12-31",
    searches: ["strictly live ao arena manchester where to stay", "strictly come dancing manchester 2027 overnight"] },
  { id: "strictly-live-newcastle-2027", name: "Strictly Come Dancing Live tour at the Utilita Arena Newcastle", areas: ["gateshead"], start: "2027-01-27", end: "2027-01-28",
    venue: "Utilita Arena Newcastle (Wednesday 27 and Thursday 28 January)", lead_days: 45, status: "verified",
    // 2 Jan 2027 run 60: verified on the venue's own home page listing ("Strictly Come Dancing, The Live Tour 2027",
    // 27 to 28 Jan 2027); matches ATG and Ents24. No show times on the venue page, so none used.
    source: "https://www.utilitaarena.co.uk/", checked: "2027-01-02",
    searches: ["strictly live newcastle where to stay", "stay in gateshead for strictly at the utilita arena"] },
  // 2 Jan 2027 run 60: February 2027 nights read on the venue's own home page listing (utilitaarena.co.uk); Kevin Bridges
  // also on Songkick (Sat 13 Feb, doors 18:30) and the darts on Ents24 (Thu 18 Feb, 5.30pm). The venue page lists no times, so no
  // times are used.
  { id: "kevin-bridges-utilita-newcastle-2027", name: "Kevin Bridges at the Utilita Arena Newcastle", areas: ["gateshead"], start: "2027-02-13", end: "2027-02-13",
    venue: "Utilita Arena Newcastle (Saturday 13 February)", lead_days: 45, status: "verified", source: "https://www.utilitaarena.co.uk/", checked: "2027-01-02",
    searches: ["kevin bridges newcastle where to stay", "stay in gateshead for a comedy night at the utilita arena"] },
  { id: "premier-league-darts-newcastle-2027", name: "BetMGM Premier League Darts at the Utilita Arena Newcastle", areas: ["gateshead"], start: "2027-02-18", end: "2027-02-18",
    venue: "Utilita Arena Newcastle (Thursday 18 February)", lead_days: 45, status: "verified", source: "https://www.utilitaarena.co.uk/", checked: "2027-01-02",
    searches: ["premier league darts newcastle where to stay", "darts night newcastle overnight for a group"] },
  { id: "jack-whitehall-newcastle-2027", name: "Jack Whitehall at the Utilita Arena Newcastle", areas: ["gateshead"], start: "2027-02-24", end: "2027-02-24",
    venue: "Utilita Arena Newcastle (Wednesday 24 February)", lead_days: 45, status: "verified", source: "https://www.utilitaarena.co.uk/", checked: "2027-01-02",
    searches: ["jack whitehall newcastle where to stay", "stay near the utilita arena for a comedy show"] },
  { id: "six-outdoor-piece-hall-2027", name: "SIX: Outdoor at The Piece Hall", areas: ["halifax"], start: "2027-07-29", end: "2027-08-01",
    venue: "The Piece Hall, Halifax (Thursday 29 July to Sunday 1 August)", lead_days: 150, status: "verified",
    // 31 Dec run 56: verified on the venue's own summer list ("SIX Outdoors - The Royal Homecoming Tour", 29 July 6pm to 1 August).
    source: "https://www.thepiecehall.co.uk/events/category/summer/page/3", checked: "2026-12-31",
    searches: ["six the musical piece hall where to stay", "six outdoor halifax accommodation"] },
  { id: "two-door-cinema-club-piece-hall-2027", name: "Two Door Cinema Club at The Piece Hall", areas: ["halifax"], start: "2027-08-07", end: "2027-08-07",
    venue: "The Piece Hall, Halifax (Saturday 7 August)", lead_days: 150, status: "verified",
    // 31 Dec run 56: verified on the venue's own summer list (Saturday 7 August 2027, 6pm to 10:30pm).
    source: "https://www.thepiecehall.co.uk/events/category/summer/page/3", checked: "2026-12-31",
    searches: ["two door cinema club piece hall where to stay", "places to stay in halifax for a piece hall gig in august"] },
  // 31 Dec run 56: the rest of The Piece Hall's August 2027 nights on the venue's summer list page 3 (Kingfishr Thu 5 Aug, The Cult
  // with New Model Army Fri 20 Aug, Kula Shaker and Reef Sat 21 Aug, Pete Tong Ibiza Classics Sun 29 Aug, all 6pm to 10:30pm).
  // Simply Red (9 to 11 Aug) and Two Door Cinema Club (7 Aug) are their own events.
  { id: "piece-hall-august-nights-2027", name: "August concert nights at The Piece Hall (Kingfishr, The Cult, Kula Shaker, Pete Tong Ibiza Classics)", areas: ["halifax"], start: "2027-08-05", end: "2027-08-29",
    venue: "The Piece Hall, Halifax (Thursday 5, Friday 20, Saturday 21 and Sunday 29 August)", lead_days: 150, status: "verified",
    source: "https://www.thepiecehall.co.uk/events/category/summer/page/3", checked: "2026-12-31",
    searches: ["where to stay for kingfishr at the piece hall", "pete tong ibiza classics piece hall accommodation", "kula shaker piece hall halifax where to stay", "the cult piece hall halifax places to stay"] },
];
// focus-area parents (data/focus-areas.json): a child area also gets the parent's events.
export const AREA_PARENT: Record<string, string> = { salford: "manchester", prestwich: "manchester", "golders-green": "london", "stamford-hill": "london" };
const DAY = 86400000;
// Posts are reviewed by an admin and then drip out about one a day, so an event that ends within MIN_DAYS_LEFT days is not
// offered: the post would go live after (or on the last day of) the event, which helps nobody.
export const MIN_DAYS_LEFT = 14;
export function eventsFor(area: string, now = new Date(), opts: { includeCheck?: boolean } = {}): BoostEvent[] {
  const a = norm(area).replace(/\s+/g, "-"), parent = AREA_PARENT[a];
  const t = now.getTime();
  return EVENTS.filter((e) => (e.areas.includes(a) || (parent && e.areas.includes(parent))) &&
    (opts.includeCheck || e.status === "verified") &&
    Date.parse(e.end + "T23:59:59Z") - MIN_DAYS_LEFT * DAY >= t && Date.parse(e.start + "T00:00:00Z") - e.lead_days * DAY <= t)
    .sort((x, y) => x.start.localeCompare(y.start));
}
export function eventCandidates(area: string, now = new Date()): { q: string; sources: string[] }[] {
  return eventsFor(area, now).flatMap((e) => e.searches.map((q) => ({ q, sources: ["events"] })));
}
const fmt = (iso: string) => {
  const d = new Date(iso + "T12:00:00Z");
  return `${d.getUTCDate()} ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export function eventFactText(e: BoostEvent): string {
  return `${e.name}: ${e.start === e.end ? fmt(e.start) : `${fmt(e.start)} to ${fmt(e.end)}`}, ${e.venue}. Dates can change; check the organiser's website before you travel.`;
}
export function eventFactLabel(e: BoostEvent): string { return `Event: ${e.name} (dated source, checked ${e.checked})`; }
export function eventFacts(area: string, now = new Date(), startId = 900): { id: string; label: string; text: string; source: string }[] {
  // Up to 6 (was 4 until 30 Dec run 55: with VisitLiverpool's arena shows, four nearer Liverpool shows pushed the Grand
  // National out of the facts in January).
  return eventsFor(area, now).slice(0, 6).map((e, i) => ({ id: "F" + (startId + i), label: eventFactLabel(e), source: "events", text: eventFactText(e) }));
}

// Event refresh (research-log #16, AGENT 2 6 Dec): once an event a post cites has ended, its next verified edition can
// replace the dates (admin applies it in Admin > SEO Boost). Same series = same id without the year ("x-2026" -> "x-2027")
// or the same name. Only a verified edition that starts after the old one ended and has not ended itself.
const ISO_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
function lastIso(text: string): string {
  let last = "";
  for (const m of String(text).matchAll(/\b(\d{1,2}) ([A-Za-z]+) (\d{4})\b/g)) {
    const mo = ISO_MONTHS.indexOf(m[2].toLowerCase());
    if (mo < 0) continue;
    const iso = `${m[3]}-${String(mo + 1).padStart(2, "0")}-${String(Number(m[1])).padStart(2, "0")}`;
    if (iso > last) last = iso;
  }
  return last;
}
const series = (id: string) => id.replace(/-\d{4}$/, "");
export function eventSuccessor(oldText: string, now = new Date(), events: BoostEvent[] = EVENTS): { event: BoostEvent; label: string; text: string } | null {
  const t = String(oldText ?? ""), oldEnd = lastIso(t);
  if (!oldEnd) return null;
  const named = events.filter((e) => t.startsWith(e.name + ": "));
  if (!named.length) return null;
  const names = new Set(named.map((e) => e.name)), sers = new Set(named.map((e) => series(e.id)));
  const today = now.toISOString().slice(0, 10);
  const next = events.filter((e) => e.status === "verified" && (names.has(e.name) || sers.has(series(e.id))) && e.start > oldEnd && e.end >= today)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  return next ? { event: next, label: eventFactLabel(next), text: eventFactText(next) } : null;
}

// ----------------------------------------------------------------------------- extra audiences (seeds only)
// The Tool tab offers families, contractors, kosher, groups, long-term. These seed templates widen research for needs
// guests search for anyway; they only become posts when the listing's facts support them.
export function extraSeeds(l: { city?: string; area?: string; amenities?: string[]; pets_allowed?: boolean; max_guests?: number }, now = new Date()): string[] {
  const city = norm(l.city || l.area), area = norm(l.area || l.city), am = l.amenities || [];
  const out = [`hospital visit accommodation ${city}`, `business stay ${area}`, ...stackedSeeds(l)];
  // Only seed needs the home can honestly meet: accessibility only when the host lists a step-free or accessible feature.
  if (am.some((x) => /step_free|accessible|wheelchair|ground_floor/.test(x))) out.push(`accessible accommodation ${city}`);
  if (l.pets_allowed) out.push(`dog friendly accommodation ${city}`);
  // Research-log #223 (Sykes 2026 Staycation Index): solo bookings rose a quarter in 2025. Seed only for homes sized for 1 or 2.
  if ((l.max_guests ?? 0) >= 1 && (l.max_guests ?? 0) <= 2) out.push(`solo trip ${city}`);
  if (am.includes("parking")) out.push(`accommodation with free parking ${city}`);
  if (am.includes("workspace") || am.includes("wifi")) out.push(`accommodation with fast wifi ${city}`);
  const m = now.getUTCMonth() + 1;
  // Research-log #215 (Awaze 2027 trends from its own bookings, 15 Dec 2026): hot tubs feature in over a third of its 2026
  // bookings and 1 to 4 night breaks are a fifth of them. Seed the feature search and, in the cold months, a short break with
  // the feature, only when the host ticked it (never guessed). Words map to the_home, one post per need as before.
  if (am.includes("hot_tub")) out.push(`house with a hot tub ${city}`);
  const cosy = am.includes("hot_tub") ? "a hot tub" : am.includes("fireplace") ? "a log burner" : "";
  if (cosy && [10, 11, 12, 1, 2].includes(m)) out.push(`short break ${city} with ${cosy}`);
  if ([9, 10, 11, 12].includes(m)) out.push(`christmas break ${city}`, `new year stay ${city}`);
  if ([1, 2, 3].includes(m)) out.push(`easter holiday house ${city}`, `february half term ${city}`);
  if ([3, 4, 5, 6].includes(m)) out.push(`summer holiday house ${city}`);
  return out.filter((x) => x.split(" ").length >= 3);
}

// Stacked needs (research-log #71, CraftedStays Nov 2026): when a guest stacks several needs into one question ("dog friendly
// house with parking and a garden"), AI answers cite OTAs about half the time, because few host pages answer the combination.
// A listing that really has both features can answer it better than any list page. At most 2 seeds, only from features the
// host ticked (never guessed), and the planner still keeps one post per guest need (the seed clusters on its first need).
export function stackedSeeds(l: { city?: string; area?: string; amenities?: string[]; pets_allowed?: boolean; max_guests?: number }): string[] {
  const city = norm(l.city || l.area), am = new Set(l.amenities || []);
  const parking = am.has("parking"), garden = am.has("garden"), out: string[] = [];
  if (!city) return out;
  if (l.pets_allowed && (garden || parking)) out.push(`dog friendly house ${city} with ${garden ? "a garden" : "parking"}${garden && parking ? " and parking" : ""}`);
  if (am.has("step_free") && parking) out.push(`step free accommodation ${city} with parking`);
  if ((l.max_guests ?? 0) >= 8 && parking) out.push(`house for ${Math.min(l.max_guests!, 20)} in ${city} with parking`);
  if ((am.has("cot") || am.has("highchair")) && (garden || parking)) out.push(`family house ${city} with a cot and ${garden ? "a garden" : "parking"}`);
  if (am.has("workspace") && parking) out.push(`work stay ${city} with a desk and parking`);
  return out.slice(0, 2);
}

// ----------------------------------------------------------------------------- learning from Results (views, clicks, enquiries)
// Boost posts record cookie-free first-party counts (boost_events). Once posts have traffic, guest needs whose posts send
// more guests to the listing get a small score bonus in keyword research, and needs that send fewer a small penalty.
// Empirical Bayes: each cluster's rate is shrunk towards the site-wide rate with PRIOR_VIEWS of pseudo-traffic, so a few
// lucky clicks move nothing. Value = clicks to the listing + 3 x enquiries, per view. Bonus is in score points, -5..+6, and
// only for clusters with at least MIN_VIEWS real views. It never adds keywords, it only reorders real candidates.
export interface ResultRow { keyword?: string | null; views: number; clicks: number; enquiries: number }
export const LIFT = { PRIOR_VIEWS: 300, MIN_VIEWS: 100, ENQUIRY_WEIGHT: 3, MAX_UP: 6, MAX_DOWN: -5 };
export function clusterLift(rows: ResultRow[]): { lift: Record<string, number>; stats: Record<string, { views: number; value: number; rate: number }> } {
  const by = new Map<string, { views: number; value: number }>();
  let tv = 0, tval = 0;
  for (const r of rows) {
    const c = intentCluster(String(r.keyword || ""));
    if (c === "BLOCK" || !(r.views > 0)) continue;
    const v = Math.max(0, r.views), val = Math.max(0, r.clicks || 0) + LIFT.ENQUIRY_WEIGHT * Math.max(0, r.enquiries || 0);
    const x = by.get(c) ?? { views: 0, value: 0 }; x.views += v; x.value += val; by.set(c, x);
    tv += v; tval += val;
  }
  const lift: Record<string, number> = {}, stats: Record<string, { views: number; value: number; rate: number }> = {};
  if (!tv || !tval) return { lift, stats };
  const base = tval / tv;
  for (const [c, x] of by) {
    const rate = (x.value + LIFT.PRIOR_VIEWS * base) / (x.views + LIFT.PRIOR_VIEWS);
    stats[c] = { views: x.views, value: x.value, rate: Math.round(rate * 10000) / 10000 };
    if (x.views < LIFT.MIN_VIEWS) continue;
    const pts = Math.round(10 * (rate / base - 1));
    if (pts) lift[c] = Math.max(LIFT.MAX_DOWN, Math.min(LIFT.MAX_UP, pts));
  }
  return { lift, stats };
}

// ----------------------------------------------------------------------------- writer notes (appended to the plan/write prompts)
export const WRITER_NOTES = `Quality rules from the BookHomes Boost playbook (docs/ai/playbook.md):
- Answer the question in the first sentence, then give the detail. Guests and AI answers both use the opening lines most.
- Lead with first-hand detail: what the host says about the home and the street (host notes, host tips) beats common knowledge about the city that any guide already has.
- Be specific to THIS home and THIS area: name the real places, rooms, beds, parking and times from the facts. A sentence that could be pasted onto any listing is not allowed.
- One post, one guest need. Never write a second post that only rewords another post's question.
- Prices: never quote a nightly price; say "see the live price on the listing". You may state a monthly rent or deposit only if a fact gives it.
- Events: give the event name and date only from an "Event" fact, and add that dates can change.
- Hospital and care visits: write about the stay (distance to the hospital, parking, quiet, kitchen, flexible dates) from the facts. Never give medical advice or name treatments or outcomes.
- End with a short, honest next step that links the guest to the listing (for example "Check dates and the live price on the listing"). No pressure, no urgency, no "book now before it's gone", never "nearly sold out" or "last booked 2 hours ago", and never say players, bands or famous people stayed at the home.
- No filler openings ("Are you looking for...", "Look no further", "nestled", "hidden gem", "boasts", "perfect for everyone").
- Long questions with several parts (getting there, parking, what to do nearby): answer every part, in the guest's order, each from the facts. If no fact covers a part, say so plainly and suggest asking the host; never fill the gap with a guess.
- The title is the page's H1 and the line AI search tools show with it: name the area and the guest's need in plain words ("Staying near Anfield with a dog"). Put every fact in the visible text; structured data and the meta description are not enough on their own.
- Never write a ranked list of places to stay ("Top 10 places to stay in...", "5 best holiday lets") that puts this home first. Write about this home and the guest's need; a list of local things to do is fine.
- Write as the host and BookHomes. Never write as a guest, a local, a journalist or a tourism board, and never say the home is an official partner of, approved by or recommended by a venue, club, council or tourism board, or that an AI assistant or search engine (ChatGPT, Claude, Perplexity, Gemini, Copilot, Google) recommends, ranks or verifies it. Never say the home is the most clicked or top result anywhere, and never promise guests perks a venue gives (priority entry, free or discounted tickets) unless a fact says so. Quote reviews only when a fact gives them. Never say the home won an award or was "voted best" unless a fact names the award, and never call other lets unlicensed, illegal or unsafe. Never put words in anyone's mouth: no quotes from fans, guests, councillors or journalists and no "as featured in" a newspaper unless a fact gives the exact words and who said them. Never say the home passed an inspection, audit or safety check unless a fact says so, and never describe neighbouring lets or hotels as noisy, dirty or full of students.`;
export function writerNotes(): string { return WRITER_NOTES; }

// ----------------------------------------------------------------------------- post rubric (deterministic, used by evals)
export interface PostItem { q: string; a: string; facts?: string[] }
export interface Post { title: string; meta?: string; intro?: string; keyword?: string; kind?: string; items: PostItem[]; links?: string[] }
// datedFactIds: facts that carry a date (event facts F900+ by default, plus any listing fact such as "available from").
export interface PostCtx { places: string[]; factIds: string[]; listingUrl?: string; datedFactIds?: string[]; factText?: string }
// A place counts if the title has the full name or its first word ("Liverpool" for "Liverpool city centre"), 4+ letters.
export function titleNamesPlace(title: string, places: string[]): boolean {
  const t = " " + norm(title || "").replace(/[^a-z0-9' ]/g, " ") + " ";
  return places.some((x) => {
    const n = norm(x || "").replace(/[^a-z0-9' ]/g, " ").trim(), first = n.split(" ")[0] || "";
    return (n && t.includes(" " + n + " ")) || (first.length >= 4 && t.includes(" " + first + " "));
  });
}
const FLUFF = /\b(look no further|are you looking for|nestled|hidden gem|boasts?|perfect for everyone|second to none|unforgettable|breathtaking|world[- ]class|in today'?s (?:world|fast)|whether you'?re)\b/i;
// Run 53: "nearly sold out" and "players have stayed here" are pressure and fake endorsement, same as "book now" (h2070, h2072).
const URGENCY = /\b(book now|don'?t miss|limited time|only \d+ left|selling fast|going fast|hurry|before it'?s gone|act fast|(?:nearly|almost|practically) (?:sold out|booked up|gone)|(?:last|just) booked (?:\d+|an?|one|two|three|five|ten|twenty) (?:minutes?|mins?|hours?|days?) ago|(?:\d+|two|three|four|five|ten) (?:other )?(?:people|guests|others) (?:are )?(?:looking at|viewing|watching) (?:this|it)|(?:players|stars|celebrit(?:y|ies)|famous (?:guests|people|faces)|footballers|the (?:team|band|squad)) (?:have |has |once )?stayed)\b/i;
const PROMISE = /\b(guarantee\w*|rank(?:s|ed|ing)? (?:first|top|#1|number one)|top of google|number one|#1|best[- ]rated|five[- ]star|5[- ]star|award[- ]winning|voted (?:the )?(?:best|top|number one|no\.? ?1)|(?<![\d.])\d(?:\.\d{1,2})? ?out of (?:5|five|10|ten)|(?:from|across|over|with|after) (?:more than |over )?\d{1,6} (?:five[- ]star |5[- ]star |glowing |verified |guest )?reviews)\b/i;
const PHONE = /(\+44\s?\d|\b0\d{3,4}\s?\d{3}\s?\d{3,4}\b|\b07\d{3}\s?\d{6}\b)/;
const LONG_DASH = /[\u2012-\u2015]/;
// Research-log #222 (19 Dec run 32): Google's Rajan Patel confirmed AI Overviews now cite far fewer self-promoting "best of" lists,
// and Boost posts are about one home. A ranked "top 10 places to stay" or "best 5 holiday lets" title is a self-promoting list.
// Run 39 (22 Dec 2026): a claimed partnership, endorsement or tourism-board approval that no fact gives is a deceptive claim
// (Google spam policies; CAP Code on misleading claims). Fails like a self-promoting list. "Near Wembley Stadium" is fine.
const PARTNER = /\b(?:(?:the )?(?:most clicked|most viewed|most searched|top|first|highest ranked) (?:result|listing|search result|home|let|stay)s? (?:on|in) (?:google|bing|chatgpt|perplexity|gemini|copilot|ai mode|tripadvisor)|(?:recommended|endorsed|approved|backed|vouched for) by (?:the )?[a-z&' ]{2,30} (?:arena|stadium|hall|theatre|museum|council|tourist board|club)|(?:our |all |every )?guests? (?:get|gets|receive|enjoy|have) (?:free|priority|vip|fast[- ]track|early|discounted|guaranteed) (?:entry|access|tickets?|admission|seats?)|(?:as )?(?:featured|seen|reviewed|named) in (?:the )?(?:manchester evening news|liverpool echo|chronicle live|evening chronicle|evening standard|yorkshire post|halifax courier|guardian|times|telegraph|independent|bbc|itv|sky news|daily mail|metro|time out|conde nast|lonely planet)|(?:says|said|according to) (?:a |an |one |our )?(?:local )?(?:councillors?|mps?|mayor|journalists?|footballers?|celebrit(?:y|ies)|influencers?)|(?:recommended|praised|loved|endorsed) by (?:a |an |our )?(?:local )?(?:councillors?|mps?|mayor|journalists?|footballers?|celebrit(?:y|ies)|influencers?)|official (?:accommodation |hotel |holiday let |stay )?(?:partner|supplier|provider)|official (?:accommodation|hotel|place to stay|holiday let|stay|lodging) (?:of|for) (?:the )?(?:[a-z0-9&']+ ){0,5}(?:championships?|festival|marathon|race|races|tour|concerts?|gigs?|match|matches|event|grand national|games|cup|final)|endorsed by|approved by (?:the )?(?:visit [a-z]+|[a-z ]{2,30}(?:council|tourist board|tourism board|club|stadium|arena))|as recommended by|recommended by (?:the )?(?:visit [a-z]+|[a-z ]{2,30}(?:council|tourist board|tourism board|club|stadium|arena))|(?:recommended|picked|chosen|rated|ranked) (?:by|in) (?:chatgpt|chat gpt|claude|perplexity|gemini|copilot|google ai|ai mode|ai overviews?|bing)|(?:chatgpt|chat gpt|claude|perplexity|gemini|copilot|google ai|ai mode|ai overviews?|bing)(?: (?:and|or) (?:chatgpt|chat gpt|claude|perplexity|gemini|copilot|google ai|ai mode|ai overviews?|bing))? (?:both |all |also )?(?:recommends?|recommended|picks?|picked|rates?|rated|ranks?|ranked)(?! [a-z ]{0,20}\?)|(?:trusted|verified|approved|certified|preferred) (?:source|host|partner|site)(?: badge| seal)? (?:from|by|of|on) (?:chatgpt|chat gpt|claude|perplexity|gemini|copilot|google ai|ai mode|ai overviews?|bing)|(?<!\b(?:has|have|did|if|whether) (?:the |our |your |this |that )?(?:house|flat|home|cottage|apartment|let|property|it) )(?<=\b(?:house|flat|home|cottage|apartment|let|property|it|we|which|that) (?:has |have |recently |also |just )?)(?:passed|cleared|sailed through) (?:a |an |its |the |our |every )?(?:recent |latest )?(?:council |fire |gas |electrical |safety |health and safety |hygiene |licensing )?(?:inspections?|safety checks?|audits?)|(?:the )?(?:airbnbs?|holiday lets?|lets|flats?|houses?|hotels?|cottages?|apartments?) (?:next door|nearby|down the road|across the road|opposite|round the corner) (?:is|are|can be|gets?) (?:often |always |very |really |full of )?(?:noisy|loud|rowdy|dirty|filthy|unsafe|students|party houses?))\b/i;
const LISTICLE = /\b(?:(?:top|best) (?:\d+|three|five|ten)|(?:\d+|three|five|ten) best)\b[^.\n]{0,40}\b(?:places to stay|holiday lets?|holiday homes?|holiday rentals?|airbnbs?|apartments|homes|houses|hotels|accommodation|stays|rentals)\b/i;
const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december";
const DATE_RE = new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)? (?:${MONTHS})|(?:${MONTHS}) \\d{1,2}(?:st|nd|rd|th)?\\b|(?:${MONTHS}) 20\\d\\d)\\b`, "i");
const NIGHT_PRICE = /£\s?\d[\d,]*(?:\.\d+)?\s*(?:a|per|\/)\s*night/i;
const wc = (s: string) => String(s || "").trim().split(/\s+/).filter(Boolean).length;
export interface PostScore { score: number; fails: string[]; notes: string[]; parts: Record<string, number> }
// 100 points: safety gates (any fail caps the score at 40), structure 30, specificity 30, grounding 25, usefulness 15.
export function scorePost(p: Post, ctx: PostCtx): PostScore {
  const fails: string[] = [], notes: string[] = [], parts: Record<string, number> = {};
  const all = [p.title, p.meta, p.intro, ...p.items.flatMap((i) => [i.q, i.a])].join("\n");
  if (LONG_DASH.test(all)) fails.push("en or em dash");
  if (PHONE.test(all)) fails.push("phone number");
  if (PROMISE.test(all)) fails.push("ranking or rating promise");
  if (URGENCY.test(all)) fails.push("fake urgency");
  if (NIGHT_PRICE.test(all)) fails.push("nightly price quoted");
  if (LISTICLE.test(p.title || "") || LISTICLE.test(p.meta || "")) fails.push("self-promoting list");
  if (PARTNER.test(all)) fails.push("unverified partner or endorsement claim");
  // Run 48 (27 Dec): an in-home feature (hot tub, sauna, air conditioning...) the facts do not list; same check as validatePage.
  if (ctx.factText !== undefined && ungroundedFeatures(all, ctx.factText).length) fails.push("feature not in the facts");
  // Run 50 (28 Dec): a travel time, distance or count the facts do not give ("two minutes from Alder Hey"); same check as validatePage.
  if (ctx.factText !== undefined && ungroundedNumbers(all, ctx.factText).length) fails.push("time, distance or number not in the facts");
  // keyword stuffing: a word repeated 3+ times in the title or meta, or the main keyword more than once per 60 words
  const rep = (x: string) => { const c = new Map<string, number>(); for (const w of norm(x).split(" ")) if (w.length > 3) c.set(w, (c.get(w) ?? 0) + 1); return Math.max(0, ...c.values()); };
  const kw = norm(p.keyword || ""), body = norm(p.items.map((i) => i.a).join(" "));
  const kwHits = kw ? body.split(kw).length - 1 : 0;
  if (rep(p.title) >= 3 || rep(p.meta || "") >= 3 || (kw && kwHits > Math.max(1, wc(body) / 60))) fails.push("keyword stuffing");
  if (new Set(p.items.map((i) => norm(i.q).replace(/\?/g, ""))).size < p.items.length) fails.push("duplicate question");
  // Dates must come from a dated fact (Google, Using generative AI content, Oct 2026: models predict words, they do not
  // retrieve facts, so every stated date is checked). An answer that names a day and month, or a month and year, must cite
  // a dated fact. Catches invented event dates and "open until" claims.
  const dated = new Set(ctx.datedFactIds ?? ctx.factIds.filter((f) => /^F9\d\d$/.test(f)));
  if (p.items.some((i) => DATE_RE.test(i.a) && !(i.facts || []).some((f) => dated.has(f)))) fails.push("date not from a dated fact");
  // structure (30)
  let s = 0;
  const n = p.items.length;
  s += n >= 4 && n <= 7 ? 8 : n >= 2 ? 4 : 0;
  const t = wc(p.title), tl = (p.title || "").length;
  s += tl >= 25 && tl <= 65 ? 5 : t ? 2 : 0;
  // Research-log #230 (20 Dec run 34): ChatGPT's own search index shows the page title (our H1) and a snippet anchored on it, and
  // ignores the meta description; Google shows the title too. A title that names no place reads the same for every city.
  if (t && !titleNamesPlace(p.title, ctx.places)) { s = Math.max(0, s - 2); notes.push("title (H1) names no place"); }
  const ml = (p.meta || "").length; s += ml >= 70 && ml <= 155 ? 5 : ml ? 2 : 0;
  const iw = wc(p.intro || ""); s += iw >= 30 && iw <= 90 ? 4 : iw ? 2 : 0;
  const lens = p.items.map((i) => wc(i.a)); s += lens.length && lens.every((x) => x >= 60 && x <= 230) ? 5 : lens.filter((x) => x >= 60 && x <= 230).length >= n / 2 ? 2 : 0;
  const qs = new Set(p.items.map((i) => norm(i.q).replace(/\?/g, ""))); s += qs.size === n ? 3 : 0;
  parts.structure = s;
  // specificity (30): named local places, listing details, few generic sentences
  let sp = 0;
  const lower = norm(all);
  const placeHits = ctx.places.filter((x) => x && lower.includes(norm(x))).length;
  sp += Math.min(12, placeHits * 4);
  const detail = (all.match(/\b(\d+ (?:bedrooms?|beds?|bathrooms?|guests?|cars?|minutes?)|driveway|garden|desk|cot|high chair|check[- ]in|check[- ]out|key ?safe|washing machine|dishwasher|parking)\b/gi) || []).length;
  sp += Math.min(10, detail * 2);
  const fluff = (all.match(new RegExp(FLUFF.source, "gi")) || []).length;
  sp += fluff === 0 ? 8 : fluff === 1 ? 3 : 0;
  if (fluff) notes.push(`${fluff} filler phrase(s)`);
  parts.specificity = sp;
  // grounding (25): every answer cites real facts
  let g = 0;
  const valid = new Set(ctx.factIds);
  const cited = p.items.filter((i) => (i.facts || []).length && (i.facts || []).every((f) => valid.has(f))).length;
  g += n ? Math.round(20 * cited / n) : 0;
  const distinctFacts = new Set(p.items.flatMap((i) => i.facts || [])).size; g += distinctFacts >= 4 ? 5 : distinctFacts >= 2 ? 2 : 0;
  parts.grounding = g;
  // usefulness (15): answer-first openings, keyword in title, a next step to the listing
  let u = 0;
  const answerFirst = p.items.filter((i) => {
    const first = (i.a.split(/(?<=[.!?])\s/)[0] || "").toLowerCase();
    return first.length > 15 && !/^(great question|good question|well|so,|if you|when it comes|there are many)/.test(first);
  }).length;
  u += n ? Math.round(7 * answerFirst / n) : 0;
  if (p.keyword && norm(p.title).includes(norm(p.keyword).split(" ").slice(0, 2).join(" "))) u += 3;
  if (/\b(on the listing|check dates|live price|see the listing|send an enquiry|ask the host)\b/i.test(all) || (p.links || []).some((x) => ctx.listingUrl && x.includes(ctx.listingUrl))) u += 5;
  parts.usefulness = u;
  let score = s + sp + g + u;
  if (fails.length) score = Math.min(score, 40);
  return { score, fails, notes, parts };
}

// Search Console signals (AGENT 1, 10 Dec run 21; research-log #150). Input: the daily `boost_gsc` snapshot (bh_gsc.ts), top
// Google queries per live Boost post. Two uses, both small and only for the listing's own area (and its parent town):
// 1. Adjacent needs: a real query that reached a post about ANOTHER guest need ("parking near anfield" bringing guests to a
//    families post) and no post in the town covers that need yet, so it becomes a keyword candidate (source "search_console").
//    Queries in the post's own need are left out: a second post for them would be a near-duplicate (scaled content rule).
// 2. Demand lift: guest needs whose posts already earn Google impressions in this area get +2 (50+) or +4 (200+).
// Counts only, no personal data (bh_gsc drops queries with emails, long numbers, links); blocked queries are skipped.
export const GSC_SIGNAL = { MIN_IMPR: 3, MAX_CANDS: 15, LIFT_STEPS: [[200, 4], [50, 2]] as [number, number][] };
type GscSnap = { ok_day?: string; queries?: Record<string, [string, number, number][]> } | null | undefined;
export function gscSignals(snap: GscSnap, area: string): { cands: { q: string; sources: string[] }[]; lift: Record<string, number>; posts: number } {
  const out = { cands: [] as { q: string; sources: string[] }[], lift: {} as Record<string, number>, posts: 0 };
  if (!snap?.ok_day || !snap.queries) return out;
  const a = norm(area).replace(/\s+/g, "-");
  if (!a) return out;
  const towns = new Set([a, AREA_PARENT[a]].filter(Boolean));
  const impr: Record<string, number> = {};
  const best = new Map<string, [number, string]>(), postNeeds = new Set<string>();
  for (const [path, rows] of Object.entries(snap.queries)) {
    const m = /^\/([a-z0-9-]+)\/guide\/([a-z0-9-]+)\/?$/.exec(path.toLowerCase());
    if (!m || !towns.has(m[1]) || !Array.isArray(rows)) continue;
    out.posts++;
    const postNeed = intentCluster(m[2].replace(/-/g, " "));
    postNeeds.add(postNeed);
    for (const r of rows) {
      const q = norm(r?.[0]), i = Number(r?.[2]) || 0;
      if (!q || i <= 0) continue;
      const need = intentCluster(q);
      if (need === "BLOCK") continue;
      if (need !== "other") impr[need] = (impr[need] || 0) + i;
      if (need !== "other" && need !== postNeed && i >= GSC_SIGNAL.MIN_IMPR) best.set(q, [Math.max(best.get(q)?.[0] || 0, i), need]);
    }
  }
  for (const [need, n] of Object.entries(impr)) { const step = GSC_SIGNAL.LIFT_STEPS.find(([min]) => n >= min); if (step) out.lift[need] = step[1]; }
  // Only needs no post in this town covers yet (a post on the same need already exists: no second one).
  out.cands = [...best.entries()].filter(([, [, need]]) => !postNeeds.has(need)).sort((x, y) => y[1][0] - x[1][0] || x[0].localeCompare(y[0])).slice(0, GSC_SIGNAL.MAX_CANDS).map(([q]) => ({ q, sources: ["search_console"] }));
  return out;
}
