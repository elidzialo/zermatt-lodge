# Boost scoreboard (AGENT 1)

One row per run. `scripts/eval_boost.mjs`. Results data (views, clicks, enquiries per post) is added once Boost is live.

| Date | Queries | Cluster accuracy (tuning set) | Safety blocks | Good posts avg | Bad posts avg | Good minus bad (min) | Events | Prompt change shipped | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 2026-11-29 | 119 | 95.0% before tuning, 100% after | 4 of 4, 0 false | 95 | 37 before, 31 after stuffing gate | 31, then 49 | 7 (6 verified, 1 check) | No | Baseline. Clusters tuned on this set, so 100% is optimistic; held-out queries from next run. No real Boost posts yet (migration pending), samples are our calibration examples. |
| 2026-11-30 | 157 (119 tuning + 38 held-out) | 100% tuning; held-out 92.1% before tuning (3 misses: engineers at a site, "3 month furnished rental", "8 adults"), 100% after | 6 of 6, 0 false | 95 | 31 | 49 | 8 (8 verified) | No | First honest held-out number is 92.1%. The h001 to h038 set is now tuned too, so next run adds a fresh held-out set. Manchester Marathon verified on the official site, Manchester Christmas Markets added, events stop 14 days before they end. Still no Boost orders and 0 tracked events, so no Results learning yet. |

## Results by cluster (last 30 days)

30 Nov 2026: the table exists (migration applied 29 Nov) but has 0 events and there are no Boost orders yet, so nothing to learn from.
