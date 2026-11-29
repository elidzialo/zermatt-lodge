# BookHomes AI: app, backend and billing (MVP, 29 Nov 2026)

> 29 Nov 2026: BookHomes AI is now **Boost for BookHomes listings**. See `docs/ai/BOOST.md` (current). Pro, Autopilot and credit packs are retired from sale; the parts below describe the older app and backend that remain for existing accounts (data notice, opt-out, sign-in).

BookHomes AI helps ANY short-let host (Airbnb, Booking.com, Vrbo, own website) help their listing get found on Google
and AI assistants (ChatGPT, Gemini, Perplexity, Claude, Meta AI, Copilot). We never promise or guarantee rankings.
Marketing pages (/ai, /ai/pricing, guides) are built by `bh_ai.py`; this document covers the app, backend and billing.

## Pieces

| Piece | Where | What it does |
| --- | --- | --- |
| App | `ai/app/index.html`, `assets/ai-app.js`, `assets/ai-app.css` -> `/ai/app` | Sign up / log in (same Supabase Auth accounts as /host), add listing, score ring + top 5 fixes, AI check table and trend, Generate buttons (credit cost shown), drafts (Approve / Copy / Delete), AI profile publish, "Ask BookHomes AI" chat, Billing. Mobile first, no sideways scroll at 390px. |
| Profile pages | `api/ai-profile.js` (Vercel function), rewrite `/ai/p/:slug` | Server-rendered public profile with JSON-LD (VacationRental + LodgingBusiness, FAQPage, BreadcrumbList), sameAs links to Airbnb / Booking.com / Vrbo / own site. Only served after the host confirms the details are accurate and publishes (Pro). No reviews or ratings. 404 otherwise. |
| Sitemap + llms.txt | `bh_ai_site.py` (called by `build.py`) | Adds published profiles to `sitemap.xml` and a marked section in `llms.txt` / `llms-full.txt` (only when there is at least one). The daily "SEO Boost publish" GitHub Action rebuild picks up new ones. |
| API | `supabase/functions/bookhomes-ai` | `config`, `me`, `import_link`, `add_listing`, `update_listing`, `archive_listing`, `listing`, `score`, `run_check`, `generate`, `approve`, `chat`, `profile`, public `public_profile` / `public_profiles`, admin `admin_list` (admin email + 2-step). |
| Billing | `supabase/functions/bookhomes-ai-billing` | `{plan}` / `{pack}` -> `{url}` (Stripe Checkout when signed in; `/ai/app?next=...#signup` when not), `verify` (retrieves the Checkout Session server-side and applies it), `portal`, `set_quantity`, Stripe webhook. |
| Worker | `supabase/functions/bookhomes-ai-cron`, pg_cron `bookhomes-ai-cron` hourly at :23 | Daily subscription re-sync from Stripe (gives monthly Pro credits), weekly AI checks for Pro listings, weekly Agent Autopilot drafts + visibility report. Auth: `x-cron-secret` (same as SEO Boost). |
| Shared | `_shared/bh_ai_core.ts` (pure, tested by `scripts/test_ai_core.mjs`), `_shared/bh_ai.ts` (Deno, DB + Stripe) | Prices, costs, score, guest questions, mention detection, facts, prompts, output checks (grounded answers via SEO Boost `checkItem` / `validatePage`, no rank promises, no long dashes, no phone numbers, no addresses), engine callers, JSON-LD. |
| Admin | `assets/admin-ai.js`, tab "AI customers" in `/admin` | Accounts, plan, listings, MRR (list price), credits balance and used, last check, which AI keys are on. |
| Training data | `_shared/bh_ai_data.ts` (pure scrubber, features, export; tested by `scripts/test_ai_scrub.mjs`), `_shared/bh_ai_collect.ts` | Notice + opt-out, collection hooks, learned few-shot examples, admin export, fine-tune scaffold. See `docs/ai/DATA.md`. |
| Host portal | `host/index.html` | "BookHomes AI" tab (desktop), Menu row and Today card -> `/ai/app?from=host`. The app lists the host's Book Homes listings to add in one tap (Zermatt Lodge is only ever "a 4-bedroom house in Liverpool"). |

Edge functions are deployed as one-line stubs that import `index.ts` from raw.githubusercontent.com at a pinned commit
(same as every bookhomes-* function). Redeploy: start from `get_edge_function`, change only the commit hash.

## Database (schema `bookhomes`, migration `20261129100000_bookhomes_ai.sql`, additive)

