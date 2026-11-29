# BookHomes AI training data, learning and fine-tuning (29 Nov 2026)

Owner: Eli. Goal: learn from what customers do and what works (approved and edited drafts, listing changes, weekly AI-check
outcomes) so BookHomes AI gets better for every host. This is the "proprietary outcome dataset" in `docs/ai/PLAN.md` section 5.

**Before training any model on this data, get legal advice. Before training on any Claude-written text, get Anthropic's
written approval as well (see "Anthropic terms" below).** The privacy and terms wording in `docs/ai/privacy-additions.md`
needs the solicitor's sign-off before it goes on the live /privacy and terms pages.

## Lawful basis and the customer's choice

- Owner decision (29 Nov 2026): **legitimate interests** (UK GDPR Art 6(1)(f)), not consent. The legitimate interests
  assessment (LIA) draft is in `docs/ai/privacy-additions.md` and needs the solicitor's review.
- **Notice:** the sign-up form shows "We use your listing details and results, with personal details removed, to train and
  improve BookHomes AI. You can switch this off in Settings." with a link to /privacy. Existing accounts see the same text once as
  a banner in the app. `ai_accounts.notice_version` and `notice_shown_at` record it; `ai_data_events` keeps the history.
- **Nothing is collected until the notice has been shown** (`notice_shown_at` set). Accounts that signed up before the notice
  existed are only included after they have seen the banner.
- **Opt-out (right to object, Art 21):** Settings, "Use my data to improve BookHomes AI", on by default. Switching it off
  (`ai_accounts.training_opt_out`, `training_opt_out_at`) stops collection at once, sets `withdrawn` on the account's
  existing rows, blanks their text and features straight away, removes them from the learned examples, and the cron deletes
  withdrawn rows after 30 days. Exports and the fine-tune job also re-check the opt-out on every run.
- Book Homes marketplace hosts are not included unless they use BookHomes AI and have seen the notice.

## What is stored (`bookhomes.ai_training_examples`, migration `20261129120000_bookhomes_ai_data.sql`)

| Column | What |
| --- | --- |
| account_hash, listing_hash, ref_hash | Salted SHA-256 of the user id, AI listing id and source output id. The salt lives in `bookhomes.ai_data_salt` (no client access, never leaves the database). No user ids or emails in the dataset. |
| area, property_type, bedrooms | Town or area only (`areaOf` drops street, house number and postcode). |
| features | Structured snapshot: platform, type, bedrooms, sleeps, amenities, who it suits, nearby place names, check-in times, which platforms it is listed on (not the URLs), description length, score and score items, profile live. |
| before_text, after_text | Scrubbed text (see below). |
| provenance | `customer_original`, `customer_edited`, `claude_generated`, `engine_check_result`. |
| task_type | `listing`, `copy`, `qa_pack`, `social`, `meta_ads`, `gbp_post`, `guide`, `check_outcome`. |
| outcome | score_before / score_after, mention_before / mention_after (share of AI-check answers that mentioned the home), run dates, decision (approved, edited, deleted), edit_ratio. |
| withdrawn, withdrawn_at | Opt-out. Always excluded. |

What is recorded, and when (only for accounts that saw the notice and have not opted out):

1. **Listing snapshot** (`listing`, `customer_original`): on add, and when the customer changes their own details. The
   customer's own description is the text; before / after when they edit it, with the score before and after.
2. **Draft decisions:** when the customer approves a draft as is (`claude_generated`), edits then approves it
   (`customer_edited`: only if the words really changed, ignoring spaces and capitals; `edit_ratio` says how much), or deletes
   it (decision only, no text). The app has an Edit button for listing copy, social posts, Meta ads and Google Business posts.
   The Q&A pack and guide pages are approve-only because they feed the public profile page as structured items.
3. **AI-check outcomes** (`check_outcome`, `engine_check_result`): after every weekly or manual check: share mentioned,
   per-engine result, previous rate, score and which changes were made since the previous check. The engines' answer text is
   NOT stored (it can name other businesses and people). The same check fills `mention_after` / `score_after` on the changes
   made since the previous check, so we learn which changes were followed by better results.

Caveat: "went live" is assumed when the customer approves a draft or saves a listing change; we cannot see whether they pasted
the copy into Airbnb. Treat lifts as signals, not proof; AI answers change from day to day.

## Personal data removal (`_shared/bh_ai_data.ts`, tests `scripts/test_ai_scrub.mjs`)

