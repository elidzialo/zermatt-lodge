# BookHomes AI - product plan

Owner: Eli. Written 29 November 2026. Marketing site: /ai (bh_ai.py, content/pages AI guides). App: /ai/app (built separately).

## Summary (5 lines)

1. BookHomes AI helps any short-let host, on any platform, get their listing understood and recommended by Google and AI assistants (ChatGPT, Gemini, Perplexity, Claude, Copilot, Meta AI).
2. Free AI Visibility Score to get hosts in; Pro £29 per listing per month (100 credits); Agent Autopilot £99 per month add-on; credit packs £19 / £49 / £99.
3. Go to market through UK host Facebook groups, property manager outreach, partnerships with cleaners and channel managers, and honest, sourced content.
4. 90 days: ship score + Pro, then weekly AI checks and profile pages, then Autopilot; measure activation, conversion and churn, not vanity numbers.
5. "Our own AI model" means a branded agent on the Claude API first, then a proprietary outcome dataset and evals, then a fine-tuned open-weight model for cheap high-volume tasks. Not training from scratch.

## 1. Product

**Promise (honest version):** we improve the signals AI engines and search use (clear facts, answers to guest questions, a crawlable page with structured data, consistency across the web). We never promise rankings, citations or bookings.

**Who:** Airbnb, Booking.com and Vrbo hosts; property managers; serviced accommodation operators; contractor-stay hosts. They do NOT need to list on the Book Homes marketplace.

**Core loop:**
1. Paste a public listing link (no platform logins, ever).
2. AI Visibility Score out of 100 with reasons and top fixes.
3. Drafts: listing copy, AI answer pack, public AI profile page (schema.org), posts and Meta ad copy (credits).
4. Host approves. Nothing is posted without approval.
5. Weekly AI check: guest-style questions across engines, record what we saw (mentioned / linked / not seen). Shown as observations, not rankings.
6. Agent Autopilot: plans and drafts the weekly tasks, queues them for approval.

**Guardrails:**
- No access to Airbnb or other platform accounts, no messaging guests through any platform.
- Every generated fact must come from the host's listing or the host's answers. The agent flags anything it cannot verify.
- Google Business Profile posts only for hosts with an eligible profile (Google lists vacation homes as ineligible; sales or leasing offices are eligible).
- VacationRental rich results are limited by Google to partner sites (Technical Account Manager / Hotel Center). Our profile pages use accurate structured data but we do not claim rich results.
- No fake testimonials, customer counts, stats or urgency on the site.

## 2. Pricing and rationale

| Plan | Price (GBP) | What |
|---|---|---|
| Free | £0 | AI score, 1 listing |
| Pro | £29 per listing per month | Weekly check, copy, answer pack, profile page, chat, 100 credits/month |
| Agent Autopilot | £99 per month add-on to Pro | Agent drafts and queues weekly work |
| Credit packs | 200 £19, 600 £49, 1500 £99 | One-off |

Credit costs: social post 1, Google Business post 1, Meta ad set 3, guide page 5.

Why:
- **Free score** is the acquisition hook. It is cheap to run (one fetch, one model call) and shows the problem.
- **Per listing** matches value and cost: checks, copy and pages scale with homes. £29 is below a single night's booking for most UK lets, which makes the decision easy to justify.
- **Credits** cover the variable, model-heavy outputs (posts, ad sets, guide pages) so heavy users pay for heavy usage and margins stay predictable.
- **Autopilot as an add-on** keeps Pro simple and lets managers buy convenience.
- **VAT:** not confirmed. Site says "Prices in GBP" only. Confirm VAT registration and Stripe Tax settings before adding "inc. VAT" or "plus VAT".

Open questions: do pack credits expire; does unused monthly allowance roll over; discount for 10+ listings; annual plans.

## 3. Go-to-market

