// POST /functions/v1/bookhomes-ai   { action, ... }   BookHomes AI app API (29 Nov 2026). verify_jwt off: own auth per action.
//   public: public_profile (?slug, for /api/ai-profile), public_profiles (list for the site build: sitemap + llms.txt), config
//   user:   me, import_link, add_listing, update_listing, archive_listing, listing, score, run_check, generate, approve, chat, profile
//   data:   data_prefs, data_notice_seen, data_set (training data notice + opt-out, see docs/ai/DATA.md)
//   admin:  admin_list, admin_data_stats, admin_data_export (admin email + 2-step)
// Works for ANY short-let host (Airbnb, Booking.com, Vrbo, own site). Same Supabase Auth accounts as /host.
// No ANTHROPIC_API_KEY: score, listings, profile and billing still work; Generate and chat answer "switches on soon" (no credits used).
// AI checks use whichever of OPENAI_API_KEY, GEMINI_API_KEY, PERPLEXITY_API_KEY, ANTHROPIC_API_KEY exist.
// Source: github.com/elidzialo/zermatt-lodge supabase/functions/bookhomes-ai (deployed pinned by commit).
import { asUser, getUser, handle, HttpError, int, jsonRes, rateLimit, readBody, requireAdmin, sql, str } from "../_shared/bh.ts";
import { fetchPage, parseAirbnb, roomId } from "../_shared/bh_airbnb.ts";
import {
  ALL_ENGINES, aiSettings, checkHistory, engines, ensureAccount, generate, isPro, listingLimit, ownListing, rescore, runCheck, SITE, WRITER_SOON, writerKey,
} from "../_shared/bh_ai.ts";
import { dataPrefs, dataStats, EDITABLE, exportRows, noticeShown, recordCheck, recordDecision, recordListing, setUseData } from "../_shared/bh_ai_collect.ts";
import { NOTICE_TEXT, NOTICE_VERSION } from "../_shared/bh_ai_data.ts";
import { AUDIENCE, chatSystem, claudeWrite, cleanListing, COSTS, factsFor, PACKS, PLANS, profileJsonLd, scoreListing, slugFor, tidy } from "../_shared/bh_ai_core.ts";

// deno-lint-ignore no-explicit-any
type J = any;
const PUBLIC_COLS = "id, name, area, type, bedrooms, details, profile_slug, updated_at";

async function config() {
  const s = await aiSettings();
  return {
    enabled: s.enabled, writer_ready: !!writerKey(),
    engines: ALL_ENGINES.map((e) => ({ engine: e.engine, label: e.label, on: engines(s).some((x) => x.engine === e.engine) })),
    costs: COSTS, packs: PACKS, plans: PLANS, audiences: AUDIENCE,
  };
}

async function me(req: Request) {
  const user = await getUser(req, false);
  const acct = await ensureAccount(user);
  const listings = await sql`select id, name, area, type, bedrooms, platform, url, score, profile_slug, profile_status, last_check_at, bh_listing_id, created_at
                              from bookhomes.ai_listings where user_id = ${user.id} and status = 'active' order by created_at`;
  // existing Book Homes hosts: their live/draft Book Homes listings, to add in one tap
  const bh = await asUser(user, (tx) => tx`select l.id, l.title, l.area, l.city, l.property_type, l.bedrooms, l.slug, l.status, l.legacy_source
                                            from bookhomes.listings l where l.host_id = bookhomes.my_host_id() and l.status <> 'archived' and l.deleted_at is null order by l.id`).catch(() => []);
  const taken = new Set(listings.map((x: J) => Number(x.bh_listing_id)).filter(Boolean));
  const subs = await sql`select kind, status, quantity, current_period_end, cancel_at_period_end from bookhomes.ai_subscriptions where user_id = ${user.id}
                          and status not in ('canceled', 'incomplete_expired') order by created_at desc`;
  const ledger = await sql`select delta, balance_after, reason, created_at from bookhomes.ai_credits_ledger where user_id = ${user.id} order by created_at desc limit 20`;
  return jsonRes({
    account: { email: acct.email, plan: acct.plan, pro_quantity: acct.pro_quantity, autopilot: acct.autopilot, credits: acct.credits, listing_limit: listingLimit(acct), has_customer: !!acct.stripe_customer_id },
    data: { ...(await dataPrefs(user.id)), notice_text: NOTICE_TEXT },
    listings, subscriptions: subs, ledger,
    bookhomes_listings: bh.filter((x: J) => !taken.has(Number(x.id))).map((x: J) => ({ id: x.id, title: x.title, area: x.area || x.city, status: x.status })),
    config: await config(),
  });
}

