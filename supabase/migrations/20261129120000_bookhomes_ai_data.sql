-- BookHomes AI training data (29 Nov 2026). Additive only. See docs/ai/DATA.md.
-- Lawful basis (owner decision, pending solicitor sign-off): legitimate interests, with a clear notice at sign-up and an
-- opt-out in Settings (right to object). Collection only after the notice was shown and while the account has not opted out.
-- The dataset holds no user ids: account and listing are salted hashes; text is scrubbed of personal data before storing.
-- No client access: RLS on, admin-only read (bookhomes.is_admin(), aal2). Writes come from the bookhomes-ai* functions.

alter table bookhomes.ai_accounts add column if not exists training_opt_out boolean not null default false;
alter table bookhomes.ai_accounts add column if not exists training_opt_out_at timestamptz;
alter table bookhomes.ai_accounts add column if not exists notice_version text;
alter table bookhomes.ai_accounts add column if not exists notice_shown_at timestamptz;

-- customer edits of a draft before approving (final_text is what the customer approved; edited only if the words changed)
alter table bookhomes.ai_outputs add column if not exists final_text text check (final_text is null or length(final_text) <= 20000);
alter table bookhomes.ai_outputs add column if not exists edited boolean not null default false;

-- notice / opt-out history (accountability under UK GDPR)
create table if not exists bookhomes.ai_data_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event text not null check (event in ('notice_shown', 'opt_out', 'opt_in')),
  notice_version text,
  source text,                                   -- signup, banner, settings
  created_at timestamptz not null default now()
);
create index if not exists ai_data_events_user_idx on bookhomes.ai_data_events (user_id, created_at desc);

-- salt for the dataset hashes (never leaves the database)
create table if not exists bookhomes.ai_data_salt (id integer primary key default 1 check (id = 1), salt text not null);
insert into bookhomes.ai_data_salt (id, salt) values (1, encode(extensions.gen_random_bytes(32), 'hex')) on conflict (id) do nothing;

create or replace function bookhomes.ai_data_hash(p_kind text, p_id text) returns text
language sql stable security definer set search_path = bookhomes, extensions, public as $$
  select encode(extensions.digest((select salt from bookhomes.ai_data_salt where id = 1) || ':' || p_kind || ':' || p_id, 'sha256'), 'hex')
$$;
revoke all on function bookhomes.ai_data_hash(text, text) from public, anon, authenticated;