`ai_accounts` (plan, pro_quantity, autopilot, credits balance, stripe_customer_id), `ai_listings` (platform, url, name,
area, type, bedrooms, details json, profile_slug, profile_status, profile_confirmed_at, score + detail), `ai_subscriptions`,
`ai_credits_ledger` (every change, unique (user, reason, ref) for idempotency), `ai_checks` (engine, question, mentioned,
excerpt, run_id, run_at), `ai_outputs` (type, content, status draft/approved/archived, source user/autopilot, tokens),
`ai_chat_messages`. RLS: select own rows or `bookhomes.is_admin()`; no browser writes (functions use the service
connection). `bookhomes.ai_credit(user, delta, reason, ref)` changes credits atomically and never below zero.
Settings row `bookhomes.settings.ai_app`: models per job and questions per check (change without a deploy).

## Plans and Stripe (live, account acct_1TOiZcCx01zZQBn5, metadata app=bookhomes_ai)

| Item | Product | Price |
| --- | --- | --- |
| Pro £29/month per listing (quantity = listings, adjustable in Checkout) | prod_ViVXd6JdeGhJxX | price_1Uh4WRCx01zZQBn5zV9a8Ufw |
| Agent Autopilot £99/month add-on (needs Pro) | prod_ViVXXjJxloQ0aL | price_1Uh4WbCx01zZQBn5Zee2oint |
| 200 credits £19 | prod_ViVXnAzMou8VdR | price_1Uh4WcCx01zZQBn5ALnWhAOZ |
| 600 credits £49 | prod_ViVXDMQKZlEkPC | price_1Uh4WdCx01zZQBn54S6Wd0qk |
| 1500 credits £99 | prod_ViVXA0pt56iFIl | price_1Uh4WdCx01zZQBn5H6E6t5jF |

Price IDs live in `STRIPE_PRICES` in `_shared/bh_ai_core.ts`. Free: score for 1 listing, 5 chat questions a day.
Pro: weekly checks (plus 2 manual a day), copy and Q&A pack included, profile page, 100 credits a month per listing
(granted once per billing period, ref `<sub id>:<period start>`), chat. Credit costs: social post 1, Google Business
post 1, Meta ad set 3, guide page 5. Credits are taken before the AI call and given back if it fails.

Activation without a webhook: the success URL carries `session_id`; the app calls `verify`, which retrieves the session
from Stripe and applies it (packs once per session id; subscriptions upserted). The cron re-syncs subscriptions daily.
Webhook (optional, recommended): add a Stripe endpoint `https://kddhkuwnkkjcnbjegsmc.supabase.co/functions/v1/bookhomes-ai-billing`
for `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.paid`, and set its signing
secret as `BOOKHOMES_AI_STRIPE_WEBHOOK_SECRET` (falls back to `BOOKHOMES_STRIPE_WEBHOOK_SECRET`).

## AI keys (function secrets) and graceful fallback

- `ANTHROPIC_API_KEY`: AI writer (`claude-sonnet-5-5`), chat (`claude-haiku-5-5`), and Claude as a check engine.
  Missing: Generate and chat answer "switches on soon" and no credits are used. Score, listings, billing work.
- `OPENAI_API_KEY` (Responses API + web search, `gpt-5-mini`), `GEMINI_API_KEY` (`gemini-2.5-flash` + Google Search
  grounding), `PERPLEXITY_API_KEY` (`sonar`): each engine runs only if its key exists. No keys: "AI checks switch on soon".
- Meta AI and Copilot have no public answer API, so they are not checked; the profile page and llms.txt still help them.

## Honesty and safety rules in code

No ranking guarantees (output filter drops such sentences), no fake reviews or ratings (never in JSON-LD), facts only
from the host (answers must cite fact ids), no street addresses or postcodes, plain hyphens, no phone numbers, contact
cs@zugati.co.uk. Airbnb import reads only the host's own listing link, exactly like the host portal import (no photos,
prices or reviews). Autopilot never posts to third parties: drafts wait for approval.

## Known gaps (MVP)

- Guide pages for non-Book-Homes listings show on the AI profile page, not at `/<listing>/guide/<topic>`.
- MRR in admin uses list prices (no discounts / coupons).
- Supabase Auth redirect URLs must include `https://bookhomes.co.uk/ai/app` for email confirm and reset links to land in the app.
- No per-image generation (an image prompt is written instead).