async function importLink(req: Request, b: J) {
  const user = await getUser(req, false);
  await rateLimit("ai_import", user.id, 6, 3600, "You've read a few links already. Please wait an hour, or fill in the details by hand.");
  const id = roomId(String(b.url ?? ""));
  if (!id) return jsonRes({ ok: false, manual: true, error: "We can read Airbnb links automatically. For other sites, please fill in the details below." });
  try {
    const p = parseAirbnb(await fetchPage(id));
    const f = p.fields;
    if (!f.title && !f.description) throw new Error("nothing found");
    // the host's own listing only: title, description, type, rooms, amenities, rules, times. Never photos, prices or reviews.
    return jsonRes({ ok: true, listing: { name: f.title ?? "", area: f.area ?? f.city ?? "", type: f.property_type ?? "", bedrooms: f.bedrooms ?? null,
      url: `https://www.airbnb.co.uk/rooms/${id}`, details: { description: f.description ?? "", max_guests: f.max_guests ?? null, amenities: (f.amenities || []).map((a: string) => a.replace(/_/g, " ")),
        house_rules: f.house_rules ?? "", check_in: f.check_in_time ?? "", check_out: f.check_out_time ?? "" } } });
  } catch (e) {
    console.warn("ai import failed", (e as Error).message);
    return jsonRes({ ok: false, manual: true, error: "We couldn't read that page automatically. Please fill in the details below." });
  }
}

async function addListing(req: Request, b: J) {
  const user = await getUser(req, false);
  const acct = await ensureAccount(user);
  await rateLimit("ai_add", user.id, 20, 3600);
  const n = (await sql`select count(*)::int n from bookhomes.ai_listings where user_id = ${user.id} and status = 'active'`)[0].n;
  if (n >= listingLimit(acct)) {
    throw new HttpError(402, isPro(acct) ? "Your Pro plan covers " + listingLimit(acct) + " listing" + (listingLimit(acct) === 1 ? "" : "s") + ". Add another listing to your plan in Billing." : "The free plan covers 1 listing. Upgrade to Pro to add more.", isPro(acct) ? "NEED_SEAT" : "NEED_PRO");
  }
  let input = b;
  let bhId: number | null = null;
  if (b.bh_listing_id) {
    bhId = int(b.bh_listing_id, 1, 1e12);
    const r = await asUser(user, (tx) => tx`select id, title, area, city, property_type, bedrooms, max_guests, description, house_rules, amenities, check_in_time, check_out_time, slug, legacy_source, airbnb_url, booking_url
                                             from bookhomes.listings where id = ${bhId} and host_id = bookhomes.my_host_id() and deleted_at is null`);
    if (!r.length) throw new HttpError(404, "Book Homes listing not found");
    const l = r[0];
    const zermatt = l.legacy_source === "zermatt";
    input = { ...b, name: l.title, area: zermatt ? "Liverpool" : l.area || l.city, type: zermatt ? "house" : l.property_type, bedrooms: zermatt ? 4 : l.bedrooms, url: `${SITE}/${l.slug}`,
      details: { ...(b.details || {}), description: zermatt ? "A 4-bedroom house in Liverpool." : l.description, max_guests: l.max_guests, amenities: (l.amenities || []).map((a: string) => String(a).replace(/_/g, " ")),
        house_rules: l.house_rules, check_in: l.check_in_time, check_out: l.check_out_time, links: { airbnb: l.airbnb_url, booking: l.booking_url, own_site: `${SITE}/${l.slug}` } } };
  }
  const c = cleanListing(input);
  if (c.name.length < 2) throw new HttpError(400, "Give your home a name.");
  if (bhId) c.platform = "bookhomes";
  const row = (await sql`insert into bookhomes.ai_listings (user_id, bh_listing_id, platform, url, name, area, type, bedrooms, details)
                          values (${user.id}, ${bhId}, ${c.platform}, ${c.url}, ${c.name}, ${c.area}, ${c.type}, ${c.bedrooms}, ${sql.json(c.details)}) returning *`)[0];
  const score = await rescore(row);
  await recordListing(user.id, row, null, score);
  return jsonRes({ ok: true, listing: { ...row, score: score.score }, score });
}