1. **UK host Facebook groups and forums.** Be useful first: free score, answer questions about AI search, link to the guides. Follow each group's rules on promotion. No fake accounts or astroturfing.
2. **Property manager outreach.** Short personal emails offering a free portfolio score (5 listings). Managers have many listings, so per-listing pricing grows naturally.
3. **Partnerships.** Cleaners, linen and turnover companies, photographers, channel managers, accountants for hosts. Referral credit or revenue share, written agreements.
4. **Content.** The /ai explainers and the AI-search guides (sourced from Google, OpenAI, Perplexity, Anthropic, Microsoft and Meta docs). Update when the docs change. Every guide links to the free score.
5. **Book Homes marketplace hosts.** Promo card on /hosts and /become-a-host. Existing hosts get the free score.
6. **Product-led sharing.** Optional "Scored by BookHomes AI" link on public profile pages (host can turn it off).

Metrics that matter: free scores started, scores completed, free to Pro conversion, Pro churn, approvals per week (are drafts good enough to approve?), cost per score.

## 4. 90-day roadmap

**Days 1 to 30: score and Pro**
- Free score live, Stripe checkout for Pro and packs, approval inbox.
- Listing copy and answer pack drafts with fact checks against the listing.
- Evaluation set v1: 100 real (consented) or synthetic listings with expert-written "good" outputs.
- Launch content and Facebook group outreach.

**Days 31 to 60: checks and pages**
- Weekly AI check across engines where they can be queried within their terms; store question, engine, date, result.
- Public AI profile pages with structured data; Search Console and Bing Webmaster Tools set up for them.
- Credits: posts, Google Business posts (eligible profiles only), Meta ad sets.
- Property manager view (many listings, one dashboard).

**Days 61 to 90: Autopilot and data**
- Agent Autopilot: weekly plan, drafts, approval queue, memory per listing.
- Consent flow for outcome data (see section 5).
- First partnership pilots (one cleaning company, one channel manager).
- Review: conversion, churn, cost per listing per month, approval rate. Decide on pricing changes.

## 5. Our own agent model (realistic path)

**Phase 1: branded agent on the Claude API (now).**
- Our own system prompts, tools (fetch public listing, score, draft, schema generator, check runner), per-listing memory and an approval-first workflow.
- Our own evaluation set: listings with expected facts, expected fixes and graded outputs. Every prompt change runs against it before release.
- Cost control: cache listing reads, use smaller or cheaper models for classification and extraction, keep the frontier model for writing and judgement. Check current Anthropic pricing before setting margins.

**Phase 2: proprietary dataset and evals (months 3 to 12).**
- With host consent, collect outcomes: which drafts were approved or edited, which content later appeared or was linked in AI answers in our weekly checks, and which pages were cited in Bing's AI Performance report or Search Console.
- This is the moat: a dataset of "what content gets understood and cited for short lets", which no general model has.
- Build evals from it: citation-likelihood scoring, fact accuracy, tone. Strict privacy: no guest data, hosts can withdraw consent, data held under UK GDPR.

**Phase 3: fine-tune or distil an open-weight model (when volume justifies it).**
- Fine-tune or distil an open-weight model for high-volume, narrow tasks: fact extraction, scoring, short posts, schema generation. Host it on rented GPUs or a managed inference provider.
- Keep a frontier model (Claude) for long-form writing, judgement and the agent's planning, where quality matters most.
- Switch a task only when the small model matches the frontier model on our evals at lower cost.

**Costs (rough, to be checked):**
- Phase 1: API usage per listing per month plus hosting. Main cost is tokens; caching and model routing keep it down.
- Phase 2: storage and engineering time; little extra compute.
- Phase 3: fine-tuning runs are typically a one-off GPU cost per run, plus ongoing GPU inference hosting (a monthly fixed cost that only pays off at high volume). Get quotes from two providers before committing.

**Why not train from scratch:** a capable foundation model needs enormous data, compute and specialist teams; the cost is far beyond a startup's budget and the result would be worse than models we can already use. Our advantage is the domain data, evals and workflow, not the base model. Fine-tuning on top of an open-weight model captures that advantage at a small fraction of the cost.

## 6. Risks

- **Platform terms:** never log in to host accounts, never scrape behind logins, respect robots.txt for our own crawling, never message guests through platforms.
- **Over-promising:** all copy reviewed against "never promise rankings".
- **Engine changes:** AI search changes fast. Sources on the site are dated; re-check quarterly.
- **Hallucinated facts in drafts:** fact-check every draft against the listing; host approval required.
