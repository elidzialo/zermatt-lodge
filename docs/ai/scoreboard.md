# Boost scoreboard (AGENT 1)

One row per run. `scripts/eval_boost.mjs`. Results data (views, clicks, enquiries per post) is added once Boost is live.

| Date | Queries | Cluster accuracy | Safety blocks | Good posts avg | Bad posts avg | Good minus bad (min) | Events | Prompt change shipped | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 2026-11-29 | 119 | 95.0% before tuning, 100% after | 4 of 4, 0 false | 95 | 37 before, 31 after stuffing gate | 31, then 49 | 7 (6 verified, 1 check) | No | Baseline. Clusters tuned on this set, so 100% is optimistic; held-out queries from next run. No real Boost posts yet (migration pending), samples are our calibration examples. |

## Results by cluster (last 30 days)

No data yet: `bookhomes.boost_events` does not exist until the Boost migration is applied.
