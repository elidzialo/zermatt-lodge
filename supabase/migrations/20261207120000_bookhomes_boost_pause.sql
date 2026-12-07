-- Boost: host can pause new posts going live (AGENT 2, 7 Dec 2026). Same function as live, plus one condition:
-- orders with seo_orders.boost->>'paused_at' set are skipped. Resume (bookhomes-seo boost_pause / worker timeout) moves
-- drip_start forward by the paused time, so the pace carries on where it stopped. No table or column changes.
create or replace function bookhomes.seo_publish_due(p_order uuid default null) returns integer
language plpgsql security definer set search_path = bookhomes, public as $function$
declare o record; n integer; total integer := 0; left_ integer; live_ integer; due integer; written integer;
begin
  for o in select id, package, pages_target, period_days, drip_start, batch_no, status from bookhomes.seo_orders
            where (status = 'publishing' or (package in ('boost30', 'boost90') and drip_start is not null and status in ('researching', 'planning', 'writing', 'host_review', 'admin_review')))
              and coalesce(boost->>'paused_at', '') = ''
              and (p_order is null or id = p_order) order by approved_at loop
    select count(*) into left_ from bookhomes.seo_pages where order_id = o.id and status = 'queued';
    if o.package in ('boost30', 'boost90') then
      select count(*) into live_ from bookhomes.seo_pages where order_id = o.id and status in ('published', 'unpublished');
      due := least(o.pages_target, ceil(o.pages_target::numeric * greatest(1, ceil(extract(epoch from now() - o.drip_start) / 86400.0)) / greatest(1, coalesce(o.period_days, 30))))::int;
      n := least(3, greatest(0, due - live_));
      if p_order is not null and live_ = 0 then n := greatest(n, 1); end if;
    else
      n := case when left_ >= 9 then 3 else 2 end;
    end if;
    with nxt as (select id from bookhomes.seo_pages where order_id = o.id and status = 'queued' order by position, id limit n)
    update bookhomes.seo_pages p set status = 'published', published_at = now(), updated_at = now() from nxt where p.id = nxt.id;
    get diagnostics n = row_count;
    total := total + n;
    if o.status = 'publishing' and not exists (select 1 from bookhomes.seo_pages where order_id = o.id and status = 'queued') then
      select count(*) into written from bookhomes.seo_pages where order_id = o.id and status <> 'removed';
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
end $function$;
revoke all on function bookhomes.seo_publish_due(uuid) from public, anon, authenticated;
