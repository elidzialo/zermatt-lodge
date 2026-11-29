// Listing ranking, database side (29 Nov 2026): gathers each live listing's signals, scores them with bh_rank_core.ts and stores
// the result in bookhomes.listing_rank (one row per live listing). Recomputed nightly (pg_cron -> bookhomes-listings
// ?action=rank_refresh), and on change: the listings API recomputes when a live listing is missing, a listing or the featured
// settings changed since the last run, or the UK day has rolled over. See docs/RANKING.md.
import { getSetting, sql } from "./bh.ts";
import { rankAll, type Ranked, type Signals } from "./bh_rank_core.ts";

export type RankRow = { listing_id: number; position: number; score: number; rank_score: number; featured: boolean; is_new: boolean; components: Record<string, unknown>; computed_at: string };

/** Hosts whose homes are BookHomes' own: the host of Zermatt Lodge (listing 1, the owner's account) plus settings.rank_own_hosts. */
export async function ownHostIds(): Promise<string[]> {
  const extra = await getSetting<string[]>("rank_own_hosts", []);
  const z = await sql`select host_id::text from bookhomes.listings where id = 1`;
  return [...new Set([...(z.length ? [z[0].host_id] : []), ...(Array.isArray(extra) ? extra.map(String) : [])])];
}

const LET_KEYS = ["rent_pcm", "deposit", "available_from", "furnished", "epc_rating", "council_tax_band", "max_occupants"];
const CREW_KEYS = ["desk", "wifi_mbps", "separate_beds", "van_parking"];

// deno-lint-ignore no-explicit-any
export function typeFields(business: any, long: boolean): number {
  const b = business || {};
  if (long) {
    const l = b.let || {};
    return LET_KEYS.filter((k) => l[k] !== null && l[k] !== undefined && l[k] !== "").length / LET_KEYS.length;
  }
  return Math.min(1, CREW_KEYS.filter((k) => b[k] !== null && b[k] !== undefined && b[k] !== false && b[k] !== "").length / 2);
}

export async function gatherSignals(): Promise<Signals[]> {
  const featured = (await getSetting<number[]>("featured_listings", [])).map(Number);
  const own = await ownHostIds();
  const rows = await sql`
    with pl as (
      select p.*, l.host_id::text as host_id, l.updated_at as l_updated, l.host_edited_at from bookhomes.public_listings p join bookhomes.listings l on l.id = p.id
    ),
    views as (select listing as slug, count(*)::int n from bookhomes.analytics_events
               where event = 'listing_view' and created_at > now() - interval '90 days' group by listing),
    bk as (select listing_id, count(*)::int n from bookhomes.all_bookings where status = 'paid' and created_at > now() - interval '90 days' group by listing_id),
    rv as (select listing_id, count(*)::int n, round(avg(rating)::numeric, 2)::float8 a from bookhomes.reviews where published group by listing_id),
    ph as (select listing_id, count(*)::int n from bookhomes.listing_photos group by listing_id),
    ai as (select bh_listing_id as listing_id, max(score)::int s from bookhomes.ai_listings where bh_listing_id is not null and score is not null group by bh_listing_id),
    th as (
      select t.listing_id, count(*)::int n, count(r.h)::int k, percentile_cont(0.5) within group (order by r.h)::float8 med
        from bookhomes.threads t
        cross join lateral (select min(m.created_at) g from bookhomes.messages m where m.thread_id = t.id and m.sender = 'guest') g
        left join lateral (select extract(epoch from (min(m.created_at) - g.g)) / 3600.0 h from bookhomes.messages m
                            where m.thread_id = t.id and m.sender = 'host' and m.created_at > g.g) r on true
       where g.g is not null and g.g > now() - interval '180 days' and (r.h is not null or g.g < now() - interval '24 hours')
       group by t.listing_id),
    ical as (select listing_id, max(last_fetched_at) filter (where last_error is null) ok, bool_or(last_error is not null) err
               from bookhomes.listing_ical_sources where enabled group by listing_id),
    zical as (select max(last_fetched_at) filter (where last_error is null) ok, bool_or(last_error is not null) err from zermatt.ical_sources where enabled),
    av as (select listing_id, max(updated_at) u from bookhomes.availability group by listing_id),
    hc as (select listing_id, count(*)::int n from bookhomes.bookings where status = 'cancelled' and paid_at is not null
             and cancel_reason ilike '%host%' and updated_at > now() - interval '365 days' group by listing_id)
    select pl.id, pl.slug, pl.host_id, pl.legacy_source, coalesce(pl.business->>'rental_type', 'short') as rental_type, pl.business,
           extract(epoch from (now() - pl.approved_at)) / 86400.0 as approved_days,
           coalesce(views.n, 0) views90, coalesce(bk.n, 0) bookings90, coalesce(rv.n, 0) review_count, rv.a review_avg,
           coalesce(ph.n, 0) photos, length(coalesce(pl.description, '')) description_len, jsonb_array_length(coalesce(pl.amenities, '[]'::jsonb)) amenities,
           length(coalesce(pl.house_rules, '')) house_rules_len, (pl.lat is not null and pl.lng is not null) has_location,
           (coalesce(pl.check_in_time, '') <> '' and coalesce(pl.check_out_time, '') <> '') has_times, ai.s optimiser_score,
           pl.base_price::float8 base_price, (pl.business->'let'->>'rent_pcm')::float8 rent_pcm,
           (select min(c.price)::float8 from bookhomes.listing_calendar(pl.id, bookhomes.uk_today(), bookhomes.uk_today() + 90) c where c.status = 'available') from_price,
           lower(trim(coalesce(nullif(pl.city, ''), split_part(coalesce(pl.area, ''), ',', 1)))) town, coalesce(pl.bedrooms, 0) bedrooms,
           coalesce(th.n, 0) threads, coalesce(th.k, 0) replied, th.med reply_hours_median,
           extract(epoch from (now() - greatest(case when pl.legacy_source is not null then zical.ok else ical.ok end, av.u, pl.l_updated, pl.host_edited_at, pl.approved_at))) / 86400.0 calendar_days,
           coalesce(case when pl.legacy_source is not null then zical.err else ical.err end, false) ical_error,
           coalesce(hc.n, 0) host_cancels
      from pl left join views on views.slug = pl.slug left join bk on bk.listing_id = pl.id left join rv on rv.listing_id = pl.id
      left join ph on ph.listing_id = pl.id left join ai on ai.listing_id = pl.id left join th on th.listing_id = pl.id
      left join ical on ical.listing_id = pl.id cross join zical left join av on av.listing_id = pl.id left join hc on hc.listing_id = pl.id`;
  // deno-lint-ignore no-explicit-any
  return rows.map((r: any): Signals => {
    const long = r.rental_type === "long" && !r.legacy_source;
    return {
      id: Number(r.id),
      featured: own.includes(r.host_id) || featured.includes(Number(r.id)),
      rental_type: long ? "long" : "short",
      approved_days: r.approved_days === null ? null : Number(r.approved_days),
      views90: Number(r.views90), bookings90: Number(r.bookings90),
      review_count: Number(r.review_count), review_avg: r.review_avg === null ? null : Number(r.review_avg),
      photos: Number(r.photos), description_len: Number(r.description_len), amenities: Number(r.amenities),
      house_rules_len: Number(r.house_rules_len), has_location: !!r.has_location, has_times: !!r.has_times,
      type_fields: typeFields(r.business, long),
      optimiser_score: r.optimiser_score === null ? null : Number(r.optimiser_score),
      price: long ? (r.rent_pcm ?? null) : (r.from_price ?? r.base_price ?? null),
      town: String(r.town || ""), bedrooms: Number(r.bedrooms),
      threads: Number(r.threads), replied: Number(r.replied), reply_hours_median: r.reply_hours_median === null ? null : Number(r.reply_hours_median),
      calendar_days: r.calendar_days === null ? null : Number(r.calendar_days), ical_error: !!r.ical_error,
      host_cancels: Number(r.host_cancels),
    };
  });
}