async function updateListing(req: Request, b: J) {
  const user = await getUser(req, false);
  const l = await ownListing(user.id, b.id);
  const c = cleanListing({ ...l, ...b.listing, details: { ...l.details, ...(b.listing?.details || {}) } });
  if (c.name.length < 2) throw new HttpError(400, "Give your home a name.");
  const platform = l.bh_listing_id ? "bookhomes" : c.platform;
  const row = (await sql`update bookhomes.ai_listings set name = ${c.name}, area = ${c.area}, type = ${c.type}, bedrooms = ${c.bedrooms}, url = ${c.url},
                           platform = ${platform}, details = ${sql.json(c.details)}, updated_at = now() where id = ${l.id} returning *`)[0];
  const score = await rescore(row);
  await recordListing(user.id, row, l, score);
  return jsonRes({ ok: true, listing: row, score });
}

async function listingDetail(req: Request, b: J) {
  const user = await getUser(req, false);
  const l = await ownListing(user.id, b.id);
  const score = l.score_detail ?? scoreListing(l);
  const outputs = await sql`select id, type, content, final_text, edited, status, source, credits_used, created_at, approved_at from bookhomes.ai_outputs
                             where listing_id = ${l.id} and status <> 'archived' order by created_at desc limit 60`;
  const chat = await sql`select role, content, created_at from bookhomes.ai_chat_messages where user_id = ${user.id} and listing_id = ${l.id} order by created_at desc limit 30`;
  return jsonRes({ listing: l, score, checks: await checkHistory(l.id), outputs, chat: chat.reverse() });
}

async function runCheckAction(req: Request, b: J) {
  const user = await getUser(req, false);
  const acct = await ensureAccount(user);
  if (!isPro(acct)) throw new HttpError(402, "AI visibility checks are part of Pro.", "NEED_PRO");
  const l = await ownListing(user.id, b.id);
  const s = await aiSettings();
  if (!engines(s).length) return jsonRes({ needs_setup: true, message: "AI checks switch on soon. We'll run your first check as soon as they do." });
  await rateLimit("ai_check", String(l.id), 2, 20 * 3600, "This listing was checked recently. You can run a check twice a day; the weekly check runs on its own.");
  const r = await runCheck(l, s);
  await recordCheck(l, r.run_id);
  return jsonRes({ ok: true, ...r, checks: await checkHistory(l.id) });
}

async function generateAction(req: Request, b: J) {
  const user = await getUser(req, false);
  const acct = await ensureAccount(user);
  const l = await ownListing(user.id, b.id);
  const type = String(b.type || "");
  if (!COSTS[type]) throw new HttpError(400, "Unknown item");
  await rateLimit("ai_gen", user.id, 30, 3600, "That's a lot of drafts in an hour. Please wait a little and try again.");
  if (!writerKey()) return jsonRes({ needs_setup: true, message: WRITER_SOON });
  const r = await generate(acct, l, type, "user", await aiSettings());
  const a = await sql`select credits from bookhomes.ai_accounts where user_id = ${user.id}`;
  return jsonRes({ ...r, credits: a[0]?.credits ?? 0 });
}

