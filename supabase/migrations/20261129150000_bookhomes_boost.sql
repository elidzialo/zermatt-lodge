-- BookHomes Boost (29 Nov 2026): BookHomes AI becomes "Boost" for BookHomes listings. Additive: reuses the SEO Boost
-- tables (seo_orders, seo_pages, seo_items) and pipeline. See docs/ai/BOOST.md.
--   Packages boost30 (30 posts over 30 days) and boost90 (90 posts over 90 days), written in batches of 30, each batch
--   admin-approved, then dripped about 1 a day. Old Mini / Max orders keep their 2-3 a day drip.
--   boost_settings: the Tool and Prompt tabs per listing (target / exclude keywords, audiences, tone, prompt, ticked
--   suggestions) plus the last keyword research. boost_events: cookie-free first-party counts per post (view, click to the
--   listing, enquiry, booking) with no personal data (no IP, no visitor id).

alter table bookhomes.seo_orders drop constraint if exists seo_orders_package_check;
alter table bookhomes.seo_orders add constraint seo_orders_package_check check (package in ('mini', 'max', 'upgrade', 'boost30', 'boost90'));
alter table bookhomes.seo_orders drop constraint if exists seo_orders_pages_target_check;
alter table bookhomes.seo_orders add constraint seo_orders_pages_target_check check (pages_target between 1 and 90);
alter table bookhomes.seo_orders add column if not exists period_days integer;
alter table bookhomes.seo_orders add column if not exists batch_no integer not null default 0;
alter table bookhomes.seo_orders add column if not exists drip_start timestamptz;
alter table bookhomes.seo_orders add column if not exists last_plan_at timestamptz;
alter table bookhomes.seo_orders add column if not exists boost jsonb;   -- settings snapshot at checkout (the worker reads boost_settings)
grant select (period_days, batch_no, drip_start) on bookhomes.seo_orders to authenticated;

create table if not exists bookhomes.boost_settings (
  listing_id bigint primary key references bookhomes.listings(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,     -- {targets, excludes, audiences, tone, prompt, picked}
  research jsonb,                                  -- {at, keywords:[{q, score, kind, intent, sources, volume, target}], sources:[...], seeds}
  researched_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table bookhomes.boost_settings enable row level security;
revoke all on bookhomes.boost_settings from anon, authenticated;
grant select on bookhomes.boost_settings to authenticated;
drop policy if exists boost_settings_own on bookhomes.boost_settings;
create policy boost_settings_own on bookhomes.boost_settings for select to authenticated using (
  (select bookhomes.is_admin()) or listing_id in (select l.id from bookhomes.listings l join bookhomes.hosts h on h.id = l.host_id where h.user_id = (select auth.uid()))
);

create table if not exists bookhomes.boost_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  page_id bigint not null references bookhomes.seo_pages(id) on delete cascade,
  listing_id bigint not null references bookhomes.listings(id) on delete cascade,
  event text not null check (event in ('view', 'click', 'enquiry', 'booking')),
  source text not null default 'direct' check (source in ('google', 'bing', 'ai', 'social', 'bookhomes', 'other', 'direct'))
);
create index if not exists boost_events_listing_idx on bookhomes.boost_events (listing_id, created_at desc);
create index if not exists boost_events_page_idx on bookhomes.boost_events (page_id, created_at desc);
alter table bookhomes.boost_events enable row level security;
revoke all on bookhomes.boost_events from anon, authenticated, public;   -- read only through bookhomes-seo (boost_results)

-- Drip: Mini / Max as before (2 or 3 a day). Boost orders: live count follows the schedule (posts x days since start /
-- period), at most 3 a day to catch up, and keep dripping queued posts while the next batch is planned or reviewed.
create or replace function bookhomes.seo_publish_due(p_order uuid default null) returns integer
language plpgsql security definer set search_path = bookhomes, public as $$
declare o record; n integer; total integer := 0; left_ integer; live_ integer; due integer; written integer;
begin
  for o in select id, package, pages_target, period_days, drip_start, batch_no, status from bookhomes.seo_orders
            where (status = 'publishing' or (package in ('boost30', 'boost90') and drip_start is not null and status in ('researching', 'planning', 'writing', 'host_review', 'admin_review')))
              and (p_order is null or id = p_order) order by approved_at loop
    select count(*) into left_ from bookhomes.seo_pages where order_id = o.id and status = 'queued';
    if o.package in ('boost30', 'boost90') then
      select count(*) into live_ from bookhomes.seo_pages where order_id = o.id and status in ('published', 'unpublished');
      due := least(o.pages_target, ceil(o.pages_target::numeric * greatest(1, ceil(extract(epoch from now() - o.drip_start) / 86400.0)) / greatest(1, coalesce(o.period_days, 30))))::int;
      n := least(3, greatest(0, due - live_));
      if p_order is not null and live_ = 0 then n := greatest(n, 1); end if;  -- first post goes live on approval
    else
      n := case when left_ >= 9 then 3 else 2 end;
    end if;
    with nxt as (select id from bookhomes.seo_pages where order_id = o.id and status = 'queued' order by position, id limit n)
    update bookhomes.seo_pages p set status = 'published', published_at = now(), updated_at = now() from nxt where p.id = nxt.id;
    get diagnostics n = row_count;
    total := total + n;
    if o.status = 'publishing' and not exists (select 1 from bookhomes.seo_pages where order_id = o.id and status = 'queued') then
      select count(*) into written from bookhomes.seo_pages where order_id = o.id and status <> 'removed';
      -- Boost: finished only when every batch is written (the worker plans the next batch while posts remain)
      if o.package not in ('boost30', 'boost90') or written >= o.pages_target or o.batch_no >= ceil(o.pages_target / 30.0)::int + 1 then
        update bookhomes.seo_orders set status = 'published', updated_at = now() where id = o.id;
      end if;
    end if;
    if n > 0 then
      insert into bookhomes.audit_log (actor_email, action, entity, entity_id, details)
        values ('cron', 'seo_publish', 'seo_order', o.id::text, jsonb_build_object('pages', n));
    end if;
  end loop;
  return total;
end $$;
revoke all on function bookhomes.seo_publish_due(uuid) from public, anon, authenticated;

-- Old SEO Boost Mini / Max are no longer sold (existing orders keep running). Prices live in bh_boost_core.ts.
update bookhomes.settings set value = value || '{"legacy_sale": false}'::jsonb, updated_at = now(), updated_by = 'migration boost' where key = 'seo_boost';