Deterministic regex plus simple name heuristics, version `s1` (stored per row):
emails, links and social handles; phone numbers (UK and +country); card numbers, IBANs, sort codes and account numbers; key safe,
door, alarm and wifi codes and passwords; full UK postcodes; street addresses with a house number, flat and unit numbers;
people's names (the account's own name and email name parts, Mr / Mrs / Dr..., "I'm Sarah", "hosted by", sign-offs like
"Thanks, Emma" or "- Jenny", "Margaret's Cottage"); the home's own name becomes `[home]`; long numbers such as booking refs.
After scrubbing, a final check (`looksPersonal`) drops the text completely if anything that looks like an email, postcode,
phone or card number is left. Engine answer text, chat messages, guest messages and payment data are never collected.
Heuristics miss some names: spot-check exports before any training run.

## Anthropic terms

Anthropic's Commercial Terms do not allow using the API "to build a competing product or service, including to train
competing AI models", without Anthropic's approval. So:

- Every row carries its provenance. Training exports leave out `claude_generated` text by default (`include_claude_outputs=false`).
- For `customer_edited` rows the export keeps only the customer's final text, never the Claude draft (`before_text`).
  Edited text is still derived from a Claude draft: ask the solicitor whether it can be used for training a model.
- The automatic fine-tune job never uses `claude_generated`, and uses `customer_edited` only if
  `ai_app.finetune.include_customer_edited` is set to true (default false: only customer-written text).
- Using the learned examples as few-shot context in prompts to Claude itself is not training a model.

**Action for Eli:** get legal advice, and Anthropic's written approval, before training any model on Claude outputs or on
edited Claude drafts, or before ticking "Include Claude-written text" in the admin export.

## Learning automatically (no export needed)

- `bookhomes.ai_learned_examples` is rebuilt once a day by `bookhomes-ai-cron` (`bookhomes.ai_refresh_learned()`): rows from
  active accounts, not withdrawn, with at least 60 characters of text, ranked by
  `1 if approved or edited` + `score lift / 10` + `AI-mention lift x 3`; any negative lift is left out; top 500 per task.
- When a customer generates a draft, `bookhomes-ai` adds the 3 to 5 most similar winners (same task; listing copy also uses
  customers' own descriptions; matched on property type, area and bedrooms, then rank; never the same listing) to the prompt as
  anonymised style examples. The prompt says: structure and tone only, do not copy facts, places or sentences, never write
  placeholders. Facts still come only from the customer's own listing and the output checks still apply.
- Settings `ai_app.learning` (false switches it off) and `ai_app.learning_examples` (3 to 5, default 4).

## Automatic fine-tune scaffold (`bookhomes-ai-cron`, `_shared/bh_ai_collect.ts`)

Does nothing until all of these exist:

- Secrets `FINETUNE_API_KEY` and `FINETUNE_PROVIDER` (`openai` or `together`; or `ai_app.finetune.provider`).
- Enough eligible examples: `ai_app.finetune.min_examples` (default 1000) customer-written rows (see the Anthropic section).
- `ai_app.finetune.enabled` is not false. `ai_app.finetune.base_model` (defaults: OpenAI `gpt-4.1-mini-2025-04-14`, Together
  `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference`; check the provider's current list before switching on).

Then, at most every 6 hours, it builds the chat JSONL (up to 20,000 rows, no metadata), uploads it to the provider's files API,
starts a job and saves the job, file and model ids in settings `ai_finetune_state`; it polls the job until it finishes. A new job
starts only when eligible examples have grown by 50% since the last one. Sending data to OpenAI or Together makes them our
processors: check their data terms, sign a DPA and name them in the privacy policy first. The resulting model is not used
anywhere automatically: switch a task to it only after it beats the current model on our evals (PLAN.md phase 3).

## Export (admin)

`/admin`, AI customers tab, "AI data" panel: counts by provenance and task, share of accounts with data on, opt-outs, accounts
not yet shown the notice, withdrawn rows, learned examples in use and fine-tune status, plus Export. API: `bookhomes-ai`
`admin_data_export` (admin email + 2-step) with `format` (`chat`: `{"messages": [system, user, assistant], "metadata"}`;
`raw`: every record with metrics), `task_type`, `provenance[]`, `since`, `until`, `area`, `limit` (max 20,000) and
`include_claude_outputs` (default false). Only active accounts; withdrawn rows never.

## Security

RLS on every new table, no browser writes; admins (`bookhomes.is_admin()`, aal2) may read the dataset; `ai_data_salt` has no
policies at all. Functions use the service connection. `ai_data_hash`, `ai_data_opt_out`, `ai_refresh_learned` and
`ai_data_active_accounts` are not callable by anon or signed-in users.

## Status (29 Nov 2026)

Code is on branch `wt-aidata`. The migration was NOT applied: the database change confirmation was cancelled in the session,
so nothing was deployed. To go live: apply `20261129120000_bookhomes_ai_data.sql`, then deploy `bookhomes-ai` and
`bookhomes-ai-cron` pinned to the commit, then merge the site changes (the app hides the new parts until the API sends `data`).