async function approve(req: Request, b: J) {
  const user = await getUser(req, false);
  const id = int(b.output_id, 1, 1e12);
  const status = ["approved", "archived", "draft"].includes(b.status) ? b.status : "approved";
  const cur = (await sql`select id, listing_id, type, content, source, created_at from bookhomes.ai_outputs where id = ${id} and user_id = ${user.id}`)[0];
  if (!cur) throw new HttpError(404, "Draft not found");
  // optional customer edit before approving (text types only; qa_pack and guide feed the public profile as structured items)
  let finalText: string | null = null;
  if (status === "approved" && typeof b.edited_text === "string" && EDITABLE.includes(cur.type)) {
    const t = String(b.edited_text).replace(/\r/g, "").replace(/[\u2013\u2014]/g, "-").trim().slice(0, 20000);
    finalText = t.length >= 10 ? t : null;
  }
  const r = await sql`update bookhomes.ai_outputs set status = ${status}, approved_at = case when ${status} = 'approved' then now() else null end,
                        final_text = case when ${finalText}::text is not null then ${finalText}::text else final_text end,
                        edited = case when ${finalText}::text is not null then true else edited end, updated_at = now()
                      where id = ${id} and user_id = ${user.id} returning id, listing_id, type, status, content, final_text, edited, source, created_at`;
  const o = r[0];
  const l = await ownListing(user.id, o.listing_id).catch(() => null);
  if (l && (status === "approved" || status === "archived")) await recordDecision(user.id, o, l, status === "archived" ? "deleted" : o.edited && o.final_text ? "edited" : "approved");
  let score = null;
  if (o.type === "qa_pack" && l) score = await rescore(l);
  return jsonRes({ ok: true, output: { id: o.id, listing_id: o.listing_id, type: o.type, status: o.status, final_text: o.final_text, edited: o.edited }, score });
}

async function chat(req: Request, b: J) {
  const user = await getUser(req, false);
  const acct = await ensureAccount(user);
  const msg = str(b.message, 2000);
  if (!msg) throw new HttpError(400, "Type a question");
  const l = b.id ? await ownListing(user.id, b.id) : null;
  await rateLimit("ai_chat", user.id, isPro(acct) ? 60 : 5, 86400, isPro(acct) ? "You've asked a lot today. Please come back tomorrow." : "The free plan includes 5 questions a day. Upgrade to Pro for more.");
  const key = writerKey();
  if (!key) return jsonRes({ needs_setup: true, reply: "BookHomes AI chat switches on soon. Meanwhile, your score and top fixes above show what to do first." });
  const hist = await sql`select role, content from bookhomes.ai_chat_messages where user_id = ${user.id} and listing_id is not distinct from ${l?.id ?? null}
                          order by created_at desc limit 10`;
  const s = await aiSettings();
  const sys = chatSystem(l, l ? factsFor(l) : [], l ? (l.score_detail ?? scoreListing(l)) : null);
  let reply: string;
  try {
    const r = await claudeWrite(key, s.cheap_model, { system: sys, user: msg, max: 900 }, fetch, hist.reverse().map((h: J) => ({ role: h.role, content: h.content })));
    reply = tidy(r.text, 4000) || "Sorry, I couldn't answer that. Please try again.";
  } catch (e) {
    console.error("ai chat failed", (e as Error).message.slice(0, 200));
    throw new HttpError(502, "BookHomes AI could not answer just now. Please try again.");
  }
  await sql`insert into bookhomes.ai_chat_messages (user_id, listing_id, role, content) values (${user.id}, ${l?.id ?? null}, 'user', ${msg}), (${user.id}, ${l?.id ?? null}, 'assistant', ${reply})`;
  return jsonRes({ reply });
}

async function profile(req: Request, b: J) {
  const user = await getUser(req, false);
  const acct = await ensureAccount(user);
  const l = await ownListing(user.id, b.id);
  if (b.publish === false) {
    await sql`update bookhomes.ai_listings set profile_status = 'off', updated_at = now() where id = ${l.id}`;
  } else {
    if (!isPro(acct)) throw new HttpError(402, "The public AI profile page is part of Pro.", "NEED_PRO");
    if (b.confirm !== true) throw new HttpError(400, "Please confirm the details are accurate first.");
    if (!l.area || String(l.details?.description || "").length < 80) throw new HttpError(400, "Add the area and a description (80+ characters) before publishing.");
    let slug = l.profile_slug;
    if (!slug) {
      const base = slugFor(l.name, l.area);
      slug = base;
      for (let i = 2; (await sql`select 1 from bookhomes.ai_listings where profile_slug = ${slug}`).length; i++) slug = `${base}-${i}`;
    }
    await sql`update bookhomes.ai_listings set profile_slug = ${slug}, profile_status = 'live', profile_confirmed_at = now(), updated_at = now() where id = ${l.id}`;
  }
  const fresh = await ownListing(user.id, l.id);
  const score = await rescore(fresh);
  return jsonRes({ ok: true, profile_status: fresh.profile_status, url: fresh.profile_slug ? `${SITE}/ai/p/${fresh.profile_slug}` : null, score });
}