/** Score every live listing and replace bookhomes.listing_rank. Returns null if another run holds the lock. */
export async function computeRanks(): Promise<Ranked[] | null> {
  const signals = await gatherSignals();
  const day = (await sql`select bookhomes.uk_today()::text d`)[0].d;
  const ranked = rankAll(signals, day);
  // deno-lint-ignore no-explicit-any
  const done = await sql.begin(async (tx: any) => {
    const got = await tx`select pg_try_advisory_xact_lock(hashtext('bookhomes.listing_rank')) ok`;
    if (!got[0].ok) return false;
    await tx`delete from bookhomes.listing_rank`;
    if (ranked.length) {
      await tx`insert into bookhomes.listing_rank ${tx(ranked.map((r) => ({
        listing_id: r.id, position: r.position, score: r.score, rank_score: r.rank_score, featured: r.featured, is_new: r.is_new,
        components: tx.json(r.components), computed_at: new Date().toISOString(), computed_day: day,
      })), "listing_id", "position", "score", "rank_score", "featured", "is_new", "components", "computed_at", "computed_day")}`;
    }
    return true;
  });
  return done ? ranked : null;
}

/** True when the stored ranking is out of date (a live listing has no row, a listing or the featured settings changed, or a new UK day). */
export async function rankStale(): Promise<boolean> {
  const r = await sql`
    select (select count(*) from bookhomes.public_listings p where not exists (select 1 from bookhomes.listing_rank k where k.listing_id = p.id))::int missing,
           (select count(*) from bookhomes.listing_rank k where not exists (select 1 from bookhomes.public_listings p where p.id = k.listing_id))::int gone,
           (select min(computed_at) from bookhomes.listing_rank) at,
           (select min(computed_day) from bookhomes.listing_rank) = bookhomes.uk_today() today,
           (select max(updated_at) from bookhomes.listings where status = 'approved') l_upd,
           (select max(updated_at) from bookhomes.settings where key in ('featured_listings', 'rank_own_hosts')) s_upd`;
  const x = r[0];
  if (!x.at || x.missing || x.gone || !x.today) return true;
  const at = new Date(x.at).getTime();
  return (x.l_upd && new Date(x.l_upd).getTime() > at) || (x.s_upd && new Date(x.s_upd).getTime() > at) || false;
}

/** The stored ranking, recomputed first if stale. Never throws: ranking problems must not break the listings API. */
export async function loadRanks(): Promise<Map<number, RankRow>> {
  try {
    if (await rankStale()) await computeRanks();
  } catch (e) { console.error("rank refresh", (e as Error).message); }
  try {
    const rows = await sql`select listing_id, position, score::float8, rank_score::float8, featured, is_new, components, computed_at from bookhomes.listing_rank`;
    // deno-lint-ignore no-explicit-any
    return new Map(rows.map((r: any) => [Number(r.listing_id), { ...r, listing_id: Number(r.listing_id) }]));
  } catch (e) {
    console.error("rank load", (e as Error).message);
    return new Map();
  }
}
