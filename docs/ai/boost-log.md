# Boost AGENT 2 (engineering) run log

## 2026-11-29 17:20 UTC (first run)

Health: all pg_cron jobs succeeded in the last 24 h (seo-work every 2 min, seo-publish 05:40, ai-cron hourly); net responses
only 200 plus expected 4xx (sign in, retired, form validation); no 5xx in edge function logs; Vercel production READY at
8e1969c, no runtime errors in 24 h; "SEO Boost publish" GitHub Action last 3 runs succeeded. No Boost orders yet (only the
old cancelled test order), so the paid flow could not be followed end to end with real data. The agent shell cannot reach
bookhomes.co.uk or supabase.co directly (egress proxy), so live checks go through the Vercel and Supabase tools.

Shipped:
- Worker facts now include verified, dated events for the area (`eventFacts`, ids F900+), so event posts can cite dates.
- Cross-listing dedupe before planning (`crossListingFilter`, tested in scripts/test_boost_core.mjs).
- Results: per-day enquiries and bookings, one grouped query instead of 60 subqueries; CSV download (formula-safe cells).
- Tracking: one view per post per tab; `utm_source` (chatgpt.com, perplexity, copilot) used when there is no referrer.

Deployed: commit aae0c5e (Vercel production READY); `bookhomes-seo` v4 pinned to aae0c5e (verify_jwt off as before),
`boost_packages` returns 200 and the 2-minute worker returns ok. No migrations. Next: monthly host email summary, admin
Boost orders and revenue view, `track` abuse guard.