// ----------------------------------------------------------------------------- public
async function faqsFor(listingId: number) {
  const outs = await sql`select type, content from bookhomes.ai_outputs where listing_id = ${listingId} and status = 'approved' and type in ('qa_pack', 'guide') order by approved_at desc`;
  const faqs: { q: string; a: string }[] = [];
  const guides: J[] = [];
  for (const o of outs) {
    if (o.type === "qa_pack" && !faqs.length) for (const it of o.content.items || []) faqs.push({ q: it.q, a: it.a });
    if (o.type === "guide" && guides.length < 10) guides.push(o.content);
  }
  return { faqs: faqs.slice(0, 30), guides };
}
async function publicProfile(slug: string) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) throw new HttpError(404, "Not found");
  const r = await sql.unsafe(`select ${PUBLIC_COLS} from bookhomes.ai_listings where profile_slug = $1 and profile_status = 'live' and status = 'active' and profile_confirmed_at is not null`, [slug]);
  if (!r.length) throw new HttpError(404, "Not found");
  const l = r[0];
  const { faqs, guides } = await faqsFor(l.id);
  const d = l.details || {};
  const pub = { name: l.name, area: l.area, type: l.type, bedrooms: l.bedrooms, slug: l.profile_slug, updated_at: l.updated_at,
    description: d.description || "", special: d.special || "", max_guests: d.max_guests ?? null, amenities: d.amenities || [], house_rules: d.house_rules || "",
    check_in: d.check_in || "", check_out: d.check_out || "", best_for: (d.best_for || []).map((x: string) => AUDIENCE[x]).filter(Boolean),
    nearby: d.nearby || [], parking: d.parking || "", transport: d.transport || "", links: d.links || {} };
  return jsonRes({ profile: pub, faqs, guides, jsonld: profileJsonLd({ ...l, profile_slug: l.profile_slug }, faqs, SITE) }, 200, { "Cache-Control": "public, max-age=300" });
}
async function publicProfiles() {
  const r = await sql`select name, area, type, bedrooms, profile_slug, updated_at from bookhomes.ai_listings
                      where profile_status = 'live' and status = 'active' and profile_confirmed_at is not null order by profile_slug limit 5000`;
  return jsonRes({ profiles: r.map((x: J) => ({ slug: x.profile_slug, name: x.name, area: x.area, type: x.type, bedrooms: x.bedrooms, updated_at: x.updated_at })) },
    200, { "Cache-Control": "public, max-age=300" });
}

// ----------------------------------------------------------------------------- admin
async function adminList(req: Request) {
  await requireAdmin(req);
  const rows = await sql`select a.user_id, a.email, a.plan, a.pro_quantity, a.autopilot, a.credits, a.created_at,
      (select count(*)::int from bookhomes.ai_listings l where l.user_id = a.user_id and l.status = 'active') as listings,
      (select coalesce(-sum(delta), 0)::int from bookhomes.ai_credits_ledger c where c.user_id = a.user_id and c.reason like 'spend:%') as credits_spent,
      (select coalesce(sum(delta), 0)::int from bookhomes.ai_credits_ledger c where c.user_id = a.user_id and c.reason like 'refund:%') as credits_refunded,
      (select count(*)::int from bookhomes.ai_outputs o where o.user_id = a.user_id) as outputs,
      (select max(run_at) from bookhomes.ai_checks k where k.user_id = a.user_id) as last_check
    from bookhomes.ai_accounts a order by a.created_at desc limit 1000`;
  const mrr = (r: J) => (r.plan === "pro" ? PLANS.pro.price_pence * Number(r.pro_quantity || 0) : 0) + (r.autopilot ? PLANS.autopilot.price_pence : 0);
  const accounts = rows.map((r: J) => ({ ...r, credits_used: Math.max(0, r.credits_spent - r.credits_refunded), mrr_pence: mrr(r) }));
  return jsonRes({ accounts, totals: { accounts: accounts.length, pro: accounts.filter((a: J) => a.plan === "pro").length, autopilot: accounts.filter((a: J) => a.autopilot).length,
    mrr_pence: accounts.reduce((n: number, a: J) => n + a.mrr_pence, 0), credits_used: accounts.reduce((n: number, a: J) => n + a.credits_used, 0) }, config: await config() });
}

