# Boost evals and rubric

Run: `node --experimental-strip-types scripts/eval_boost.mjs` (no network). Record each run in `docs/ai/scoreboard.md`.

## Files

- `queries.jsonl`: realistic guest searches across our areas (Liverpool, Manchester, Salford, Prestwich, London, Golders Green,
  Stamford Hill, Gateshead) and stay types, each with the guest need it should map to, or `BLOCK` for searches Boost must never
  target (community safety, junk). Add new queries as you find real ones; keep the old ones so scores stay comparable.
  The first 119 (q*) were used to tune the clusters on 29 Nov 2026. Held-out queries (h*, `heldout: true`) are written before
  scoring and reported separately (`heldout_accuracy`, gate 80%); once tuned on, add a fresh held-out set next run.
- `samples/*.json`: posts with `expect` good or bad and their context (places, fact ids). Real writer output goes here once
  Boost runs (scrubbed, no host names), so the rubric is checked against real posts, not only our examples.

## Post rubric (`scorePost`, 0 to 100)

Gates: an en or em dash, a phone number, a ranking or rating promise (incl. "award winning" and "voted best", run 47), fake urgency (incl. "nearly sold out" and "players have stayed here", run 53; "last booked 2 hours ago" and "5 people are looking at this", run 54), a nightly price, keyword stuffing or a
duplicate question caps the score at 40.

| Part | Points | What |
|---|---|---|
| Structure | 30 | 4 to 7 questions, title 25 to 65 characters, meta 70 to 155, intro 30 to 90 words, answers 60 to 230 words, no repeated questions |
| Specificity | 30 | named local places from the context, concrete home details (beds, parking, check-in, desk, cot), no filler phrases |
| Grounding | 25 | every answer cites real fact ids, at least 4 distinct facts across the post |
| Usefulness | 15 | answers start with the answer, the keyword is in the title, a next step to the listing |

Hard fail (run 39): a claimed official partnership, endorsement or tourism-board recommendation that no fact gives (score capped at 40).
Hard fail (run 55): "the most clicked (or top) result on Google", "recommended by" a venue, council or club, or guest perks such as "our guests get priority entry" or "free tickets" (score capped at 40; sample `2026-12-30-venue-perk.json`).

Hard fail (run 48): an in-home feature (hot tub, sauna, air conditioning, EV charger, fireplace, games room, cinema room,
dishwasher, tumble dryer, private pool) the facts do not list, when the sample gives `ctx.factText` (same check as the live
validator, `ungroundedFeatures`). Negated sentences and features placed elsewhere (spa, hotel, leisure centre) are fine.

Hard fail (run 50): a travel time, distance or count the facts do not give, in digits or words ("two minutes from Alder
Hey" when the host says about 20 minutes by car). Same check as the live validator (`ungroundedNumbers`). Sample:
`2026-12-28-travel-times.json`.

## Gates for shipping a change

Cluster accuracy at least 90%, every BLOCK query blocked and nothing else blocked, bad posts average under 50, the lowest good
post at least 25 points above the highest bad post, every event dated and sourced. A prompt change also needs a model-run
comparison: same listings, old and new prompt, the new average must be at least the old one, with no new gate failures.