create table if not exists bookhomes.ai_training_examples (
  id bigint generated always as identity primary key,
  account_hash text not null,                    -- salted hash of the user id (not the id)
  listing_hash text,                             -- salted hash of the ai_listings id
  ref_hash text unique,                          -- salted hash of the source row (output id), for upserts
  area text check (area is null or length(area) <= 80),            -- town / area only
  property_type text,
  bedrooms integer,
  features jsonb not null default '{}'::jsonb,   -- structured listing snapshot (no identifiers)
  before_text text,                              -- scrubbed
  after_text text,                               -- scrubbed: the final customer text / approved text
  provenance text not null check (provenance in ('customer_original', 'customer_edited', 'claude_generated', 'engine_check_result')),
  task_type text not null,                       -- listing, copy, qa_pack, social, meta_ads, gbp_post, guide, check_outcome
  outcome jsonb not null default '{}'::jsonb,    -- score_before/after, mention_before/after, run dates, decision, edit_ratio
  scrub_version text,
  notice_version text,
  withdrawn boolean not null default false,      -- set when the account opts out; text is blanked at once, rows purged after 30 days
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_training_examples_acct_idx on bookhomes.ai_training_examples (account_hash);
create index if not exists ai_training_examples_listing_idx on bookhomes.ai_training_examples (listing_hash, created_at);
create index if not exists ai_training_examples_task_idx on bookhomes.ai_training_examples (task_type, provenance) where not withdrawn;

-- Learned examples: the winning, scrubbed texts the writer uses as few-shot context. Rebuilt nightly by bookhomes-ai-cron.
create table if not exists bookhomes.ai_learned_examples (
  example_id bigint primary key references bookhomes.ai_training_examples(id) on delete cascade,
  account_hash text not null,
  listing_hash text,
  task_type text not null,
  provenance text not null,
  area text,
  property_type text,
  bedrooms integer,
  text text not null,
  score_lift numeric,
  mention_lift numeric,
  approved boolean not null default false,
  rank_score numeric not null,
  refreshed_at timestamptz not null default now()
);
create index if not exists ai_learned_examples_task_idx on bookhomes.ai_learned_examples (task_type, rank_score desc);

do $$ declare t text; begin
  foreach t in array array['ai_training_examples', 'ai_learned_examples', 'ai_data_salt'] loop
    execute format('alter table bookhomes.%I enable row level security', t);
    execute format('revoke all on bookhomes.%I from anon, authenticated', t);
  end loop;
  alter table bookhomes.ai_data_events enable row level security;
  revoke all on bookhomes.ai_data_events from anon, authenticated;
end $$;
grant select on bookhomes.ai_training_examples, bookhomes.ai_learned_examples to authenticated;
drop policy if exists ai_training_examples_admin on bookhomes.ai_training_examples;
create policy ai_training_examples_admin on bookhomes.ai_training_examples for select to authenticated using ((select bookhomes.is_admin()));
drop policy if exists ai_learned_examples_admin on bookhomes.ai_learned_examples;
create policy ai_learned_examples_admin on bookhomes.ai_learned_examples for select to authenticated using ((select bookhomes.is_admin()));
grant select on bookhomes.ai_data_events to authenticated;
drop policy if exists ai_data_events_own on bookhomes.ai_data_events;
create policy ai_data_events_own on bookhomes.ai_data_events for select to authenticated using ((select bookhomes.is_admin()) or user_id = (select auth.uid()));
-- ai_data_salt: no policies at all (service connection only)

-- Hashes of the accounts whose data may be used right now (notice shown, not opted out)
create or replace function bookhomes.ai_data_active_accounts() returns table (account_hash text)
language sql stable security definer set search_path = bookhomes, public as $$
  select bookhomes.ai_data_hash('acct', a.user_id::text) from bookhomes.ai_accounts a where not a.training_opt_out and a.notice_shown_at is not null
$$;
revoke all on function bookhomes.ai_data_active_accounts() from public, anon, authenticated;

-- Opt-out: stop collection, withdraw existing rows (blank their text at once) and drop them from the learned examples.
create or replace function bookhomes.ai_data_opt_out(p_user uuid, p_source text default 'settings') returns integer
language plpgsql security definer set search_path = bookhomes, public as $$
declare h text := bookhomes.ai_data_hash('acct', p_user::text); n integer;
begin
  update bookhomes.ai_accounts set training_opt_out = true, training_opt_out_at = now(), updated_at = now() where user_id = p_user;
  insert into bookhomes.ai_data_events (user_id, event, notice_version, source)
    select p_user, 'opt_out', notice_version, p_source from bookhomes.ai_accounts where user_id = p_user;
  delete from bookhomes.ai_learned_examples where account_hash = h;
  update bookhomes.ai_training_examples set withdrawn = true, withdrawn_at = coalesce(withdrawn_at, now()), before_text = null, after_text = null,
         features = '{}'::jsonb, updated_at = now() where account_hash = h and not withdrawn;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function bookhomes.ai_data_opt_out(uuid, text) from public, anon, authenticated;

-- Nightly: rank examples by outcome and keep the winners (approved / edited by the customer, or score / AI-mention lift
-- after the change went live). Only active accounts, never withdrawn rows, never check outcomes. Top 500 per task.
create or replace function bookhomes.ai_refresh_learned() returns integer
language plpgsql security definer set search_path = bookhomes, public as $$
declare n integer;
begin
  delete from bookhomes.ai_learned_examples;
  insert into bookhomes.ai_learned_examples (example_id, account_hash, listing_hash, task_type, provenance, area, property_type, bedrooms, text,
                                             score_lift, mention_lift, approved, rank_score)
  select id, account_hash, listing_hash, task_type, provenance, area, property_type, bedrooms, after_text, sl, ml, appr, rk from (
    select x.*, row_number() over (partition by task_type order by rk desc, created_at desc) rn from (
      select e.*, s.sl, s.ml, s.appr,
             (case when s.appr then 1 else 0 end) + coalesce(s.sl, 0) / 10.0 + coalesce(s.ml, 0) * 3 as rk
      from bookhomes.ai_training_examples e
      cross join lateral (select (e.outcome->>'score_after')::numeric - (e.outcome->>'score_before')::numeric as sl,
                                 (e.outcome->>'mention_after')::numeric - (e.outcome->>'mention_before')::numeric as ml,
                                 coalesce(e.outcome->>'decision', '') in ('approved', 'edited') as appr) s
      where not e.withdrawn and e.task_type <> 'check_outcome' and length(coalesce(e.after_text, '')) >= 60
        and e.account_hash in (select account_hash from bookhomes.ai_data_active_accounts())
        and coalesce(s.sl, 0) >= 0 and coalesce(s.ml, 0) >= 0
    ) x where x.rk > 0
  ) y where rn <= 500;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function bookhomes.ai_refresh_learned() from public, anon, authenticated;
