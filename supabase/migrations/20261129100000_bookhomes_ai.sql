-- BookHomes AI (29 Nov 2026): AI visibility tool for ANY short-let host (Airbnb, Booking.com, Vrbo, own site).
-- Additive only. Writes go through the bookhomes-ai / bookhomes-ai-billing / bookhomes-ai-cron Edge Functions
-- (service connection). Users may read their own rows under RLS; admins (bookhomes.is_admin(), aal2) read everything.
-- Same Supabase Auth accounts as the host portal: an AI-only user needs no Book Homes listing or host row.

create table if not exists bookhomes.ai_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_quantity integer not null default 0 check (pro_quantity >= 0),
  autopilot boolean not null default false,
  credits integer not null default 0 check (credits >= 0),       -- balance; every change has a row in ai_credits_ledger
  stripe_customer_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bookhomes.ai_listings (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  bh_listing_id bigint references bookhomes.listings(id) on delete set null,   -- set when it is also a Book Homes listing
  platform text not null default 'other' check (platform in ('airbnb', 'booking', 'vrbo', 'own_site', 'bookhomes', 'other')),
  url text check (url is null or length(url) <= 500),
  name text not null check (length(name) between 2 and 120),
  area text check (area is null or length(area) <= 120),
  type text check (type is null or length(type) <= 40),
  bedrooms integer check (bedrooms is null or bedrooms between 0 and 50),
  details jsonb not null default '{}'::jsonb,   -- {description, max_guests, amenities[], house_rules, best_for[], nearby[], links{airbnb,booking,vrbo,own_site}, check_in, check_out}
  profile_slug text unique check (profile_slug is null or profile_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  profile_status text not null default 'off' check (profile_status in ('off', 'live')),
  profile_confirmed_at timestamptz,             -- host confirmed the details are accurate (needed before the page is public)
  status text not null default 'active' check (status in ('active', 'archived')),
  score integer check (score is null or score between 0 and 100),
  score_detail jsonb,
  score_at timestamptz,
  last_check_at timestamptz,
  last_autopilot_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_listings_user_idx on bookhomes.ai_listings (user_id, status);
create index if not exists ai_listings_check_idx on bookhomes.ai_listings (status, last_check_at);

create table if not exists bookhomes.ai_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('pro', 'autopilot')),
  stripe_subscription_id text not null unique,
  stripe_customer_id text,
  price_id text,
  status text not null,                          -- Stripe status: active, trialing, past_due, canceled, incomplete...
  quantity integer not null default 1,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_subscriptions_user_idx on bookhomes.ai_subscriptions (user_id, kind, status);

create table if not exists bookhomes.ai_credits_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null,
  balance_after integer not null,
  reason text not null,                          -- pack, pro_monthly, spend:<type>, refund:<type>, admin
  ref text,                                      -- Stripe session / subscription period / output id (idempotency)
  created_at timestamptz not null default now()
);
create unique index if not exists ai_credits_ledger_once on bookhomes.ai_credits_ledger (user_id, reason, ref) where ref is not null;
create index if not exists ai_credits_ledger_user_idx on bookhomes.ai_credits_ledger (user_id, created_at desc);

create table if not exists bookhomes.ai_checks (
  id bigint generated always as identity primary key,
  listing_id bigint not null references bookhomes.ai_listings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid not null,
  engine text not null,                          -- chatgpt, gemini, perplexity, claude
  model text,
  question text not null,
  mentioned boolean,                             -- null when the engine call failed
  excerpt text,
  error text,
  run_at timestamptz not null default now()
);
create index if not exists ai_checks_listing_idx on bookhomes.ai_checks (listing_id, run_at desc);

create table if not exists bookhomes.ai_outputs (
  id bigint generated always as identity primary key,
  listing_id bigint not null references bookhomes.ai_listings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('copy', 'qa_pack', 'social', 'meta_ads', 'gbp_post', 'guide', 'report')),
  content jsonb not null,
  status text not null default 'draft' check (status in ('draft', 'approved', 'archived')),
  source text not null default 'user' check (source in ('user', 'autopilot')),
  credits_used integer not null default 0,
  model text,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_outputs_listing_idx on bookhomes.ai_outputs (listing_id, created_at desc);

create table if not exists bookhomes.ai_chat_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id bigint references bookhomes.ai_listings(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) <= 8000),
  created_at timestamptz not null default now()
);
create index if not exists ai_chat_user_idx on bookhomes.ai_chat_messages (user_id, listing_id, created_at desc);

-- RLS: own rows only, admins everything. No direct writes from the browser.
do $$ declare t text; begin
  foreach t in array array['ai_accounts', 'ai_listings', 'ai_subscriptions', 'ai_credits_ledger', 'ai_checks', 'ai_outputs', 'ai_chat_messages'] loop
    execute format('alter table bookhomes.%I enable row level security', t);
    execute format('revoke all on bookhomes.%I from anon, authenticated', t);
    execute format('grant select on bookhomes.%I to authenticated', t);
    execute format('drop policy if exists %I on bookhomes.%I', t || '_own', t);
    execute format('create policy %I on bookhomes.%I for select to authenticated using ((select bookhomes.is_admin()) or user_id = (select auth.uid()))', t || '_own', t);
  end loop;
end $$;

-- Atomic credit change: never below zero, one ledger row per change, idempotent when ref is given.
-- Returns the new balance, or null when there were not enough credits or the (reason, ref) was already applied.
create or replace function bookhomes.ai_credit(p_user uuid, p_delta integer, p_reason text, p_ref text default null) returns integer
language plpgsql security definer set search_path = bookhomes, public as $$
declare bal integer;
begin
  if p_ref is not null and exists (select 1 from bookhomes.ai_credits_ledger where user_id = p_user and reason = p_reason and ref = p_ref) then
    return null;
  end if;
  update bookhomes.ai_accounts set credits = credits + p_delta, updated_at = now()
   where user_id = p_user and credits + p_delta >= 0 returning credits into bal;
  if bal is null then return null; end if;
  insert into bookhomes.ai_credits_ledger (user_id, delta, balance_after, reason, ref) values (p_user, p_delta, bal, p_reason, p_ref);
  return bal;
exception when unique_violation then
  return null;  -- the same (reason, ref) was applied at the same moment: the block's changes are rolled back
end $$;
revoke all on function bookhomes.ai_credit(uuid, integer, text, text) from public, anon, authenticated;

-- Settings (admin can change models or switch engines off without a deploy)
insert into bookhomes.settings (key, value, updated_at, updated_by)
values ('ai_app', '{"enabled": true, "writer_model": "claude-sonnet-5-5", "cheap_model": "claude-haiku-5-5",
         "openai_model": "gpt-5-mini", "gemini_model": "gemini-2.5-flash", "perplexity_model": "sonar", "claude_check_model": "claude-haiku-5-5",
         "questions_per_check": 4}'::jsonb, now(), 'migration')
on conflict (key) do nothing;

-- Worker: hourly. Each call does a small batch (weekly AI checks for Pro listings, Autopilot drafts, subscription re-sync).
select cron.unschedule(jobid) from cron.job where jobname = 'bookhomes-ai-cron';
select cron.schedule('bookhomes-ai-cron', '23 * * * *', $$
  select net.http_post(
    url := 'https://kddhkuwnkkjcnbjegsmc.supabase.co/functions/v1/bookhomes-ai-cron',
    headers := jsonb_build_object('Content-Type', 'application/json',
                 'x-cron-secret', (select value #>> '{}' from bookhomes.settings where key = 'cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 150000);
$$);
