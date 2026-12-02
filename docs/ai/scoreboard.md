# Boost scoreboard (AGENT 1)

One row per run. `scripts/eval_boost.mjs`. Results data (views, clicks, enquiries per post) is added once Boost is live.

| Date | Queries | Cluster accuracy (tuning set) | Safety blocks | Good posts avg | Bad posts avg | Good minus bad (min) | Events | Prompt change shipped | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 2026-11-29 | 119 | 95.0% before tuning, 100% after | 4 of 4, 0 false | 95 | 37 before, 31 after stuffing gate | 31, then 49 | 7 (6 verified, 1 check) | No | Baseline. Clusters tuned on this set, so 100% is optimistic; held-out queries from next run. No real Boost posts yet (migration pending), samples are our calibration examples. |
| 2026-11-30 | 157 (119 tuning + 38 held-out) | 100% tuning; held-out 92.1% before tuning (3 misses: engineers at a site, "3 month furnished rental", "8 adults"), 100% after | 6 of 6, 0 false | 95 | 31 | 49 | 8 (8 verified) | No | First honest held-out number is 92.1%. The h001 to h038 set is now tuned too, so next run adds a fresh held-out set. Manchester Marathon verified on the official site, Manchester Christmas Markets added, events stop 14 days before they end. Still no Boost orders and 0 tracked events, so no Results learning yet. |
| 2026-11-30 (run 3) | 197 (119 tuning + 78 held-out) | 100% tuning; fresh held-out set h039 to h078: 82.5% before tuning (7 misses: "what's on", brunch, "things to see", "corporate let", "booking fees", "which part of", "cheapest area"), all held-out 100% after | 7 of 7, 0 false | 96 | 33 | 49 | 10 (9 verified, 1 check) | Yes (validation, not prompt): dates, title and meta checked against facts | New gate found a production gap: invented dates passed `validatePage`. Rubric now fails ungrounded dates; 2 new samples. Nov 2026 core update ran 10 to ~24 Nov: ignore traffic moves in that window. Still 0 Boost orders and 0 tracked events. |
| 2026-12-01 | 237 (119 tuning + 118 held-out) | 100% tuning; fresh held-out set h079 to h118: 70.0% before tuning (12 misses: wheelchair basketball euros, boxing day, pram, grandparents, digs for a site manager, home after a flood, cancer centre, 60th birthday for 12, "cheaper than hotels", park overnight, "which side", sunday roast), all held-out 100% after | 8 of 8, 0 false | 96 | 33 | 49 | 13 (10 verified, 3 check) | No prompt change; keyword scoring now learns from Results (`clusterLift`) | Held-out accuracy fell from 82.5% to 70% on a harder, more natural set: real guests phrase needs in ways our regexes miss, so the AI keyword sources matter. Results feedback wired end to end but idle: still 0 Boost orders and 0 tracked events. |
| 2026-12-01 (run 5) | 277 (119 tuning + 158 held-out) | 100% tuning; fresh held-out set h119 to h158: 77.5% before tuning (9 misses: Wimbledon, Chelsea and Tatton flower shows, walkable, "X or Y which is better", 6 weeks, Beatles places, welders, "quiet part of"), all held-out 100% after | 13 of 13, 0 false | 96 | 33 | 49 | 17 (13 verified, 4 check) | No (model-run A/B blocked: AI Gateway 401, no key) | December 2026 core update started 24 Nov (Search Status Dashboard): ignore traffic moves until it finishes. Still 0 Boost orders and 0 tracked events. |
| 2026-12-02 | 317 (119 tuning + 198 held-out) | 100% tuning; fresh held-out set h159 to h198: 77.5% before tuning (9 misses: boat race, cockapoo, "son is treated", "working at mediacity monday to thursday", street parking near Anfield on matchday, "good base", "X vs Y", Christmas lights and markets (label error, relabelled), "in one day"), all held-out 100% after | 16 of 16, 0 false | 96 | 33 | 49 | 18 (14 verified, 4 check) | No (writer A/B still blocked, no key) | Third fresh set in a row at 70 to 78% before tuning: our regexes keep missing natural phrasing, so AI keyword sources and Results learning matter more than more regex. Boat Race 2027 verified. December core update still rolling out. 0 orders, 0 events. |
| 2026-12-02 (run 7) | 357 (119 tuning + 238 held-out) | 100% tuning; fresh held-out set h199 to h238 in casual wording: **42.5% before tuning** (23 misses incl. 2 safety errors: a "how many jewish families live in" question not blocked, a contractor "on the X job" query blocked), all held-out 100% after; q084 relabelled | 18 of 18, 0 false | 96 | 33 | 49 | 18 (15 verified, 3 check) | No (writer A/B blocked, no key); keyword engine now applies the playbook block list to all keywords incl. host targets | Lowest fresh score yet: casual guest wording beats our regexes. Fixes widened clusters by wording type, with guard tests. MIF27 verified. December core update still rolling out. 0 orders, 0 events. |

## Results by cluster (last 30 days)

2 Dec 2026 (run 7): 0 orders, 0 events, 0 boost_settings rows.

2 Dec 2026 (run 6): 0 orders, 0 events, 0 boost_settings rows.

1 Dec 2026 (run 5): 0 orders, 0 events, 0 boost_settings rows.

1 Dec 2026 (run 4): 0 orders, 0 events. `clusterLift` will start moving scores once a guest need has 100+ views.

30 Nov 2026 (run 3): still 0 orders, 0 events.
30 Nov 2026: the table exists (migration applied 29 Nov) but has 0 events and there are no Boost orders yet, so nothing to learn from.
