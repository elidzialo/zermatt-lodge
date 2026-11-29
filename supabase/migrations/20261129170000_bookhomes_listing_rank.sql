-- Listing ranking (29 Nov 2026), additive only. One row per live listing, written by _shared/bh_rank.ts
-- (bookhomes-listings ?action=rank_refresh nightly, and on change). See docs/RANKING.md and /how-we-rank.
create table if not exists bookhomes.listing_rank (
  listing_id   bigint primary key references bookhomes.listings(id) on delete cascade,
  position     integer not null,
  score        numeric(6,2) not null,          -- 0-100 quality/relevance score
  rank_score   numeric(6,2) not null,          -- score + new boost + daily shuffle (featured homes are placed first)
  featured     boolean not null default false, -- BookHomes' own home, or featured by an admin
  is_new       boolean not null default false, -- approved in the last 30 days
  components   jsonb not null default '{}'::jsonb,
  computed_day date not null default bookhomes.uk_today(),
  computed_at  timestamptz not null default now()
);
create index if not exists listing_rank_position_idx on bookhomes.listing_rank (position);

alter table bookhomes.listing_rank enable row level security;
revoke all on bookhomes.listing_rank from anon, authenticated, public;  -- read through bookhomes-listings / bookhomes-admin only

-- BookHomes' own host accounts besides the host of Zermatt Lodge (listing 1), whose homes are shown first and labelled Featured.
insert into bookhomes.settings (key, value, updated_by)
values ('rank_own_hosts', '["e81dc643-056e-42b1-9d69-72dbd334edde"]'::jsonb, 'migration listing_rank')
on conflict (key) do nothing;

-- Nightly recompute at 02:47 UTC (the API also recomputes on change and when the UK day rolls over).
select cron.schedule('bookhomes-listing-rank', '47 2 * * *', $$
  select net.http_post(
    url := 'https://kddhkuwnkkjcnbjegsmc.supabase.co/functions/v1/bookhomes-listings?action=rank_refresh',
    headers := jsonb_build_object('Content-Type', 'application/json',
                 'x-cron-secret', (select value #>> '{}' from bookhomes.settings where key = 'cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$$);