async function adminDataExport(req: Request, b: J) {
  await requireAdmin(req);
  const { lines, scanned } = await exportRows({ task_type: b.task_type ? str(b.task_type, 40) : undefined, provenance: Array.isArray(b.provenance) ? b.provenance.map(String) : undefined,
    since: b.since ? str(b.since, 30) : undefined, until: b.until ? str(b.until, 30) : undefined, area: b.area ? str(b.area, 60) : undefined,
    include_claude_outputs: b.include_claude_outputs === true, format: b.format === "raw" ? "raw" : "chat", limit: Number(b.limit) || undefined });
  const day = new Date().toISOString().slice(0, 10);
  return jsonRes({ count: lines.length, scanned, include_claude_outputs: b.include_claude_outputs === true, filename: `bookhomes-ai-${b.format === "raw" ? "raw" : "chat"}-${day}.jsonl`,
    jsonl: lines.join("\n") + (lines.length ? "\n" : "") });
}

Deno.serve(handle(async (req) => {
  const url = new URL(req.url);
  const b = req.method === "POST" ? await readBody(req, 30000) : {};
  const action = String(url.searchParams.get("action") || b.action || "");
  switch (action) {
    case "config": return jsonRes(await config());
    case "public_profile": return await publicProfile(String(url.searchParams.get("slug") || b.slug || ""));
    case "public_profiles": return await publicProfiles();
    case "me": return await me(req);
    case "import_link": return await importLink(req, b);
    case "add_listing": return await addListing(req, b);
    case "update_listing": return await updateListing(req, b);
    case "archive_listing": {
      const user = await getUser(req, false);
      const l = await ownListing(user.id, b.id);
      await sql`update bookhomes.ai_listings set status = 'archived', profile_status = 'off', updated_at = now() where id = ${l.id}`;
      return jsonRes({ ok: true });
    }
    case "listing": return await listingDetail(req, b);
    case "score": {
      const user = await getUser(req, false);
      return jsonRes({ score: await rescore(await ownListing(user.id, b.id)) });
    }
    case "run_check": return await runCheckAction(req, b);
    case "generate": return await generateAction(req, b);
    case "approve": return await approve(req, b);
    case "chat": return await chat(req, b);
    case "profile": return await profile(req, b);
    case "admin_list": return await adminList(req);
    case "admin_data_stats": await requireAdmin(req); return jsonRes(await dataStats());
    case "admin_data_export": return await adminDataExport(req, b);
    case "data_prefs": { const user = await getUser(req, false); await ensureAccount(user); return jsonRes({ ...(await dataPrefs(user.id)), notice_text: NOTICE_TEXT }); }
    case "data_notice_seen": { const user = await getUser(req, false); await ensureAccount(user); await noticeShown(user.id, String(b.source || "banner")); return jsonRes({ ok: true, notice_version: NOTICE_VERSION }); }
    case "data_set": {
      const user = await getUser(req, false);
      await ensureAccount(user);
      if (typeof b.use_data !== "boolean") throw new HttpError(400, "Choose on or off");
      await rateLimit("ai_data_set", user.id, 20, 3600);
      const r = await setUseData(user.id, b.use_data);
      return jsonRes({ ok: true, ...r, ...(await dataPrefs(user.id)) });
    }
    default: throw new HttpError(400, "Unknown action");
  }
}));
