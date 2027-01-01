// POST /functions/v1/bookhomes-seo   { action, ... }   SEO Boost (25 Nov 2026) and BookHomes Boost (29 Nov 2026). verify_jwt off: own auth per action.
// BookHomes Boost (docs/ai/BOOST.md): boost_packages, track (public); boost_status, boost_save, boost_research, boost_checkout,
//   boost_confirm, boost_results, boost_airbnb, boost_seen (host; admins with 2-step can view and edit any listing, buy only for their own).
//   Mini / Max are no longer sold (existing orders keep running).
//   public:  packages, public_pages (published pages for the site build, no auth, never addresses)
//   host:    host_status, host_order, host_checkout, host_confirm, host_edit_item, host_remove_item, host_remove_page, host_submit
//   admin:   admin_list, admin_order, admin_approve, admin_send_back, admin_edit_item, admin_remove_item, admin_remove_page,
//            admin_retry, admin_cancel, admin_settings, admin_publish_now     (admin email + 2-step, every change audit-logged)
//   worker:  work (pg_cron every 2 minutes, header x-cron-secret): Stripe reconcile, receipts, then one generation step at a time
// Packages: Mini (5 pages) and Max (30 pages), upgrade Mini -> Max pays the difference; at most 30 boost pages per listing.
// Payment: Stripe Checkout on the PLATFORM account (normal charge); bookhomes-stripe-webhook marks the order paid
// (metadata.bh_kind = seo_boost) and this worker double-checks open sessions. Claude: ANTHROPIC_API_KEY (else "needs_setup").
// Source: github.com/elidzialo/zermatt-lodge supabase/functions/bookhomes-seo (deployed pinned by commit).
import { adminClient, optionalEnv, siteUrl, stripeClient } from "../_shared/util.ts";
import { audit, getSetting, getUser, handle, HttpError, int, isAdminEmail, jsonRes, rateLimit, readBody, requireAdmin, returnBase, setSetting, sql, str, UUID_RE } from "../_shared/bh.ts";
import { sendLogged, sendToAdmins } from "../_shared/mailer.ts";
import { adminNotice } from "../_shared/bh_emails.ts";
import {
  AUDIENCES, autocomplete, buildFacts, checkEdit, claude, clean, costUsd, extractJson, type Fact, keywordSeeds, mergeSettings,
  planPrompt, type SeoSettings, topicSlug, validatePage, writePrompt,
} from "../_shared/bh_seo_core.ts";
import {
  airbnbPrompt, type AreaInfo, areaFacts, BATCH, BOOST_AUDIENCES, BOOST_PACKAGES, boostPlanPrompt, type BoostSettings, cleanSettings, dedupeKey,
  crossListingFilter, hitsExclude, isBoost, matchArea, MAX_POSTS_PER_LISTING, promptFact, publicPackages, toneLine, TONES, TRACK_CAPS, boostAdminSummary,
  refSource, summaryDue, summaryLines, summaryLiveCount, type SummaryPost, eventEnds, staleEventItems, MADE_WITH_AI_LINE, afterWriting, reviewTimedOut, REVIEW_WAIT_DAYS,
  aiCaps, costHold, spendToday, compareTotals, refreshEventAnswer, pauseRefusal, oldCheckoutStep, resumeShift, pauseEndsAt, pauseExpired, pausedDaysUsed, MAX_PAUSE_DAYS, offlineStep, pauseShiftEnd, listingLive, HOLDABLE,
  bookingCredit, STRIPE_SESSION_RE, failedNotice, MAX_ATTEMPTS, funnelCutoff, funnelDay, funnelIds, funnelSummary, offeredIds, type FunnelStep, writerOffCheckout, airbnbGate, AIRBNB_OFF_MSG, airbnbOut, AIRBNB_RETRY_MSG,
  waitingDigest, waitingDue, BLOCKS_NEW_BOOST, newBoostRefusal,
} from "../_shared/bh_boost_core.ts";
import { research } from "../_shared/bh_keywords.ts";
import { eventFacts, eventSuccessor } from "../_shared/bh_boost_playbook.ts";
import { gscConfig, gscDue, gscMerge, gscSnapshot, type GscSnapshot, listingQueries, postSearch } from "../_shared/bh_gsc.ts";

const ACTIVE = ["paid", "needs_setup", "researching", "planning", "writing", "host_review", "admin_review", "publishing", "published", "failed", "cost_hold"];
const money = (p: number) => "£" + (p / 100).toFixed(2).replace(/\.00$/, "");
async function settings(): Promise<SeoSettings> { return mergeSettings(await getSetting("seo_boost", {})); }
const bigint = (v: unknown) => int(v, 1, 1e12);

// ----------------------------------------------------------------------------- package maths per listing
async function listingState(listingId: number, s: SeoSettings) {
  const orders = await sql`select id, package, pages_target, price_pence, status from bookhomes.seo_orders
                            where listing_id = ${listingId} and status = any(${ACTIVE})`;
  const allocated = orders.reduce((n: number, o: { pages_target: number }) => n + o.pages_target, 0);
  const paidMini = orders.filter((o: { package: string }) => o.package === "mini").reduce((n: number, o: { price_pence: number }) => n + o.price_pence, 0);
  const hasMax = orders.some((o: { package: string }) => o.package !== "mini");
  const cap = s.max_pages_per_listing;
  const offers: { package: string; pages: number; price_pence: number; label: string }[] = [];
  // deno-lint-ignore no-explicit-any
  if ((s as any).legacy_sale !== true) return { allocated, cap, offers };  // Mini / Max retired 29 Nov 2026 (BookHomes Boost)
  if (allocated === 0) {
    offers.push({ package: "mini", pages: Math.min(s.mini.pages, cap), price_pence: s.mini.price_pence, label: "Mini" });
    offers.push({ package: "max", pages: Math.min(s.max.pages, cap), price_pence: s.max.price_pence, label: "Max" });
  } else if (!hasMax && paidMini > 0 && allocated < Math.min(s.max.pages, cap)) {
    offers.push({ package: "upgrade", pages: Math.min(s.max.pages, cap) - allocated, price_pence: Math.max(0, s.max.price_pence - paidMini), label: "Upgrade to Max" });
  }
  return { allocated, cap, offers };
}

// deno-lint-ignore no-explicit-any
function cleanAnswers(b: any) {
  const a = b && typeof b === "object" ? b : {};
  const nearby = (Array.isArray(a.nearby) ? a.nearby : []).slice(0, 12)
    .map((n: { name?: unknown; how?: unknown }) => ({ name: clean(n?.name, 100), how: clean(n?.how, 200) })).filter((n: { name: string }) => n.name);
  return {
    special: clean(a.special, 1200), nearby, guests: (Array.isArray(a.guests) ? a.guests : []).filter((x: string) => AUDIENCES[x]).slice(0, 10),
    parking: clean(a.parking, 500), checkin: clean(a.checkin, 600), rules: clean(a.rules, 800), transport: clean(a.transport, 600), extra: clean(a.extra, 1200),
  };
}

async function hostListing(userId: string, listingId: number) {
  const r = await sql`select l.id, l.title, l.slug, l.status, l.host_id, p.email from bookhomes.listings l join bookhomes.hosts h on h.id = l.host_id
                       join bookhomes.profiles p on p.user_id = h.user_id
                       where l.id = ${listingId} and h.user_id = ${userId} and l.deleted_at is null`;
  if (!r.length) throw new HttpError(404, "Listing not found");
  return r[0];
}
async function hostOrder(userId: string, orderId: unknown) {
  if (typeof orderId !== "string" || !UUID_RE.test(orderId)) throw new HttpError(400, "Invalid order");
  const r = await sql`select o.* from bookhomes.seo_orders o join bookhomes.hosts h on h.id = o.host_id where o.id = ${orderId} and h.user_id = ${userId}`;
  if (!r.length) throw new HttpError(404, "Order not found");
  return r[0];
}
async function orderPages(orderId: string, includeFactsFor: "host" | "admin") {
  const pages = await sql`select id, topic_slug, title, meta_description, intro, keyword, position, status, published_at from bookhomes.seo_pages
                           where order_id = ${orderId} order by position, id`;
  const items = await sql`select id, page_id, position, question, answer, keyword, fact_ids, on_listing, removed, edited_by_host from bookhomes.seo_items
                           where order_id = ${orderId} order by page_id, position, id`;
  const byPage = new Map<number, unknown[]>();
  for (const it of items) { const k = Number(it.page_id); if (!byPage.has(k)) byPage.set(k, []); byPage.get(k)!.push(it); }
  return pages.map((p: { id: number }) => ({ ...p, items: byPage.get(Number(p.id)) ?? [], _for: includeFactsFor }));
}
function publicOrder(o: Record<string, unknown>) {
  const { facts, keywords, plan, stripe_session_id: _s, stripe_payment_intent: _p, locked_until: _l, refund_id: _r, ...rest } = o;
  return { ...rest, facts: Array.isArray(facts) ? (facts as Fact[]).map((f) => ({ id: f.id, label: f.label, text: f.text })) : [],
    keyword_count: (keywords as { suggestions?: unknown[] } | null)?.suggestions?.length ?? 0 };
}

// ----------------------------------------------------------------------------- payments
// A session counts as settled when it is paid, or when a 100% promo code (e.g. FREEAI) made it free: amount_total 0 and
// payment_status 'no_payment_required' on a completed session. Both activate the order the same way.
// deno-lint-ignore no-explicit-any
function sessionSettled(sess: any): boolean {
  if (!sess) return false;
  return sess.payment_status === "paid" || (sess.payment_status === "no_payment_required" && sess.status === "complete");
}
// deno-lint-ignore no-explicit-any
async function sessionPromo(sess: any): Promise<{ promo_code: string | null; promo_id: string | null }> {
  // deno-lint-ignore no-explicit-any
  const d = (sess?.discounts || []).find((x: any) => x?.promotion_code);
  const id = d ? (typeof d.promotion_code === "string" ? d.promotion_code : d.promotion_code?.id ?? null) : null;
  let code = typeof sess?.metadata?.promo_code === "string" && sess.metadata.promo_code ? sess.metadata.promo_code : null;
  if (id && !code) { try { code = (await stripeClient().promotionCodes.retrieve(id)).code ?? null; } catch (_e) { /* keep the id */ } }
  return { promo_code: code, promo_id: id };
}
// deno-lint-ignore no-explicit-any
async function settlePaid(orderId: string, sessionOrId: any, piArg?: string | null): Promise<boolean> {
  const sess = typeof sessionOrId === "string" ? null : sessionOrId;
  const sessionId: string = sess ? sess.id : sessionOrId;
  const pi = sess ? (typeof sess.payment_intent === "string" ? sess.payment_intent : sess.payment_intent?.id ?? null) : (piArg ?? null);
  const pay = sess ? { amount_total: typeof sess.amount_total === "number" ? sess.amount_total : null, payment_status: sess.payment_status ?? null, ...(await sessionPromo(sess)) } : {};
  const r = await sql`update bookhomes.seo_orders set status = 'paid', paid_at = coalesce(paid_at, now()), stripe_payment_intent = coalesce(${pi}, stripe_payment_intent),
                       boost = case when ${sess !== null} then coalesce(boost, '{}'::jsonb) || jsonb_build_object('payment', ${sql.json(pay)}::jsonb) else boost end, updated_at = now()
                       where id = ${orderId} and stripe_session_id = ${sessionId} and status in ('checkout', 'expired') returning id`;
  if (r.length) {
    await audit(null, "seo_paid", "seo_order", orderId, { session: sessionId, ...pay });
    const o = (await sql`select o.listing_id, o.package, p.email from bookhomes.seo_orders o left join bookhomes.profiles p on p.user_id = o.user_id where o.id = ${orderId}`)[0];
    if (o && isBoost(o.package)) await funnel("paid", o.listing_id, o.email ? { email: o.email } : null);
  }
  return r.length > 0;
}

async function checkout(req: Request, b: Record<string, unknown>): Promise<Response> {
  const user = await getUser(req, false);
  const s = await settings();
  if (!s.enabled) throw new HttpError(409, "SEO Boost is paused right now.");
  // deno-lint-ignore no-explicit-any
  if ((s as any).legacy_sale !== true) throw new HttpError(409, "SEO Boost Mini and Max are no longer sold. Use Boost instead.");
  const listingId = bigint(b.listing_id);
  if (!listingId) throw new HttpError(400, "Choose a listing");
  const l = await hostListing(user.id, listingId);
  if (l.status !== "approved") throw new HttpError(409, "Your listing needs to be live before you can boost it.");
  const st = await listingState(listingId, s);
  const offer = st.offers.find((o) => o.package === b.package);
  if (!offer) throw new HttpError(409, st.allocated >= st.cap ? `This listing already has the most guide pages (${st.cap}).` : "That package is not available for this listing.");
  if (offer.price_pence < 30) throw new HttpError(409, "This package has no price set. Please contact Book Homes.");
  const answers = cleanAnswers(b.answers);
  if (!answers.special || answers.special.length < 30) throw new HttpError(400, "Tell us what makes your home special (a couple of sentences).");
  if (answers.nearby.length < 2) throw new HttpError(400, "Add at least 2 nearby places you know.");
  // close any unpaid checkout for this listing first, so two sessions can never both be paid
  const stripe = stripeClient();
  for (const o of await sql`select id, stripe_session_id from bookhomes.seo_orders where listing_id = ${listingId} and status = 'checkout'`) {
    try { if (o.stripe_session_id) await stripe.checkout.sessions.expire(o.stripe_session_id); }
    catch (_e) {
      const sess = o.stripe_session_id ? await stripe.checkout.sessions.retrieve(o.stripe_session_id).catch(() => null) : null;
      if (sessionSettled(sess)) { await settlePaid(o.id, sess); throw new HttpError(409, "A payment for this listing has just gone through. Refresh the page."); }
    }
    await sql`update bookhomes.seo_orders set status = 'expired', updated_at = now() where id = ${o.id} and status = 'checkout'`;
  }
  const order = (await sql`insert into bookhomes.seo_orders (listing_id, host_id, user_id, package, pages_target, price_pence, answers, model)
                           values (${listingId}, ${l.host_id}, ${user.id}, ${offer.package}, ${offer.pages}, ${offer.price_pence}, ${sql.json(answers)}, ${s.model})
                           returning id`)[0];
  const base = returnBase(req);
  const name = `SEO Boost ${offer.label} (${offer.pages} guide pages) - ${String(l.title).slice(0, 80)}`;
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ quantity: 1, price_data: { currency: "gbp", unit_amount: offer.price_pence, product_data: { name, description: "Q&A guide pages written for your home and area. Rankings are not guaranteed." } } }],
      customer_email: user.email,
      metadata: { bh_kind: "seo_boost", seo_order_id: order.id, listing_id: String(listingId) },
      payment_intent_data: { metadata: { bh_kind: "seo_boost", seo_order_id: order.id }, description: name },
      success_url: `${base}/host/?seo=paid&order=${order.id}`,
      cancel_url: `${base}/host/?seo=cancelled&order=${order.id}`,
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    }, { idempotencyKey: `bh-seo-${order.id}` });
    await sql`update bookhomes.seo_orders set stripe_session_id = ${session.id}, updated_at = now() where id = ${order.id}`;
    await audit(user, "seo_checkout", "seo_order", order.id, { listing_id: listingId, package: offer.package, price_pence: offer.price_pence });
    return jsonRes({ url: session.url, order_id: order.id });
  } catch (e) {
    await sql`update bookhomes.seo_orders set status = 'expired', last_error = 'stripe_error', updated_at = now() where id = ${order.id}`;
    console.error("seo checkout failed", (e as Error).message);
    throw new HttpError(502, "The payment page could not be opened. You have not been charged. Please try again.");
  }
}

async function confirm(req: Request, b: Record<string, unknown>): Promise<Response> {
  const user = await getUser(req, false);
  const o = await hostOrder(user.id, b.order_id);
  if (o.status === "checkout" && o.stripe_session_id) {
    const sess = await stripeClient().checkout.sessions.retrieve(o.stripe_session_id);
    if (sessionSettled(sess)) await settlePaid(o.id, sess);
  }
  const r = await sql`select status from bookhomes.seo_orders where id = ${o.id}`;
  return jsonRes({ status: r[0].status });
}

// ----------------------------------------------------------------------------- edits (host before approval, admin any time)
async function editItem(itemId: number | null, q: unknown, a: unknown, scope: { userId?: string; admin?: boolean }) {
  if (!itemId) throw new HttpError(400, "Invalid item");
  const r = await sql`select i.id, i.order_id, o.status, o.facts, h.user_id from bookhomes.seo_items i join bookhomes.seo_orders o on o.id = i.order_id
                       join bookhomes.hosts h on h.id = o.host_id where i.id = ${itemId}`;
  if (!r.length || (!scope.admin && r[0].user_id !== scope.userId)) throw new HttpError(404, "Not found");
  if (!scope.admin && r[0].status !== "host_review") throw new HttpError(409, "These pages are with Book Homes now, so they can't be changed here.");
  const question = clean(q, 190), answer = clean(a, 1900);
  const why = checkEdit(question, answer, (r[0].facts || []) as Fact[]);
  if (why) throw new HttpError(400, `This can't be published: ${why}.`);
  await sql`update bookhomes.seo_items set question = ${question}, answer = ${answer}, edited_by_host = ${!scope.admin}, updated_at = now() where id = ${itemId}`;
  return r[0].order_id as string;
}
async function removeItem(itemId: number | null, removed: boolean, scope: { userId?: string; admin?: boolean }) {
  if (!itemId) throw new HttpError(400, "Invalid item");
  const r = await sql`select i.order_id, o.status, h.user_id from bookhomes.seo_items i join bookhomes.seo_orders o on o.id = i.order_id
                       join bookhomes.hosts h on h.id = o.host_id where i.id = ${itemId}`;
  if (!r.length || (!scope.admin && r[0].user_id !== scope.userId)) throw new HttpError(404, "Not found");
  if (!scope.admin && r[0].status !== "host_review") throw new HttpError(409, "These pages are with Book Homes now, so they can't be changed here.");
  await sql`update bookhomes.seo_items set removed = ${removed}, updated_at = now() where id = ${itemId}`;
  return r[0].order_id as string;
}
async function removePage(pageId: number | null, removed: boolean, scope: { userId?: string; admin?: boolean }) {
  if (!pageId) throw new HttpError(400, "Invalid page");
  const r = await sql`select p.order_id, p.status as pstatus, o.status, o.package, h.user_id from bookhomes.seo_pages p join bookhomes.seo_orders o on o.id = p.order_id
                       join bookhomes.hosts h on h.id = o.host_id where p.id = ${pageId}`;
  if (!r.length || (!scope.admin && r[0].user_id !== scope.userId)) throw new HttpError(404, "Not found");
  if (!scope.admin && r[0].status !== "host_review" && !(isBoost(r[0].package) && removed)) throw new HttpError(409, "These pages are with Book Homes now, so they can't be changed here.");
  const next = removed ? (r[0].pstatus === "published" ? "unpublished" : "removed") : (r[0].pstatus === "unpublished" ? "published" : r[0].pstatus === "queued" || r[0].status === "publishing" ? "queued" : "draft");
  await sql`update bookhomes.seo_pages set status = ${next}, published_at = case when ${next} = 'published' then coalesce(published_at, now()) else published_at end, updated_at = now() where id = ${pageId}`;
  return r[0].order_id as string;
}

// ----------------------------------------------------------------------------- worker
async function hostEmail(orderId: string): Promise<{ email: string; name: string; title: string; slug: string } | null> {
  const r = await sql`select p.email, coalesce(p.name, '') as name, l.title, l.slug from bookhomes.seo_orders o join bookhomes.listings l on l.id = o.listing_id
                       join bookhomes.hosts h on h.id = o.host_id join bookhomes.profiles p on p.user_id = h.user_id where o.id = ${orderId}`;
  return r[0] ?? null;
}
// deno-lint-ignore no-explicit-any
async function sendReceipt(o: { id: string; package: string; pages_target: number; price_pence: number; paid_at: string; boost?: any }) {
  const h = await hostEmail(o.id);
  if (!h?.email) return;
  const bp = BOOST_PACKAGES[o.package];
  const label = bp ? bp.label : o.package === "mini" ? "SEO Boost Mini" : o.package === "max" ? "SEO Boost Max" : "SEO Boost upgrade to Max";
  const email = adminNotice(`Your ${bp ? "Boost" : "SEO Boost"} receipt - ${h.title}`.slice(0, 120), [
    ...(() => {
      const pay = o.boost?.payment ?? {}, paid = typeof pay.amount_total === "number" ? pay.amount_total : o.price_pence;
      const on = new Date(o.paid_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      const hi = `Thanks${h.name ? " " + h.name.split(" ")[0] : ""}.`, what = `${label} (${o.pages_target} ${bp ? "posts" : "guide pages"}) for ${h.title}`;
      return paid === 0
        ? [`${hi} Your ${what} is confirmed${pay.promo_code ? ` with code ${pay.promo_code}` : ""}. There is nothing to pay.`, `Order reference: ${o.id.slice(0, 8).toUpperCase()}. Confirmed on ${on}.`]
        : [`${hi} We have received your payment of ${money(paid)} for ${what}.`, `Order reference: ${o.id.slice(0, 8).toUpperCase()}. Paid on ${on}. Stripe sends a separate card receipt.`];
    })(),
    bp ? `We research what guests search for, then write guide and Q&A posts from your facts. Book Homes checks them, then about one goes live each day over ${bp.days} days.`
      : "We research what guests search for in your area and write question-and-answer pages from the facts you gave us. You will get an email to check them before anything goes live, usually within a day.",
    "Rankings are not guaranteed: search engines decide what they show.",
  ], siteUrl(), "/host/");
  await sendLogged(adminClient(), { toRole: "guest", to: h.email, template: "bh_seo_receipt", email });
}

async function reconcile() {
  const open = await sql`select id, stripe_session_id, created_at from bookhomes.seo_orders where status = 'checkout' and stripe_session_id is not null
                          and created_at < now() - interval '2 minutes' order by created_at limit 3`;
  if (!open.length) return;
  const stripe = stripeClient();
  for (const o of open) {
    try {
      const sess = await stripe.checkout.sessions.retrieve(o.stripe_session_id);
      if (sessionSettled(sess)) await settlePaid(o.id, sess);
      else if (sess.status === "expired") await sql`update bookhomes.seo_orders set status = 'expired', updated_at = now() where id = ${o.id} and status = 'checkout'`;
    } catch (e) { console.error("seo reconcile", o.id, (e as Error).message); }
  }
}

// deno-lint-ignore no-explicit-any
async function addUsage(orderId: string, u: { input_tokens: number; output_tokens: number }, s: SeoSettings) {
  await sql`update bookhomes.seo_orders set tokens_in = tokens_in + ${u.input_tokens}, tokens_out = tokens_out + ${u.output_tokens},
              cost_usd = cost_usd + ${costUsd(u, s)}, updated_at = now() where id = ${orderId}`;
  await addSpend(costUsd(u, s));
}
// Daily AI spend across all orders (settings row boost_ai_spend = { day, usd, told }); one atomic upsert per call.
async function addSpend(usd: number) {
  if (!(usd > 0)) return;
  const day = new Date().toISOString().slice(0, 10);
  await sql`insert into bookhomes.settings (key, value, updated_by) values ('boost_ai_spend', ${sql.json({ day, usd })}, 'worker')
            on conflict (key) do update set value = case when bookhomes.settings.value->>'day' = ${day}
              then jsonb_set(bookhomes.settings.value, '{usd}', to_jsonb(coalesce((bookhomes.settings.value->>'usd')::numeric, 0) + ${usd}))
              else ${sql.json({ day, usd })} end, updated_at = now()`;
}
// Before an AI step: stop when the order used its allowance (status cost_hold, admins told once, Resume in Admin adds
// the same allowance again) or when today's total is used up (nothing changes, admins told once a day, retried tomorrow).
async function aiGuard(o: Row, s: SeoSettings): Promise<"order" | "day" | null> {
  const caps = aiCaps(s as unknown as Record<string, unknown>);
  const led = await getSetting("boost_ai_spend", null) as { day?: string; usd?: number; told?: string } | null;
  const hold = costHold(o, spendToday(led), caps);
  if (hold === "order") {
    const r = await sql`update bookhomes.seo_orders set status = 'cost_hold', last_error = ${`AI cost cap reached ($${(+o.cost_usd).toFixed(2)}). Check the posts, then Resume to allow the same again.`},
                        updated_at = now() where id = ${o.id} and status = ${o.status} returning id`;
    if (r.length) {
      await audit(null, "boost_cost_hold", "seo_order", o.id, { cost_usd: +o.cost_usd, status: o.status });
      await sendToAdmins(adminClient(), "bh_seo_cost_hold", adminNotice("Boost order paused: AI cost cap", [`An order has used its AI allowance ($${(+o.cost_usd).toFixed(2)}) and is paused. Open Admin > SEO Boost, check it, then press Resume.`], siteUrl(), "/admin/"));
    }
  } else if (hold === "day" && led?.told !== led?.day) {
    await sql`update bookhomes.settings set value = value || jsonb_build_object('told', value->>'day') where key = 'boost_ai_spend' and coalesce(value->>'told', '') <> coalesce(value->>'day', '')`;
    await sendToAdmins(adminClient(), "bh_seo_cost_day", adminNotice("Boost writing paused for today: daily AI cap", [`Today's AI spend reached $${spendToday(led).toFixed(2)} (cap $${caps.daily}). Writing carries on tomorrow. Change ai_daily_usd in the seo_boost setting to raise it.`], siteUrl(), "/admin/"));
  }
  return hold;
}

// deno-lint-ignore no-explicit-any
async function step(o: any, s: SeoSettings, key: string | undefined): Promise<string> {
  const bst = await boostStep(o, s, key);
  if (bst !== null) return bst;
  const l = (await sql`select * from bookhomes.listings where id = ${o.listing_id}`)[0];
  if (!l) throw new Error("listing missing");
  if (o.status === "paid" || o.status === "needs_setup") {
    if (!key) {
      if (o.status !== "needs_setup") {
        await sql`update bookhomes.seo_orders set status = 'needs_setup', last_error = 'ANTHROPIC_API_KEY is not set', updated_at = now() where id = ${o.id}`;
        await sendToAdmins(adminClient(), "bh_seo_needs_setup", adminNotice("SEO Boost order waiting: AI key missing", [`A paid SEO Boost order for ${l.title} is waiting because the ANTHROPIC_API_KEY secret is not set in Supabase.`], siteUrl(), "/admin/"));
      }
      return "needs_setup";
    }
    const facts = buildFacts(l, o.answers);
    await sql`update bookhomes.seo_orders set status = 'researching', facts = ${sql.json(facts)}, last_error = null, updated_at = now() where id = ${o.id}`;
    return "facts";
  }
  if (o.status === "researching") {
    const seeds = keywordSeeds(l, o.answers, o.pages_target > 10 ? 24 : 14);
    const ks = await autocomplete(seeds);
    await sql`update bookhomes.seo_orders set keywords = ${sql.json(ks)}, keyword_source = ${ks.source}, status = 'planning', updated_at = now() where id = ${o.id}`;
    return "research";
  }
  if (!key) { await sql`update bookhomes.seo_orders set status = 'needs_setup', last_error = 'ANTHROPIC_API_KEY is not set', updated_at = now() where id = ${o.id}`; return "needs_setup"; }
  const facts = (o.facts || []) as Fact[];
  if (o.status === "planning") {
    const existing = (await sql`select title from bookhomes.seo_pages where listing_id = ${o.listing_id} and status <> 'removed'`).map((r: { title: string }) => r.title);
    const kw = (o.keywords?.suggestions || []).map((x: { q: string }) => x.q);
    const llmKw = o.keyword_source === "llm";
    const p = planPrompt({ listingTitle: l.title, area: l.area || l.city, city: l.city || l.area, type: l.property_type || "home", facts, keywords: kw, existing, pages: o.pages_target, llmKeywords: llmKw });
    const r = await claude(key, s.model, p.system, p.user, Math.min(12000, 1200 + o.pages_target * 450));
    await addUsage(o.id, r.usage, s);
    // deno-lint-ignore no-explicit-any
    const plan: any = extractJson(r.text);
    const pages = (Array.isArray(plan.pages) ? plan.pages : []).filter((pg: { questions?: unknown[] }) => Array.isArray(pg.questions) && pg.questions.length >= 3).slice(0, o.pages_target);
    if (!pages.length) throw new Error("plan had no usable pages");
    const keywords = llmKw ? { ...(o.keywords || {}), questions: (plan.candidate_queries || []).slice(0, 80).map((q: string) => clean(q, 120)) } : o.keywords;
    await sql`update bookhomes.seo_orders set plan = ${sql.json({ pages })}, keywords = ${sql.json(keywords)}, status = 'writing', step_index = 0, updated_at = now() where id = ${o.id}`;
    return "plan";
  }
  if (o.status === "writing") {
    const pages = o.plan?.pages || [];
    const i = o.step_index as number;
    if (i < pages.length) {
      const pg = pages[i];
      const p = writePrompt({ listingTitle: l.title, area: l.area || l.city, city: l.city || l.area, facts, page: pg });
      const r = await claude(key, s.model, p.system, p.user, 3500);
      await addUsage(o.id, r.usage, s);
      const v = validatePage(extractJson(r.text), facts);
      if (v.items.length >= 3 && v.title) {
        const taken = new Set<string>((await sql`select topic_slug from bookhomes.seo_pages where listing_id = ${o.listing_id}`).map((x: { topic_slug: string }) => x.topic_slug));
        const slug = topicSlug(pg.slug || v.title, taken);
        const faqQs = new Set((pg.questions || []).filter((q: { faq?: boolean }) => q.faq).map((q: { q: string }) => clean(q.q, 190).toLowerCase()));
        await sql.begin(async (tx: typeof sql) => {
          const page = (await tx`insert into bookhomes.seo_pages (order_id, listing_id, topic_slug, title, meta_description, intro, keyword, position)
                                 values (${o.id}, ${o.listing_id}, ${slug}, ${v.title}, ${v.meta || null}, ${v.intro || null}, ${clean(pg.keyword, 120) || null}, ${i}) returning id`)[0];
          let n = 0;
          for (const it of v.items) {
            await tx`insert into bookhomes.seo_items (page_id, order_id, position, question, answer, keyword, fact_ids, on_listing)
                     values (${page.id}, ${o.id}, ${n++}, ${it.q}, ${it.a}, ${clean(pg.keyword, 120) || null}, ${it.facts}, ${faqQs.has(it.q.toLowerCase()) || n === 1 && i < 4})`;
          }
        });
      }
      if (v.dropped.length) await audit(null, "seo_dropped", "seo_order", o.id, { page: pg.title, dropped: v.dropped });
      await sql`update bookhomes.seo_orders set step_index = step_index + 1, attempts = 0, updated_at = now() where id = ${o.id}`;
      return "page";
    }
    const made = (await sql`select count(*)::int as n from bookhomes.seo_pages where order_id = ${o.id}`)[0].n;
    if (!made) throw new Error("no page passed the checks");
    await sql`update bookhomes.seo_orders set status = 'host_review', updated_at = now() where id = ${o.id}`;
    const h = await hostEmail(o.id);
    if (h?.email) await sendLogged(adminClient(), { toRole: "guest", to: h.email, template: "bh_seo_ready", email: adminNotice(`Your guide pages are ready to check - ${h.title}`.slice(0, 120), [
      `We have written ${made} guide page${made === 1 ? "" : "s"} for ${h.title}${made < o.pages_target ? ` (${o.pages_target} were ordered: we only keep pages we can back with your facts, and Book Homes will be in touch about the rest)` : ""}.`,
      "Please read them, change or remove anything, then press Send for approval. Nothing goes live until you and Book Homes have checked it.",
    ], siteUrl(), `/host/#seo=${o.id}`) });
    return "done";
  }
  return "idle";
}

// deno-lint-ignore no-explicit-any
async function notifyFailed(o: any, msg: string, attempts: unknown) {
  const l = (await sql`select title from bookhomes.listings where id = ${o.listing_id}`)[0];
  const n = failedNotice({ title: l?.title, status: o.status, error: msg, attempts, boost: isBoost(o.package) });
  await audit(null, "seo_order_failed", "seo_order", o.id, { status: o.status, attempts: Number(attempts) || MAX_ATTEMPTS });
  await sendToAdmins(adminClient(), "bh_seo_failed", adminNotice(n.subject, n.lines, siteUrl(), "/admin/"));
}

// Search Console, read only (BOOST.md "Search Console"): once a UTC day, only when GSC_SERVICE_ACCOUNT_JSON is set.
// A failed try still stamps the day (gscMerge keeps the last good numbers), so a bad key is not retried every 2 minutes.
async function gscRefresh() {
  const cfg = gscConfig(optionalEnv);
  if (!cfg) return;
  const now = new Date();
  const old = await getSetting<Partial<GscSnapshot> | null>("boost_gsc", null);
  if (!gscDue(old, now)) return;
  const snap = gscMerge(old, await gscSnapshot(cfg, now));
  await setSetting("boost_gsc", snap, null);
  if (snap.error) console.error("gsc refresh", snap.error);
}

// Daily digest to admins of paid orders still waiting for Book Homes (waitingDigest in core). The day is claimed with one
// conditional upsert on settings boost_waiting_told before sending, so overlapping worker runs send it once.
// Off switch: bookhomes.settings key boost_waiting_emails = false.
async function waitingDigestSend() {
  const day = waitingDue((await getSetting<{ day?: string } | null>("boost_waiting_told", null))?.day);
  if (!day) return;
  if ((await getSetting("boost_waiting_emails", true)) === false) return;
  const rows = await sql`select o.status, o.updated_at, o.package, o.paid_at, o.boost->>'offline_at' as offline_at, l.title
                         from bookhomes.seo_orders o left join bookhomes.listings l on l.id = o.listing_id
                         where o.paid_at is not null and (o.status in ('paid', 'needs_setup', 'admin_review', 'cost_hold', 'failed')
                           or coalesce(o.boost->>'offline_at', '') <> '') and o.status not in ('cancelled', 'refunded', 'expired')
                         order by o.updated_at limit 200`;
  const d = waitingDigest(rows.map((r: Row) => ({ ...r, updated_at: r.updated_at && new Date(r.updated_at).toISOString(), paid_at: r.paid_at && new Date(r.paid_at).toISOString() })));
  const claimed = await sql`insert into bookhomes.settings as t (key, value, updated_at) values ('boost_waiting_told', ${sql.json({ day, count: d?.count ?? 0 })}, now())
                            on conflict (key) do update set value = excluded.value, updated_at = now()
                            where coalesce(t.value->>'day', '') <> ${day} returning key`;
  if (!claimed.length || !d) return;
  await audit(null, "boost_waiting_digest", "settings", "boost_waiting_told", { count: d.count });
  await sendToAdmins(adminClient(), "bh_seo_waiting", adminNotice(d.subject, d.lines, siteUrl(), "/admin/"));
}

async function work(req: Request): Promise<Response> {
  const given = req.headers.get("x-cron-secret") ?? "";
  const row = await sql`select value #>> '{}' as v from bookhomes.settings where key = 'cron_secret'`;
  if (!row.length || !given || given !== row[0].v) throw new HttpError(401, "Not allowed");
  const t0 = Date.now(), done: string[] = [];
  await reconcile();
  await boostOfflineHolds().catch((e) => console.error("boost offline holds", (e as Error).message));
  await boostNextBatch().catch((e) => console.error("boost next batch", (e as Error).message));
  await boostSummaries().catch((e) => console.error("boost summaries", (e as Error).message));
  await boostReviewTimeouts().catch((e) => console.error("boost review timeouts", (e as Error).message));
  await boostPauseTimeouts().catch((e) => console.error("boost pause timeouts", (e as Error).message));
  await gscRefresh().catch((e) => console.error("gsc refresh", (e as Error).message));
  await waitingDigestSend().catch((e) => console.error("waiting digest", (e as Error).message));
  for (const o of await sql`select id, package, pages_target, price_pence, paid_at, boost from bookhomes.seo_orders where paid_at is not null and receipt_sent_at is null limit 5`) {
    await sql`update bookhomes.seo_orders set receipt_sent_at = now() where id = ${o.id}`;
    await sendReceipt(o);
  }
  const s = await settings();
  const key = optionalEnv("ANTHROPIC_API_KEY");
  while (Date.now() - t0 < 85000) {
    const o = (await sql`update bookhomes.seo_orders set locked_until = now() + interval '3 minutes'
                          where id = (select id from bookhomes.seo_orders
                                       where status = any(${key ? ["paid", "needs_setup", "researching", "planning", "writing"] : ["paid"]})
                                         and coalesce(boost->>'offline_at', '') = ''
                                         and (locked_until is null or locked_until < now()) order by paid_at limit 1 for update skip locked)
                          returning *`)[0];
    if (!o) break;
    if (key && ["planning", "writing"].includes(o.status)) {
      const hold = await aiGuard(o, s).catch((e) => { console.error("ai guard", (e as Error).message); return null; });
      if (hold) { await sql`update bookhomes.seo_orders set locked_until = null where id = ${o.id}`; done.push("cost_" + hold); break; }
    }
    try { done.push(await step(o, s, key)); }
    catch (e) {
      const msg = (e as Error).message.slice(0, 500);
      console.error("seo step failed", o.id, o.status, msg);
      const r = await sql`update bookhomes.seo_orders set attempts = attempts + 1, last_error = ${msg},
                  status = case when attempts + 1 >= ${MAX_ATTEMPTS} then 'failed' else status end, updated_at = now()
                  where id = ${o.id} returning status, attempts`;
      // Only the step that turns it into `failed` tells admins (the worker never picks failed orders, so once only).
      if (r[0]?.status === "failed") await notifyFailed(o, msg, r[0].attempts).catch((e2) => console.error("failed notice", (e2 as Error).message));
      done.push("error");
    } finally {
      await sql`update bookhomes.seo_orders set locked_until = null where id = ${o.id}`;
    }
    if (done[done.length - 1] === "needs_setup" || done[done.length - 1] === "error") break;
  }
  return jsonRes({ ok: true, steps: done, ms: Date.now() - t0 });
}

// ----------------------------------------------------------------------------- public
async function publicPages(): Promise<Response> {
  const pages = await sql`select p.id, p.order_id, o.package, p.topic_slug, p.title, p.meta_description, p.intro, p.keyword, p.position, p.published_at, l.slug as listing_slug, l.id as listing_id, l.title as listing_title, l.area, l.city,
                                  l.bedrooms as listing_bedrooms, l.property_type as listing_property_type, ph.url as listing_photo, ph.caption as listing_photo_caption
                           from bookhomes.seo_pages p join bookhomes.listings l on l.id = p.listing_id join bookhomes.seo_orders o on o.id = p.order_id
                           left join lateral (select url, caption from bookhomes.listing_photos where listing_id = l.id and url is not null order by sort nulls last, id limit 1) ph on true
                           where p.status = 'published' and l.status = 'approved' and l.deleted_at is null and o.status in ('publishing', 'published')
                           order by l.id, p.published_at, p.position`;
  const ids = pages.map((p: { id: number }) => p.id);
  const items = ids.length ? await sql`select page_id, question, answer, on_listing, fact_ids from bookhomes.seo_items where page_id = any(${ids}) and not removed order by page_id, position, id` : [];
  // Event dates per order (facts F900+), so answers about events that have ended are not served with stale dates.
  const orderIds = [...new Set(pages.map((p: { order_id: string }) => p.order_id))];
  const ends = new Map<string, Record<string, string>>();
  if (orderIds.length) for (const o of await sql`select id, facts from bookhomes.seo_orders where id = any(${orderIds})`) ends.set(String(o.id), eventEnds(o.facts as Fact[]));
  const by = new Map<number, Row[]>();
  for (const it of items) { const k = Number(it.page_id); if (!by.has(k)) by.set(k, []); by.get(k)!.push(it); }
  const now = Date.now();
  const out = pages.map((p: Row) => {
    const its = by.get(Number(p.id)) ?? [];
    const st = staleEventItems(its, ends.get(String(p.order_id)) ?? {}, now);
    const { order_id: _o, package: pkg, ...rest } = p;
    return { ...rest, boost: isBoost(pkg), ...(st.noindex ? { noindex: true } : {}),
      items: its.filter((_: Row, i: number) => st.keep[i]).map((it: Row) => ({ q: it.question, a: it.answer, on_listing: it.on_listing })) };
  }).filter((p: { items: unknown[] }) => p.items.length);
  return jsonRes({ pages: out, made_with_ai: MADE_WITH_AI_LINE }, 200, { "Cache-Control": "public, max-age=300" });
}

// Event staleness per page (same rule as public_pages): answers citing an ended event, and whether the page is out of search.
async function eventState(pages: { id: unknown; order_id: unknown }[]): Promise<Map<number, { stale: number; total: number; noindex: boolean }>> {
  const out = new Map<number, { stale: number; total: number; noindex: boolean }>();
  if (!pages.length) return out;
  const ids = pages.map((p) => Number(p.id)), orderIds = [...new Set(pages.map((p) => String(p.order_id)))];
  const ends = new Map<string, Record<string, string>>();
  for (const o of await sql`select id, facts from bookhomes.seo_orders where id = any(${orderIds})`) ends.set(String(o.id), eventEnds(o.facts as Fact[]));
  if (![...ends.values()].some((e) => Object.keys(e).length)) return out;
  const by = new Map<number, Row[]>();
  for (const it of await sql`select page_id, fact_ids from bookhomes.seo_items where page_id = any(${ids}) and not removed order by page_id, position, id`) {
    const k = Number(it.page_id); if (!by.has(k)) by.set(k, []); by.get(k)!.push(it);
  }
  const now = Date.now();
  for (const p of pages) {
    const its = by.get(Number(p.id)) ?? [];
    const st = staleEventItems(its, ends.get(String(p.order_id)) ?? {}, now);
    if (st.stale) out.set(Number(p.id), { stale: st.stale, total: its.length, noindex: st.noindex });
  }
  return out;
}

// Event refresh (admin only): answers on live Boost posts that cite an event which has ended, when the playbook has the
// next verified edition. `proposed` is a clean date swap (refreshEventAnswer) or null (admin writes it). Nothing changes
// until an admin applies it; the order then gets the new event fact and the answer cites it, so the post is back in full.
type RefreshRow = { item_id: number; page_id: number; order_id: string; page_title: string; listing_title: string; question: string; answer: string;
  proposed: string | null; old_ids: string[]; facts: { id: string; label: string; text: string }[]; old_text: string };
async function eventRefreshList(itemId?: number): Promise<RefreshRow[]> {
  const its = await sql`select i.id, i.page_id, i.order_id, i.question, i.answer, i.fact_ids, p.title as page_title, l.title as listing_title, o.facts
                        from bookhomes.seo_items i join bookhomes.seo_pages p on p.id = i.page_id join bookhomes.seo_orders o on o.id = i.order_id
                        join bookhomes.listings l on l.id = o.listing_id
                        where not i.removed and p.status = 'published' and o.package in ('boost30', 'boost90') and o.status in ('publishing', 'published')
                          and exists (select 1 from unnest(i.fact_ids) f where f ~ '^F9[0-9][0-9]$') ${itemId ? sql`and i.id = ${itemId}` : sql``}
                        order by i.order_id, i.page_id, i.position, i.id limit 500`;
  const now = new Date(), out: RefreshRow[] = [];
  for (const it of its) {
    const facts = (it.facts || []) as Fact[], ends = eventEnds(facts);
    const st = staleEventItems([it], ends, now.getTime());
    if (st.keep[0]) continue;
    const old_ids = (it.fact_ids as string[]).filter((id) => ends[id] && staleEventItems([{ fact_ids: [id] }], ends, now.getTime()).stale);
    let answer: string | null = String(it.answer), old_text = "", missing = false;
    const add: { id: string; label: string; text: string }[] = [];
    for (const id of old_ids) {
      const f = facts.find((x) => x.id === id), nx = f ? eventSuccessor(f.text, now) : null;
      if (!f || !nx) { missing = true; break; }
      old_text = f.text;
      add.push({ id, label: nx.label, text: nx.text });
      answer = answer === null ? null : refreshEventAnswer(answer, f.text, nx.text);
    }
    if (missing || !add.length) continue; // no verified next edition yet
    out.push({ item_id: Number(it.id), page_id: Number(it.page_id), order_id: String(it.order_id), page_title: it.page_title, listing_title: it.listing_title,
      question: it.question, answer: it.answer, proposed: answer, old_ids, facts: add, old_text });
  }
  return out;
}
async function eventRefreshApply(itemId: number | null, text: unknown): Promise<{ order_id: string; fact_ids: string[] }> {
  if (!itemId) throw new HttpError(400, "Invalid item");
  const r = (await eventRefreshList(itemId))[0];
  if (!r) throw new HttpError(409, "Nothing to refresh for this answer (already done, or no verified next date yet).");
  const answer = text == null || text === "" ? r.proposed : clean(text, 1900);
  if (!answer) throw new HttpError(400, "Write the new answer with the new dates first.");
  return await sql.begin(async (tx: typeof sql) => {
    const o = (await tx`select facts from bookhomes.seo_orders where id = ${r.order_id} for update`)[0];
    const facts = [...((o?.facts || []) as Fact[])];
    const map = new Map<string, string>();
    for (const nf of r.facts) {
      const have = facts.find((f) => f.text === nf.text);
      if (have) { map.set(nf.id, have.id); continue; }
      const used = facts.map((f) => /^F(\d+)$/.exec(f.id)).filter(Boolean).map((m) => Number(m![1])).filter((n) => n >= 900);
      const id = "F" + (Math.max(899, ...used) + 1);
      facts.push({ id, label: nf.label, text: nf.text, source: "area" });
      map.set(nf.id, id);
    }
    const why = checkEdit(r.question, answer, facts);
    if (why) throw new HttpError(400, `This can't be published: ${why}.`);
    const cur = (await tx`select fact_ids from bookhomes.seo_items where id = ${itemId} for update`)[0];
    const next = [...new Set(((cur?.fact_ids || []) as string[]).map((id) => map.get(id) ?? id))];
    await tx`update bookhomes.seo_orders set facts = ${tx.json(facts)}, updated_at = now() where id = ${r.order_id}`;
    await tx`update bookhomes.seo_items set answer = ${answer}, fact_ids = ${next}, updated_at = now() where id = ${itemId}`;
    return { order_id: r.order_id, fact_ids: next };
  });
}

// ============================================================================= BookHomes Boost (29 Nov 2026, docs/ai/BOOST.md)
// Host:  boost_status, boost_save, boost_research, boost_checkout, boost_confirm, boost_results, boost_airbnb
// Public: boost_packages, track (cookie-free post events from /api/boost)
const BOOSTABLE = "approved";
// deno-lint-ignore no-explicit-any
type Row = any;
async function isAdminUser(u: { email: string; aal: string }): Promise<boolean> { return u.aal === "aal2" && await isAdminEmail(u.email); }
async function boostListing(user: { id: string; email: string; aal: string }, listingId: number | null, opts: { own?: boolean } = {}): Promise<Row> {
  if (!listingId) throw new HttpError(400, "Choose a listing");
  const r = await sql`select l.*, h.user_id as owner_id, p.email as owner_email from bookhomes.listings l join bookhomes.hosts h on h.id = l.host_id
                       join bookhomes.profiles p on p.user_id = h.user_id where l.id = ${listingId} and l.deleted_at is null`;
  if (!r.length) throw new HttpError(404, "Listing not found");
  if (r[0].owner_id !== user.id && (opts.own || !(await isAdminUser(user)))) throw new HttpError(404, "Listing not found");
  return r[0];
}
function rentalType(l: Row): "long" | "short" { return l.business && typeof l.business === "object" && l.business.rental_type === "long" ? "long" : "short"; }
async function boostSettingsRow(listingId: number) {
  const r = await sql`select settings, research, researched_at, updated_at from bookhomes.boost_settings where listing_id = ${listingId}`;
  return r[0] ?? { settings: {}, research: null, researched_at: null, updated_at: null };
}
let AREAS: AreaInfo[] | null = null;
async function areas(): Promise<AreaInfo[]> {
  if (AREAS) return AREAS;
  try {
    const r = await fetch("https://raw.githubusercontent.com/elidzialo/zermatt-lodge/main/data/focus-areas.json");
    AREAS = r.ok ? ((await r.json()).areas || []) : [];
  } catch { AREAS = []; }
  return AREAS!;
}
function nearbyOf(l: Row, s: BoostSettings): string[] {
  const out: string[] = [];
  const prev = l._answers?.nearby;
  for (const n of Array.isArray(prev) ? prev : []) if (n?.name) out.push(clean(n.name, 60));
  for (const m of s.prompt.matchAll(/\bnear (?:the )?([A-Z][\w']+(?: [A-Z][\w']+){0,3})/g)) out.push(m[1]);
  return [...new Set(out)].slice(0, 8);
}
function longLetFacts(l: Row, start: number): Fact[] {
  if (rentalType(l) !== "long") return [];
  const let_ = (l.business?.let || {}) as Row, f: Fact[] = []; let n = start;
  const add = (label: string, t: string) => f.push({ id: "F" + (n++), label, text: clean(t, 500), source: "listing" });
  add("Long-term let", "This home is a long-term let, rented by the month. Viewings and enquiries go through Book Homes.");
  if (let_.rent_pcm) add("Rent", `Rent is £${let_.rent_pcm} pcm (per calendar month).`);
  if (let_.deposit) add("Deposit", `Deposit £${let_.deposit}.`);
  if (let_.furnished) add("Furnished", `Furnishing: ${String(let_.furnished).replace("part", "part furnished")}.`);
  if (let_.available_from) add("Available from", `Available from ${let_.available_from}.`);
  if (let_.min_term_months) add("Minimum term", `Minimum term ${let_.min_term_months} months.`);
  if (let_.bills) add("Bills", `Bills: ${let_.bills}.`);
  if (let_.epc_rating) add("EPC", `EPC rating ${let_.epc_rating}.`);
  return f;
}
async function boostFacts(l: Row, s: BoostSettings, answers: Row): Promise<Fact[]> {
  const facts = buildFacts(l, { ...(answers || {}), guests: s.audiences.map((a) => BOOST_AUDIENCES[a].seo) });
  const more = [...longLetFacts(l, facts.length + 1)];
  const area = matchArea(await areas(), l);
  more.push(...areaFacts(area, facts.length + more.length + 1));
  more.push(...promptFact(s, facts.length + more.length + 1));
  // Verified, dated upcoming events for the area (AGENT 1 playbook), ids F900+ so they never clash with listing facts.
  more.push(...eventFacts(area?.slug || String(l.city || l.area || ""), new Date(), 900).map((e) => ({ id: e.id, label: e.label, text: e.text, source: "area" as const })));
  return [...facts, ...more];
}
function kwKeys() {
  return { provider: optionalEnv("KEYWORDS_PROVIDER"), providerKey: optionalEnv("KEYWORDS_API_KEY"), bing: optionalEnv("BING_WEBMASTER_API_KEY"),
    trends: optionalEnv("GOOGLE_TRENDS_API_KEY"), anthropic: optionalEnv("ANTHROPIC_API_KEY"), openai: optionalEnv("OPENAI_API_KEY"),
    gemini: optionalEnv("GEMINI_API_KEY"), perplexity: optionalEnv("PERPLEXITY_API_KEY") };
}
async function prevAnswers(listingId: number): Promise<Row> {
  const r = await sql`select answers from bookhomes.seo_orders where listing_id = ${listingId} and answers <> '{}'::jsonb order by created_at desc limit 1`;
  return r[0]?.answers ?? {};
}
async function runResearch(l: Row, s: BoostSettings) {
  l._answers = await prevAnswers(l.id);
  const area = matchArea(await areas(), l);
  // Site-wide Results of live Boost posts (last 90 days, counts only) feed the keyword scores (clusterLift, playbook).
  const results = await sql`select p.keyword, count(e.*) filter (where e.event = 'view')::int as views, count(e.*) filter (where e.event = 'click')::int as clicks,
      count(e.*) filter (where e.event = 'enquiry')::int as enquiries
    from bookhomes.boost_events e join bookhomes.seo_pages p on p.id = e.page_id
    where e.created_at > now() - interval '90 days' and p.keyword is not null group by p.id, p.keyword`.catch(() => []);
  // Search Console snapshot (worker gscRefresh, once a day); null when GSC_SERVICE_ACCOUNT_JSON is not set (source "skipped").
  const gsc = gscConfig(optionalEnv) ? await getSetting<Partial<GscSnapshot> | null>("boost_gsc", null).catch(() => null) : null;
  const r = await research(l, s, nearbyOf(l, s), area, kwKeys(), fetch, { claudeModel: (await settings()).model, results: results as Row[], gsc });
  await sql`insert into bookhomes.boost_settings (listing_id, research, researched_at) values (${l.id}, ${sql.json(r)}, now())
            on conflict (listing_id) do update set research = excluded.research, researched_at = now()`;
  return r;
}
function orderSummary(o: Row) {
  return { id: o.id, package: o.package, posts: o.pages_target, status: o.status, paid_at: o.paid_at, created_at: o.created_at, drip_start: o.drip_start,
    period_days: o.period_days, written: o.written ?? 0, live: o.live ?? 0,
    paused_at: o.paused_at ?? null, offline_at: o.offline_at ?? null, pause_ends_at: o.paused_at ? pauseEndsAt(String(o.paused_at), pausedDaysUsed({ paused_days: o.paused_days })) : null,
    pause_days_left: Math.max(0, Math.floor(MAX_PAUSE_DAYS - pausedDaysUsed({ paused_days: o.paused_days }))) };
}
// Host pause / resume of new posts going live (drip control). Owner only; compare-and-set so double taps do nothing twice.
async function boostPause(req: Request, b: Record<string, unknown>) {
  const user = await getUser(req, false);
  const o = await hostOrder(user.id, b.order_id);
  const pause = b.paused !== false;
  const why = pauseRefusal({ package: o.package, status: o.status, drip_start: o.drip_start, boost: o.boost }, pause);
  if (why) throw new HttpError(409, why);
  if (pause) {
    const r = await sql`update bookhomes.seo_orders set boost = coalesce(boost, '{}'::jsonb) || jsonb_build_object('paused_at', now()), updated_at = now()
                        where id = ${o.id} and coalesce(boost->>'paused_at', '') = '' returning id`;
    if (r.length) await audit(user, "boost_pause", "seo_order", o.id, { paused_days: pausedDaysUsed(o.boost) });
  } else if (await resumeOrder(o.id, o.boost?.paused_at)) await audit(user, "boost_resume", "seo_order", o.id, {});
  return jsonRes({ ok: true, paused: pause });
}
// Move the drip start forward by the paused time and clear paused_at. Only acts if paused_at is still the one we read.
async function resumeOrder(id: string, pausedAt: unknown): Promise<boolean> {
  if (!pausedAt) return false;
  const iso = String(pausedAt);
  const cur = await sql`select boost from bookhomes.seo_orders where id = ${id}`;
  const { shiftMs, pausedDays } = resumeShift(iso, pausedDaysUsed(cur[0]?.boost), pauseShiftEnd(iso, cur[0]?.boost?.offline_at));
  const r = await sql`update bookhomes.seo_orders set drip_start = case when drip_start is null then null else drip_start + make_interval(secs => ${shiftMs / 1000}) end,
                        boost = (coalesce(boost, '{}'::jsonb) - 'paused_at') || jsonb_build_object('paused_days', ${pausedDays}::numeric), updated_at = now()
                      where id = ${id} and boost->>'paused_at' = ${iso} returning id`;
  return r.length > 0;
}
// Pauses end by themselves after MAX_PAUSE_DAYS in total, so a paid Boost never stalls for ever.
async function boostPauseTimeouts() {
  const rows = await sql`select id, boost from bookhomes.seo_orders where package in ('boost30', 'boost90') and coalesce(boost->>'paused_at', '') <> '' limit 20`;
  for (const r of rows) {
    if (!pauseExpired(r.boost.paused_at, pausedDaysUsed(r.boost))) continue;
    if (await resumeOrder(r.id, r.boost.paused_at)) await audit(null, "boost_resume_timeout", "seo_order", r.id, {});
  }
}
// Listing offline hold (BOOST.md "Listing offline"): a Boost whose listing is not live holds by itself and carries on,
// with the drip start moved forward, once the listing is live again. Compare-and-set, so overlapping runs act once.
async function boostOfflineHolds() {
  const rows = await sql`select o.id, o.package, o.status, o.boost, l.status as l_status, l.deleted_at as l_deleted, l.title
                         from bookhomes.seo_orders o join bookhomes.listings l on l.id = o.listing_id
                         where o.package in ('boost30', 'boost90')
                           and ((o.status = any(${HOLDABLE}) and (l.status <> 'approved' or l.deleted_at is not null) and coalesce(o.boost->>'offline_at', '') = '')
                             or (coalesce(o.boost->>'offline_at', '') <> '' and l.status = 'approved' and l.deleted_at is null))
                         limit 20`;
  for (const r of rows) {
    const st = offlineStep(r, listingLive({ status: r.l_status, deleted_at: r.l_deleted }));
    if (st.action === "hold") {
      const u = await sql`update bookhomes.seo_orders set boost = coalesce(boost, '{}'::jsonb) || jsonb_build_object('offline_at', now()), updated_at = now()
                          where id = ${r.id} and coalesce(boost->>'offline_at', '') = '' returning id`;
      if (!u.length) continue;
      await audit(null, "boost_offline_hold", "seo_order", r.id, { listing_status: r.l_status, deleted: !!r.l_deleted });
      await sendToAdmins(adminClient(), "bh_seo_offline_hold", adminNotice("Boost on hold: listing not live", [`A paid Boost is on hold because its listing (${String(r.title ?? "").slice(0, 80) || "untitled"}) is ${r.l_deleted ? "deleted" : String(r.l_status)}. No posts go live and nothing is written until the listing is live again; then it carries on by itself with the dates moved on. If the listing will not come back, check the order in Admin > SEO Boost.`], siteUrl(), "/admin/")).catch((e) => console.error("offline notice", (e as Error).message));
    } else if (st.action === "release") {
      const u = await sql`update bookhomes.seo_orders set drip_start = case when drip_start is null then null else drip_start + make_interval(secs => ${st.shiftMs / 1000}) end,
                            boost = (coalesce(boost, '{}'::jsonb) - 'offline_at') || jsonb_build_object('offline_days', ${st.offlineDays}::numeric), updated_at = now()
                          where id = ${r.id} and boost->>'offline_at' = ${String(r.boost.offline_at)} returning id`;
      if (u.length) await audit(null, "boost_offline_release", "seo_order", r.id, { shifted_days: Math.round(st.shiftMs / 864000) / 100 });
    }
  }
}
// Boost funnel (BOOST.md "Funnel"): which listings reached each step today. One atomic upsert on settings `boost_funnel`
// (days older than FUNNEL_KEEP_DAYS dropped in the same statement, a listing counted once per step per day). Admin users
// are skipped so Book Homes testing does not count. Never fails the request.
async function funnel(step: FunnelStep, listingIds: unknown, user?: { email: string } | null) {
  try {
    const ids = funnelIds(listingIds);
    if (!ids.length) return;
    if (user?.email && await isAdminEmail(user.email)) return;
    // sql.json, not a JSON string with ::jsonb: postgres.js JSON-encodes a string bound to a jsonb parameter again, which
    // stored "[45]" strings (17 to 18 Dec 2026). Old string entries like "[45]" are unpacked into numbers on the next write.
    const day = funnelDay(), cut = funnelCutoff(), add = sql.json(ids);
    await sql`insert into bookhomes.settings as t (key, value, updated_at)
              values ('boost_funnel', jsonb_build_object(${day}::text, jsonb_build_object(${step}::text, ${add}::jsonb)), now())
              on conflict (key) do update set updated_at = now(), value =
                coalesce((select jsonb_object_agg(e.k, e.v) from jsonb_each(t.value) e(k, v) where e.k >= ${cut}), '{}'::jsonb)
                || jsonb_build_object(${day}::text, coalesce(t.value -> ${day}::text, '{}'::jsonb) || jsonb_build_object(${step}::text,
                     (select coalesce(jsonb_agg(distinct b.y), '[]'::jsonb) from jsonb_array_elements(
                        case when jsonb_typeof(t.value -> ${day}::text -> ${step}::text) = 'array' then t.value -> ${day}::text -> ${step}::text else '[]'::jsonb end
                        || ${add}::jsonb) a(x)
                      cross join lateral jsonb_array_elements(case
                        when jsonb_typeof(a.x) = 'number' then jsonb_build_array(a.x)
                        when jsonb_typeof(a.x) = 'string' and (a.x #>> '{}') ~ '^\\[[0-9, ]+\\]$' then (a.x #>> '{}')::jsonb
                        else '[]'::jsonb end) b(y))))`;
  } catch (e) { console.error("boost funnel", step, (e as Error).message); }
}
async function boostSeen(req: Request, b: Record<string, unknown>) {
  const user = await getUser(req, false);
  const l = await boostListing(user, bigint(b.listing_id));
  if (l.owner_id === user.id) await funnel("seen", l.id, user);
  return jsonRes({ ok: true });
}
async function boostStatus(req: Request, b: Record<string, unknown>) {
  const user = await getUser(req, false);
  const admin = await isAdminUser(user);
  const all = admin && b.all === true;
  const ls = all
    ? await sql`select l.id, l.title, l.slug, l.status, l.area, l.city, l.business->>'rental_type' as rental_type, h.user_id = ${user.id} as own, p.email as owner_email
                from bookhomes.listings l join bookhomes.hosts h on h.id = l.host_id join bookhomes.profiles p on p.user_id = h.user_id
                where l.deleted_at is null and l.status <> 'archived' order by (h.user_id = ${user.id}) desc, l.id`
    : await sql`select l.id, l.title, l.slug, l.status, l.area, l.city, l.business->>'rental_type' as rental_type, true as own
                from bookhomes.listings l join bookhomes.hosts h on h.id = l.host_id
                where h.user_id = ${user.id} and l.deleted_at is null and l.status <> 'archived' order by l.id`;
  const ids = ls.map((l: Row) => l.id);
  const orders = ids.length ? await sql`select o.id, o.listing_id, o.package, o.pages_target, o.status, o.paid_at, o.created_at, o.drip_start, o.period_days,
        nullif(o.boost->>'paused_at', '') as paused_at, o.boost->>'paused_days' as paused_days, nullif(o.boost->>'offline_at', '') as offline_at,
        (select count(*)::int from bookhomes.seo_pages p where p.order_id = o.id and p.status not in ('removed', 'unpublished')) as written,
        (select count(*)::int from bookhomes.seo_pages p where p.order_id = o.id and p.status = 'published') as live
      from bookhomes.seo_orders o where o.listing_id = any(${ids}) and o.status not in ('checkout', 'expired') order by o.created_at desc` : [];
  const st = ids.length ? await sql`select listing_id, settings, updated_at from bookhomes.boost_settings where listing_id = any(${ids})` : [];
  const byL = new Map<number, Row[]>(); for (const o of orders) { const k = Number(o.listing_id); if (!byL.has(k)) byL.set(k, []); byL.get(k)!.push(orderSummary(o)); }
  const stBy = new Map<number, Row>(st.map((x: Row) => [Number(x.listing_id), x]));
  await funnel("offered", offeredIds(ls.map((l: Row) => ({ id: l.id, own: l.own !== false, boostable: l.status === BOOSTABLE }))), user);
  return jsonRes({
    packages: publicPackages(), audiences: Object.fromEntries(Object.entries(BOOST_AUDIENCES).map(([k, v]) => [k, v.label])), tones: TONES,
    writer_ready: !!optionalEnv("ANTHROPIC_API_KEY"), is_admin: admin, all,
    listings: ls.map((l: Row) => ({ id: Number(l.id), title: l.title, slug: l.slug, status: l.status, area: l.area || l.city, rental_type: l.rental_type === "long" ? "long" : "short",
      own: l.own !== false, owner_email: all ? l.owner_email : undefined, boostable: l.status === BOOSTABLE,
      orders: byL.get(Number(l.id)) ?? [], settings: cleanSettings(stBy.get(Number(l.id))?.settings), saved_at: stBy.get(Number(l.id))?.updated_at ?? null })),
  });
}
async function boostSave(req: Request, b: Record<string, unknown>) {
  const user = await getUser(req, false);
  const l = await boostListing(user, bigint(b.listing_id));
  await rateLimit("boost_save", user.id, 120, 3600);
  const s = cleanSettings(b.settings);
  await sql`insert into bookhomes.boost_settings (listing_id, settings, updated_by, updated_at) values (${l.id}, ${sql.json(s)}, ${user.id}, now())
            on conflict (listing_id) do update set settings = excluded.settings, updated_by = excluded.updated_by, updated_at = now()`;
  if (l.owner_id === user.id) await funnel("saved", l.id, user);
  return jsonRes({ ok: true, settings: s, saved_at: new Date().toISOString() });
}
async function boostResearch(req: Request, b: Record<string, unknown>) {
  const user = await getUser(req, false);
  const l = await boostListing(user, bigint(b.listing_id));
  const row = await boostSettingsRow(l.id);
  if (!b.force && row.research && row.researched_at && Date.now() - Date.parse(row.researched_at) < 6 * 3600e3) return jsonRes({ research: row.research, cached: true });
  await rateLimit("boost_research", user.id, 10, 86400, "You have run keyword research a lot today. Please try again tomorrow.");
  const research = await runResearch(l, cleanSettings(b.settings ?? row.settings));
  if (l.owner_id === user.id) await funnel("research", l.id, user);
  return jsonRes({ research, cached: false });
}
async function boostCheckout(req: Request, b: Record<string, unknown>) {
  const user = await getUser(req, false);
  const l = await boostListing(user, bigint(b.listing_id), { own: true });
  if (l.status !== BOOSTABLE) throw new HttpError(409, "Publish your listing first, then you can boost it.");
  const pkg = BOOST_PACKAGES[String(b.package || "")];
  if (!pkg) throw new HttpError(400, "Choose Boost 30 or Boost 3 months");
  await rateLimit("boost_checkout", user.id, 12, 3600);
  // Still owed posts (running, held or failed after payment): no second payment (newBoostRefusal, tests in test_boost_core.mjs).
  const open = await sql`select status, paid_at, refunded_at from bookhomes.seo_orders where listing_id = ${l.id} and package in ('boost30', 'boost90')
                          and status = any(${BLOCKS_NEW_BOOST})`;
  const refusal = newBoostRefusal(open);
  if (refusal) throw new HttpError(409, refusal);
  const used = (await sql`select count(*)::int n from bookhomes.seo_pages where listing_id = ${l.id} and status <> 'removed'`)[0].n;
  if (used + pkg.posts > MAX_POSTS_PER_LISTING) throw new HttpError(409, `This listing already has ${used} posts, close to the most one listing can have (${MAX_POSTS_PER_LISTING}).`);
  // Promo code (e.g. FREEAI): typed in the Boost screen and applied here; without one, Stripe Checkout shows its own code box.
  const code = String(b.code ?? "").trim().toUpperCase();
  let promo: { id: string; code: string; coupon?: { percent_off?: unknown; valid?: unknown } | null } | null = null;
  if (code) {
    if (!/^[A-Z0-9_-]{2,40}$/.test(code)) throw new HttpError(400, "That code is not valid.");
    const found = await stripeClient().promotionCodes.list({ code, active: true, limit: 1 });
    const pc = found.data[0];
    if (!pc) throw new HttpError(400, "That code is not valid or has ended.");
    promo = { id: pc.id, code: pc.code, coupon: (pc as { coupon?: { percent_off?: unknown; valid?: unknown } }).coupon ?? null };
  }
  const s = cleanSettings(b.settings ?? (await boostSettingsRow(l.id)).settings);
  await sql`insert into bookhomes.boost_settings (listing_id, settings, updated_by, updated_at) values (${l.id}, ${sql.json(s)}, ${user.id}, now())
            on conflict (listing_id) do update set settings = excluded.settings, updated_by = excluded.updated_by, updated_at = now()`;
  if (l.owner_id === user.id) await funnel("buy", l.id, user);
  // Writer off (no ANTHROPIC_API_KEY): take no money for posts nobody can write yet; free codes still go through.
  const off = writerOffCheckout(!!optionalEnv("ANTHROPIC_API_KEY"), promo);
  if (off) {
    await audit(user, "boost_checkout_writer_off", "listing", String(l.id), { package: pkg.key }).catch(() => {});
    throw new HttpError(503, off);
  }
  const stripe = stripeClient();
  // Older payment pages for this listing: never leave two payable (oldCheckoutStep, tests in test_boost_core.mjs).
  const opening = "A payment page for this listing is already opening. Please wait a minute and try again.";
  for (const o of await sql`select id, stripe_session_id, created_at from bookhomes.seo_orders where listing_id = ${l.id} and status = 'checkout'`) {
    let ok: boolean | null = null, sess = null;
    if (o.stripe_session_id) {
      try { await stripe.checkout.sessions.expire(o.stripe_session_id); ok = true; }
      catch (_e) { ok = false; sess = await stripe.checkout.sessions.retrieve(o.stripe_session_id).catch(() => null); }
    }
    const step = oldCheckoutStep(o, ok, sess);
    if (step === "settle") { await settlePaid(o.id, sess); throw new HttpError(409, "A payment for this listing has just gone through. Refresh the page."); }
    if (step === "wait") throw new HttpError(409, opening);
    await sql`update bookhomes.seo_orders set status = 'expired', updated_at = now() where id = ${o.id} and status = 'checkout'`;
  }
  // One checkout row per Boost listing (unique index seo_orders_one_boost_checkout): a second tab racing this one gets 409.
  let order;
  try {
    order = (await sql`insert into bookhomes.seo_orders (listing_id, host_id, user_id, package, pages_target, price_pence, answers, model, period_days, boost)
                       values (${l.id}, ${l.host_id}, ${user.id}, ${pkg.key}, ${pkg.posts}, ${pkg.price_pence}, ${sql.json(await prevAnswers(l.id))}, ${(await settings()).model}, ${pkg.days}, ${sql.json(promo ? { ...s, promo_code: promo.code } : s)})
                       returning id`)[0];
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new HttpError(409, opening);
    throw e;
  }
  const base = returnBase(req);
  const back = String(b.return_to || "") === "ai" ? "/ai/app" : "/host/";
  const meta: Record<string, string> = { app: "bookhomes_boost", bh_kind: "seo_boost", seo_order_id: order.id, listing_id: String(l.id), package: pkg.key, user_id: user.id };
  if (promo) meta.promo_code = promo.code;
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment", line_items: [{ price: pkg.stripe_price, quantity: 1 }], customer_email: user.email, client_reference_id: user.id,
      ...(promo ? { discounts: [{ promotion_code: promo.id }] } : { allow_promotion_codes: true }),
      metadata: meta, payment_intent_data: { metadata: meta, description: `${pkg.label} - ${String(l.title).slice(0, 80)}` },
      success_url: `${base}${back}?boost=paid&order=${order.id}&session_id={CHECKOUT_SESSION_ID}#boost=${l.id}`,
      cancel_url: `${base}${back}?boost=cancelled#boost=${l.id}`,
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
      custom_text: { submit: { message: "One-off payment. Posts are written from your facts and published on bookhomes.co.uk. Rankings are not guaranteed." } },
    }, { idempotencyKey: `bh-boost-${order.id}` });
    const kept = await sql`update bookhomes.seo_orders set stripe_session_id = ${session.id}, updated_at = now() where id = ${order.id} and status = 'checkout' returning id`;
    if (!kept.length) {
      // Another request expired this row while Stripe was creating the page: close the page so it can never be paid.
      await stripe.checkout.sessions.expire(session.id).catch(() => {});
      await sql`update bookhomes.seo_orders set stripe_session_id = coalesce(stripe_session_id, ${session.id}), updated_at = now() where id = ${order.id}`;
      throw new HttpError(409, opening);
    }
    await funnel("checkout", l.id, user);
    await audit(user, "boost_checkout", "seo_order", order.id, { listing_id: l.id, package: pkg.key, price_pence: pkg.price_pence, promo_code: promo?.code ?? null, amount_total: session.amount_total });
    return jsonRes({ url: session.url, order_id: order.id, amount_total: session.amount_total });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    await sql`update bookhomes.seo_orders set status = 'expired', last_error = 'stripe_error', updated_at = now() where id = ${order.id} and status = 'checkout'`;
    console.error("boost checkout failed", (e as Error).message);
    throw new HttpError(502, "The payment page could not be opened. You have not been charged. Please try again.");
  }
}
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor/i;
async function track(req: Request, b: Record<string, unknown>) {
  if (BOT.test(req.headers.get("user-agent") ?? "")) return jsonRes({ ok: true });
  const ev = String(b.e || ""), page = bigint(b.p);
  if (!["view", "click", "enquiry", "booking"].includes(ev) || !page) return jsonRes({ ok: false }, 400);
  // Abuse guard without IPs or visitor ids: cap each post's events per minute (TRACK_CAPS). Over the cap the event is
  // dropped quietly (200), so a script hammering one post cannot inflate a host's Results.
  try { await rateLimit("boost_track", `${page}:${ev}`, TRACK_CAPS[ev], 60); } catch { return jsonRes({ ok: true, capped: true }); }
  const r = await sql`select listing_id from bookhomes.seo_pages where id = ${page} and status = 'published'`;
  if (!r.length) return jsonRes({ ok: false }, 404);
  if (ev === "booking") {
    // Only a real, just-paid booking of this post's listing counts (bookingCredit); once per booking.
    const sid = String(b.s || "");
    if (!STRIPE_SESSION_RE.test(sid)) return jsonRes({ ok: true, counted: false });
    const bk = (await sql`select id, listing_id, status, paid_at from bookhomes.bookings where stripe_checkout_session_id = ${sid} limit 1`)[0];
    if (!bookingCredit(bk as never, r[0].listing_id).ok) return jsonRes({ ok: true, counted: false });
    try { await rateLimit("boost_booking", String(bk.id), 1, 86400); } catch { return jsonRes({ ok: true, counted: false }); }
  }
  const ref = String(b.r || "").toLowerCase().slice(0, 120);
  await sql`insert into bookhomes.boost_events (page_id, listing_id, event, source) values (${page}, ${r[0].listing_id}, ${ev}, ${refSource(ref)})`;
  return jsonRes({ ok: true });
}
async function boostResults(req: Request, b: Record<string, unknown>) {
  const user = await getUser(req, false);
  const l = await boostListing(user, bigint(b.listing_id));
  const posts = await sql`select p.id, p.order_id, p.title, p.topic_slug, p.status, p.published_at, p.keyword,
      count(e.*) filter (where e.event = 'view')::int as views, count(e.*) filter (where e.event = 'click')::int as clicks,
      count(e.*) filter (where e.event = 'enquiry')::int as enquiries, count(e.*) filter (where e.event = 'booking')::int as bookings
    from bookhomes.seo_pages p left join bookhomes.boost_events e on e.page_id = p.id and e.created_at > now() - interval '30 days'
    where p.listing_id = ${l.id} and p.status in ('published', 'queued', 'draft', 'unpublished')
    group by p.id order by p.status = 'published' desc, views desc, p.published_at desc nulls last, p.position limit 200`;
  const days = await sql`with e as (select date_trunc('day', created_at) d, event from bookhomes.boost_events
        where listing_id = ${l.id} and created_at >= date_trunc('day', now()) - interval '29 days')
    select to_char(g, 'YYYY-MM-DD') as day, count(e.*) filter (where e.event = 'view')::int as views, count(e.*) filter (where e.event = 'click')::int as clicks,
      count(e.*) filter (where e.event = 'enquiry')::int as enquiries, count(e.*) filter (where e.event = 'booking')::int as bookings
    from generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') g left join e on e.d = g
    group by g order by g`;
  // Per source: views (n, as before) plus clicks, enquiries and bookings from the same source, so hosts see which source sends guests.
  const sources = await sql`select source, count(*) filter (where event = 'view')::int n, count(*) filter (where event = 'click')::int clicks,
      count(*) filter (where event = 'enquiry')::int enquiries, count(*) filter (where event = 'booking')::int bookings
    from bookhomes.boost_events where listing_id = ${l.id} and created_at > now() - interval '30 days' group by 1 having count(*) filter (where event = 'view') > 0 order by 2 desc`;
  const prev = (await sql`select count(*) filter (where event = 'view')::int views, count(*) filter (where event = 'click')::int clicks,
      count(*) filter (where event = 'enquiry')::int enquiries, count(*) filter (where event = 'booking')::int bookings
    from bookhomes.boost_events where listing_id = ${l.id} and created_at > now() - interval '60 days' and created_at <= now() - interval '30 days'`)[0] ?? {};
  const t = (k: string) => posts.reduce((n: number, p: Row) => n + (p[k] || 0), 0);
  const totals = { views: t("views"), clicks: t("clicks"), enquiries: t("enquiries"), bookings: t("bookings") };
  const ev = await eventState(posts.filter((p: Row) => p.status === "published"));
  const gsc = gscConfig(optionalEnv) ? await getSetting<Partial<GscSnapshot> | null>("boost_gsc", null) : null;
  const urlOf = (p: Row) => (p.status === "published" && l.slug ? `/${l.slug}/guide/${p.topic_slug}` : null);
  const queries = listingQueries(gsc, posts.map(urlOf).filter(Boolean) as string[]);
  return jsonRes({
    listing: { id: Number(l.id), title: l.title, slug: l.slug },
    totals: { posts_live: posts.filter((p: Row) => p.status === "published").length, ...totals },
    previous: prev, change: compareTotals(totals, prev),
    days, sources, posts: posts.map(({ order_id: _o, ...p }: Row) => {
      // Live posts about an event that has ended: answers citing it are hidden; a mostly-event post is out of search.
      const e = ev.get(Number(p.id));
      const search = postSearch(gsc, urlOf(p));
      return { ...p, id: Number(p.id), url: urlOf(p), ...(search ? { search } : {}),
        ...(e?.stale ? { event_ended: e.stale, hidden_from_search: e.noindex || e.stale >= e.total } : {}) };
    }),
    queries, queries_note: gsc?.ok_day
      ? `Top Google searches that showed your posts, ${gsc.start} to ${gsc.end} (Google Search Console, a few days behind).`
      : "Top search queries appear here once Google Search Console or Bing Webmaster Tools is connected.",
    ...(gsc?.ok_day ? { search_range: { start: gsc.start, end: gsc.end } } : {}),
    note: "Counts come from our own cookie-free tracking on the posts (no personal data). Enquiries and bookings count when a guest came from a post in the same visit.",
  });
}
// Read a Boost post before it goes live (or after). The owner can edit and remove answers only while the batch is waiting
// for them (host_review, "check posts first"); otherwise it is read only. Admins with 2-step can read any listing's posts.
async function boostPreview(req: Request, b: Record<string, unknown>) {
  const user = await getUser(req, false);
  const pageId = bigint(b.page_id);
  if (!pageId) throw new HttpError(400, "Invalid post");
  const pg = (await sql`select p.id, p.order_id, p.listing_id, p.title, p.intro, p.status, p.published_at, p.topic_slug, o.status as order_status, o.package
                        from bookhomes.seo_pages p join bookhomes.seo_orders o on o.id = p.order_id where p.id = ${pageId}`)[0];
  if (!pg || !isBoost(pg.package)) throw new HttpError(404, "Post not found");
  const l = await boostListing(user, Number(pg.listing_id));
  const items = await sql`select id, question, answer, removed, edited_by_host from bookhomes.seo_items where page_id = ${pg.id} order by position, id`;
  return jsonRes({
    post: { id: Number(pg.id), order_id: pg.order_id, title: pg.title, intro: pg.intro, status: pg.status, published_at: pg.published_at,
      url: pg.status === "published" && l.slug ? `/${l.slug}/guide/${pg.topic_slug}` : null },
    items: items.map((i: Row) => ({ id: Number(i.id), question: i.question, answer: i.answer, removed: !!i.removed, edited: !!i.edited_by_host })),
    editable: pg.order_status === "host_review" && pg.status === "draft" && l.owner_id === user.id,
    order_status: pg.order_status,
  });
}
async function boostAirbnb(req: Request, b: Record<string, unknown>) {
  const user = await getUser(req, false);
  const l = await boostListing(user, bigint(b.listing_id));
  const text = clean(b.text, 6000);
  if (text.length < 80) throw new HttpError(400, "Paste your Airbnb title and description (at least a few sentences). We never log in to Airbnb.");
  const key = optionalEnv("ANTHROPIC_API_KEY");
  const s = await settings();
  const caps = aiCaps(s as unknown as Record<string, unknown>);
  // Gate first: a try that can not run never counts against the host's 5 a day.
  const gate = airbnbGate(!!key, key && caps.daily ? spendToday(await getSetting("boost_ai_spend", null)) : 0, caps.daily || 0);
  if (gate || !key) return jsonRes({ needs_setup: true, message: gate || AIRBNB_OFF_MSG });
  await rateLimit("boost_airbnb", user.id, 5, 86400, "You can get Airbnb suggestions 5 times a day. Please try again tomorrow.");
  const facts = await boostFacts(l, cleanSettings((await boostSettingsRow(l.id)).settings), await prevAnswers(l.id));
  const p = airbnbPrompt(text, facts);
  const r = await claude(key, s.model, p.system, p.user, 1500);
  await addSpend(costUsd(r.usage, s)).catch(() => {});
  // A reply that is not JSON, or has nothing usable once contact details and off-Airbnb tips are cut, gets a calm
  // "try again" (502) instead of a server error or an empty box (airbnbOut in core).
  let j: unknown = null;
  try { j = extractJson(r.text); } catch { /* handled below */ }
  const out = airbnbOut(j);
  if (!out) throw new HttpError(502, AIRBNB_RETRY_MSG);
  return jsonRes({ ...out, note: "Suggestions only: copy what you like into Airbnb yourself. We never log in to or change your Airbnb listing." });
}

// Worker: one Boost step. Returns null when the order is not a Boost order (the old SEO Boost step handles it).
async function boostStep(o: Row, s: SeoSettings, key: string | undefined): Promise<string | null> {
  if (!isBoost(o.package)) return null;
  const l = (await sql`select * from bookhomes.listings where id = ${o.listing_id}`)[0];
  if (!l) throw new Error("listing missing");
  const bs = cleanSettings((await boostSettingsRow(o.listing_id)).settings ?? o.boost);
  if (o.status === "paid" || o.status === "needs_setup") {
    if (!key) {
      if (o.status !== "needs_setup") {
        await sql`update bookhomes.seo_orders set status = 'needs_setup', last_error = 'ANTHROPIC_API_KEY is not set', updated_at = now() where id = ${o.id}`;
        await sendToAdmins(adminClient(), "bh_seo_needs_setup", adminNotice("Boost order waiting: AI key missing", [`A paid Boost order for ${l.title} is waiting because the ANTHROPIC_API_KEY secret is not set in Supabase.`], siteUrl(), "/admin/"));
      }
      return "needs_setup";
    }
    await sql`update bookhomes.seo_orders set status = 'researching', facts = ${sql.json(await boostFacts(l, bs, o.answers))}, last_error = null, updated_at = now() where id = ${o.id}`;
    return "facts";
  }
  if (o.status === "researching") {
    const r = await runResearch(l, bs);
    const picked = new Set(bs.picked);
    const kws = r.keywords.map((k) => ({ q: k.q, seed: k.sources.join("+"), score: k.score + (picked.has(k.q) ? 15 : 0) })).sort((a, b) => b.score - a.score);
    await sql`update bookhomes.seo_orders set keywords = ${sql.json({ source: "engine", note: r.sources.filter((x) => x.used).map((x) => x.label).join(", "), seeds: r.seeds, suggestions: kws, sources: r.sources })},
                keyword_source = 'mixed', facts = ${sql.json(await boostFacts(l, bs, o.answers))}, status = 'planning', updated_at = now() where id = ${o.id}`;
    return "research";
  }
  if (!key) { await sql`update bookhomes.seo_orders set status = 'needs_setup', last_error = 'ANTHROPIC_API_KEY is not set', updated_at = now() where id = ${o.id}`; return "needs_setup"; }
  const facts = (o.facts || []) as Fact[];
  const written = (await sql`select count(*)::int n from bookhomes.seo_pages where order_id = ${o.id} and status <> 'removed'`)[0].n;
  if (o.status === "planning") {
    const existing = (await sql`select title, keyword from bookhomes.seo_pages where listing_id = ${o.listing_id} and status <> 'removed'`).map((r: Row) => `${r.title}${r.keyword ? " (" + r.keyword + ")" : ""}`);
    const used = new Set((await sql`select lower(keyword) k from bookhomes.seo_pages where listing_id = ${o.listing_id} and keyword is not null`).map((r: Row) => r.k));
    const posts = Math.min(BATCH, o.pages_target - written);
    const kw = crossListingFilter((o.keywords?.suggestions || []).map((x: { q: string }) => x.q).filter((q: string) => !used.has(q)),
      await areaTakenKeys(l), bs, posts);
    if (posts <= 0) { await sql`update bookhomes.seo_orders set status = 'publishing', updated_at = now() where id = ${o.id}`; return "done"; }
    const p = boostPlanPrompt({ listingTitle: l.title, area: l.area || l.city, city: l.city || l.area, type: rentalType(l) === "long" ? `${l.property_type || "home"} to rent by the month` : l.property_type || "home",
      facts, keywords: kw, existing, posts, settings: bs });
    const r = await claude(key, s.model, p.system, p.user, Math.min(16000, 1500 + posts * 480));
    await addUsage(o.id, r.usage, s);
    // deno-lint-ignore no-explicit-any
    const plan: any = extractJson(r.text);
    const seen = new Set<string>();
    const pages = (Array.isArray(plan.pages) ? plan.pages : []).filter((pg: Row) => {
      const k = dedupeKey(String(pg.keyword || pg.title || ""));
      if (!Array.isArray(pg.questions) || pg.questions.length < 3 || !k || seen.has(k) || hitsExclude(`${pg.title} ${pg.keyword}`, bs)) return false;
      seen.add(k); return true;
    }).slice(0, posts);
    if (!pages.length) throw new Error("plan had no usable posts");
    await sql`update bookhomes.seo_orders set plan = ${sql.json({ pages })}, status = 'writing', step_index = 0, last_plan_at = now(), updated_at = now() where id = ${o.id}`;
    return "plan";
  }
  if (o.status === "writing") {
    const pages = o.plan?.pages || [];
    const i = o.step_index as number;
    if (i < pages.length) {
      const pg = pages[i];
      const wp = writePrompt({ listingTitle: l.title, area: l.area || l.city, city: l.city || l.area, facts, page: pg });
      const extra = pg.kind === "qa" ? "\nThis is a Q&A post: the first item answers the main question fully (120 to 200 words); then 2 or 3 close follow-ups." : "";
      const r = await claude(key, s.model, wp.system, wp.user + extra + toneLine(bs), 3500);
      await addUsage(o.id, r.usage, s);
      const v = validatePage(extractJson(r.text), facts);
      v.items = v.items.filter((it) => !hitsExclude(`${it.q} ${it.a}`, bs));
      // no near-duplicate questions across this listing's posts
      const have = new Set((await sql`select lower(i.question) q from bookhomes.seo_items i join bookhomes.seo_pages p on p.id = i.page_id where p.listing_id = ${o.listing_id} and not i.removed`).map((x: Row) => dedupeKey(x.q)));
      v.items = v.items.filter((it) => !have.has(dedupeKey(it.q)));
      if (v.items.length >= 3 && v.title && !hitsExclude(v.title, bs)) {
        const taken = new Set<string>((await sql`select topic_slug from bookhomes.seo_pages where listing_id = ${o.listing_id}`).map((x: { topic_slug: string }) => x.topic_slug));
        const slug = topicSlug(pg.slug || v.title, taken);
        await sql.begin(async (tx: typeof sql) => {
          const page = (await tx`insert into bookhomes.seo_pages (order_id, listing_id, topic_slug, title, meta_description, intro, keyword, position)
                                 values (${o.id}, ${o.listing_id}, ${slug}, ${v.title}, ${v.meta || null}, ${v.intro || null}, ${clean(pg.keyword, 120) || null}, ${o.batch_no * BATCH + i}) returning id`)[0];
          let n = 0;
          for (const it of v.items) {
            await tx`insert into bookhomes.seo_items (page_id, order_id, position, question, answer, keyword, fact_ids, on_listing)
                     values (${page.id}, ${o.id}, ${n++}, ${it.q}, ${it.a}, ${clean(pg.keyword, 120) || null}, ${it.facts}, ${n === 1 && written + i < 4})`;
          }
        });
      }
      if (v.dropped.length) await audit(null, "seo_dropped", "seo_order", o.id, { page: pg.title, dropped: v.dropped });
      await sql`update bookhomes.seo_orders set step_index = step_index + 1, attempts = 0, updated_at = now() where id = ${o.id}`;
      return "page";
    }
    const batchMade = (await sql`select count(*)::int as n from bookhomes.seo_pages where order_id = ${o.id} and status = 'draft'`)[0].n;
    if (!batchMade && !written) throw new Error("no post passed the checks");
    const reviewFirst = batchMade > 0 && cleanSettings((await boostSettingsRow(Number(o.listing_id))).settings).review_first;
    const next = afterWriting(batchMade, reviewFirst);
    await sql`update bookhomes.seo_orders set status = ${next}, boost = case when ${next} = 'host_review' then coalesce(boost, '{}'::jsonb) || jsonb_build_object('host_review_at', now()) else boost end,
              updated_at = now() where id = ${o.id}`;
    const h = await hostEmail(o.id);
    if (next === "host_review") {
      // Host asked to check posts first: only the host is emailed now; Book Homes is told when they send them on (host_submit)
      // or automatically after REVIEW_WAIT_DAYS (boostReviewTimeouts).
      if (h?.email) await sendLogged(adminClient(), { toRole: "guest", to: h.email, template: "bh_seo_ready", email: adminNotice(`Your Boost posts are ready to check - ${h.title}`.slice(0, 120), [
        `We have written ${batchMade} post${batchMade === 1 ? "" : "s"} for ${h.title}. You asked to check them first.`,
        "Open Boost in your host portal, go to Results, read each post, change or remove anything, then press Send to Book Homes.",
        `If you do nothing, they go to Book Homes for checking in ${REVIEW_WAIT_DAYS} days. Rankings are not guaranteed: search engines decide what they show.`,
      ], siteUrl(), `/host/#boost=${o.listing_id}`) });
      await audit(null, "boost_host_review", "seo_order", o.id, { posts: batchMade });
    } else if (batchMade) {
      await sendToAdmins(adminClient(), "bh_seo_review", adminNotice("Boost posts to approve", [`${h?.title ?? "A listing"}: ${batchMade} new Boost posts are waiting for approval in Admin > SEO Boost.`], siteUrl(), "/admin/"));
      if (h?.email && o.batch_no === 0) await sendLogged(adminClient(), { toRole: "guest", to: h.email, template: "bh_seo_ready", email: adminNotice(`Your Boost posts are written - ${h.title}`.slice(0, 120), [
        `We have written ${batchMade} post${batchMade === 1 ? "" : "s"} for ${h.title}. Book Homes checks them, then about one goes live each day.`,
        batchMade < Math.min(BATCH, o.pages_target) ? "We only keep posts we can back with real facts. Add more detail in the Prompt tab (nearby places, parking, check-in, who it suits) and we will write the rest." : "You can read them, and remove any you do not want, in your host portal under Boost.",
        "Rankings are not guaranteed: search engines decide what they show.",
      ], siteUrl(), `/host/#boost=${o.listing_id}`) });
    }
    return "done";
  }
  return "idle";
}
// Cross-listing dedupe (research-log #1, scaled content abuse): keywords other listings in the same town already have a
// Boost post for are moved out of the planner list, unless the host targeted or ticked them. If that leaves too few
// keywords for the batch, the taken ones go back at the end (the planner still sees this listing's own facts).
async function areaTakenKeys(l: Row): Promise<Set<string>> {
  const town = String(l.city || l.area || "").trim();
  if (!town) return new Set();
  const r = await sql`select distinct p.keyword from bookhomes.seo_pages p join bookhomes.listings x on x.id = p.listing_id
    where p.listing_id <> ${l.id} and p.keyword is not null and p.status in ('draft', 'queued', 'published')
      and lower(coalesce(x.city, x.area, '')) = lower(${town}) limit 2000`;
  return new Set(r.map((x: Row) => dedupeKey(String(x.keyword))));
}

// Publishing Boost orders: plan the next batch when about a week of posts is left (or when the host has added detail).
// Monthly Boost summary to the paying host (transactional, own Boost only): every 30 days from the drip start while the
// Boost runs (summaryDue). Claimed with a compare-and-set on seo_orders.boost.summary_n before sending, so a slow or
// overlapping worker run never sends the same month twice. Off switch: bookhomes.settings key boost_summary_emails = false.
async function boostSummaries() {
  if ((await getSetting("boost_summary_emails", true)) === false) return;
  const rows = await sql`select id, listing_id, pages_target, period_days, status, drip_start, coalesce((boost->>'summary_n')::int, 0) as sent
    from bookhomes.seo_orders where package in ('boost30', 'boost90') and drip_start is not null and drip_start < now() - interval '30 days'
      and status not in ('cancelled', 'refunded', 'expired', 'checkout') and coalesce(boost->>'offline_at', '') = '' order by drip_start limit 50`;
  let n = 0;
  for (const o of rows) {
    if (n >= 3) break;
    const k = summaryDue({ drip_start: new Date(o.drip_start).toISOString(), period_days: o.period_days, status: o.status, sent: o.sent });
    if (!k) continue;
    const claimed = await sql`update bookhomes.seo_orders set boost = coalesce(boost, '{}'::jsonb) || jsonb_build_object('summary_n', ${k}::int, 'summary_at', now())
      where id = ${o.id} and coalesce((boost->>'summary_n')::int, 0) = ${o.sent} returning id`;
    if (!claimed.length) continue;
    n++;
    const h = await hostEmail(o.id);
    if (!h?.email) continue;
    const posts = await sql`select p.title, p.topic_slug, p.status, p.order_id,
        count(e.*) filter (where e.event = 'view')::int as views, count(e.*) filter (where e.event = 'click')::int as clicks,
        count(e.*) filter (where e.event = 'enquiry')::int as enquiries, count(e.*) filter (where e.event = 'booking')::int as bookings
      from bookhomes.seo_pages p left join bookhomes.boost_events e on e.page_id = p.id and e.created_at > now() - interval '30 days'
      where p.listing_id = ${o.listing_id} and p.status in ('published', 'unpublished') group by p.id order by p.status = 'published' desc, views desc, clicks desc limit 200`;
    // Totals include posts the host took down (their views happened, and Results counts them too); top posts and "live" are live only.
    const t = (f: string) => posts.reduce((m: number, p: Row) => m + (p[f] || 0), 0);
    const live = posts.filter((p: Row) => p.status === "published");
    // "Posts live: N of target" is this order's pages only: a listing on its second Boost still has the first Boost's
    // posts live, and before 1 Jan 2027 they were counted too ("45 of 30"). Traffic totals and top posts stay listing-wide.
    const liveThis = summaryLiveCount(posts, o.id);
    const top: SummaryPost[] = live.slice(0, 3).map((p: Row) => ({ title: p.title, url: h.slug ? `/${h.slug}/guide/${p.topic_slug}` : null, views: p.views, clicks: p.clicks, enquiries: p.enquiries, bookings: p.bookings }));
    const lines = summaryLines({ name: h.name, listingTitle: h.title, n: k, total: Math.floor(Math.max(30, o.period_days || 30) / 30), postsLive: liveThis, postsTarget: o.pages_target, periodDays: o.period_days || 30 },
      { views: t("views"), clicks: t("clicks"), enquiries: t("enquiries"), bookings: t("bookings") }, top, siteUrl());
    const status = await sendLogged(adminClient(), { toRole: "guest", to: h.email, template: "bh_boost_summary", email: adminNotice(`Your Boost summary - ${h.title}`.slice(0, 120), lines, siteUrl(), `/host/#boost=${o.listing_id}`) });
    await audit(null, "boost_summary", "seo_order", o.id, { month: k, status });
  }
}

// Boost batches waiting for the host ("check posts first") go to Book Homes after REVIEW_WAIT_DAYS, so a paid Boost
// never stalls. Compare-and-set on status, so a host pressing Send at the same moment is not doubled.
async function boostReviewTimeouts() {
  const rows = await sql`select o.id, o.boost->>'host_review_at' as since from bookhomes.seo_orders o
    where o.package in ('boost30', 'boost90') and o.status = 'host_review' limit 20`;
  for (const r of rows) {
    if (!reviewTimedOut(r.since)) continue;
    const moved = await sql`update bookhomes.seo_orders set status = 'admin_review', host_submitted_at = now(), updated_at = now()
                            where id = ${r.id} and status = 'host_review' returning id`;
    if (!moved.length) continue;
    const n = (await sql`select count(*)::int as n from bookhomes.seo_pages where order_id = ${r.id} and status = 'draft'`)[0].n;
    const h = await hostEmail(r.id);
    await sendToAdmins(adminClient(), "bh_seo_review", adminNotice("Boost posts to approve", [`${h?.title ?? "A listing"}: ${n} Boost posts are waiting for approval in Admin > SEO Boost (the host did not check them within ${REVIEW_WAIT_DAYS} days).`], siteUrl(), "/admin/"));
    await audit(null, "boost_review_timeout", "seo_order", r.id, { posts: n });
  }
}

async function boostNextBatch() {
  const rows = await sql`select o.id, o.pages_target, o.batch_no, o.last_plan_at, s.updated_at as settings_at,
      (select count(*)::int from bookhomes.seo_pages p where p.order_id = o.id and p.status <> 'removed') as written,
      (select count(*)::int from bookhomes.seo_pages p where p.order_id = o.id and p.status = 'queued') as queued
    from bookhomes.seo_orders o left join bookhomes.boost_settings s on s.listing_id = o.listing_id
    where o.package in ('boost30', 'boost90') and o.status = 'publishing' and coalesce(o.boost->>'offline_at', '') = '' limit 20`;
  for (const r of rows) {
    if (r.written >= r.pages_target || r.queued > 7) continue;
    const batches = Math.ceil(r.pages_target / BATCH);
    const more = r.batch_no + 1 < batches || (r.batch_no < batches + 1 && r.settings_at && r.last_plan_at && Date.parse(r.settings_at) > Date.parse(r.last_plan_at));
    if (!more) continue;
    await sql`update bookhomes.seo_orders set status = 'researching', batch_no = batch_no + 1, plan = null, step_index = 0, updated_at = now() where id = ${r.id} and status = 'publishing'`;
    await audit(null, "boost_next_batch", "seo_order", r.id, { batch: r.batch_no + 1, written: r.written });
  }
}

// ----------------------------------------------------------------------------- router
Deno.serve(handle(async (req) => {
  const url = new URL(req.url);
  const b = req.method === "POST" ? await readBody(req) : {};
  const action = String(url.searchParams.get("action") || b.action || "");
  switch (action) {
    case "work": return await work(req);
    case "boost_packages": return jsonRes({ packages: publicPackages(), audiences: Object.fromEntries(Object.entries(BOOST_AUDIENCES).map(([k, v]) => [k, v.label])), tones: TONES }, 200, { "Cache-Control": "public, max-age=300" });
    case "track": return await track(req, b);
    case "boost_status": return await boostStatus(req, b);
    case "boost_seen": return await boostSeen(req, b);
    case "boost_save": return await boostSave(req, b);
    case "boost_research": return await boostResearch(req, b);
    case "boost_checkout": return await boostCheckout(req, b);
    case "boost_confirm": return await confirm(req, b);
    case "boost_results": return await boostResults(req, b);
    case "boost_airbnb": return await boostAirbnb(req, b);
    case "boost_preview": return await boostPreview(req, b);
    case "boost_pause": return await boostPause(req, b);
    case "public_pages": return await publicPages();
    case "packages": {
      const s = await settings();
      return jsonRes({ enabled: s.enabled, mini: s.mini, max: s.max, max_pages_per_listing: s.max_pages_per_listing });
    }

    case "host_status": {
      const user = await getUser(req, false);
      const s = await settings();
      const ls = await sql`select l.id, l.title, l.slug, l.status from bookhomes.listings l join bookhomes.hosts h on h.id = l.host_id
                            where h.user_id = ${user.id} and l.deleted_at is null and l.status <> 'archived' order by l.id`;
      const orders = await sql`select o.id, o.listing_id, o.package, o.pages_target, o.price_pence, o.status, o.paid_at, o.boost->'payment'->>'promo_code' as promo_code, (o.boost->'payment'->>'amount_total')::int as amount_paid_pence, o.created_at, o.host_submitted_at, o.approved_at,
                                 (select count(*)::int from bookhomes.seo_pages p where p.order_id = o.id and p.status not in ('removed', 'unpublished')) as pages,
                                 (select count(*)::int from bookhomes.seo_pages p where p.order_id = o.id and p.status = 'published') as live
                                from bookhomes.seo_orders o join bookhomes.hosts h on h.id = o.host_id
                                where h.user_id = ${user.id} and o.status not in ('checkout', 'expired') order by o.created_at desc`;
      const listings = [];
      for (const l of ls) listings.push({ ...l, ...(l.status === "approved" ? await listingState(l.id, s) : { allocated: 0, cap: s.max_pages_per_listing, offers: [] }) });
      return jsonRes({ enabled: s.enabled, packages: { mini: s.mini, max: s.max }, cap: s.max_pages_per_listing, listings, orders, audiences: AUDIENCES });
    }
    case "host_order": {
      const user = await getUser(req, false);
      const o = await hostOrder(user.id, b.order_id);
      return jsonRes({ order: publicOrder(o), pages: await orderPages(o.id, "host") });
    }
    case "host_checkout": return await checkout(req, b);
    case "host_confirm": return await confirm(req, b);
    case "host_edit_item": case "host_remove_item": case "host_remove_page": {
      const user = await getUser(req, false);
      const id = action === "host_edit_item" ? await editItem(bigint(b.item_id), b.question, b.answer, { userId: user.id })
        : action === "host_remove_item" ? await removeItem(bigint(b.item_id), b.removed !== false, { userId: user.id })
        : await removePage(bigint(b.page_id), b.removed !== false, { userId: user.id });
      await audit(user, action, "seo_order", id, { item: b.item_id ?? null, page: b.page_id ?? null, removed: b.removed ?? null });
      return jsonRes({ ok: true });
    }
    case "host_submit": {
      const user = await getUser(req, false);
      const o = await hostOrder(user.id, b.order_id);
      if (o.status !== "host_review") throw new HttpError(409, "These pages are not waiting for you.");
      const live = (await sql`select count(*)::int as n from bookhomes.seo_pages p where p.order_id = ${o.id} and p.status = 'draft'
                                and exists (select 1 from bookhomes.seo_items i where i.page_id = p.id and not i.removed)`)[0].n;
      if (!live) throw new HttpError(409, "Keep at least one page, or contact us if you would rather cancel.");
      await sql`update bookhomes.seo_orders set status = 'admin_review', host_submitted_at = now(), updated_at = now() where id = ${o.id}`;
      await audit(user, "seo_host_submit", "seo_order", o.id, { pages: live });
      const h = await hostEmail(o.id);
      await sendToAdmins(adminClient(), "bh_seo_review", adminNotice("SEO Boost pages to approve", [`${h?.title ?? "A listing"}: ${live} guide pages checked by the host and waiting for approval.`], siteUrl(), "/admin/"));
      return jsonRes({ ok: true, status: "admin_review" });
    }

    case "admin_list": {
      await requireAdmin(req);
      const rows = await sql`select o.id, o.listing_id, l.title as listing_title, l.slug, p.email as host_email, o.package, o.pages_target, o.price_pence, o.status,
                               o.keyword_source, o.boost->'payment' as payment, o.boost->'payment'->>'promo_code' as promo_code,
                               case when o.paid_at is null or o.status = 'refunded' then 0 else coalesce((o.boost->'payment'->>'amount_total')::int, o.price_pence) end as amount_paid_pence, o.cost_usd, o.tokens_in, o.tokens_out, o.last_error, o.paid_at, o.created_at, o.updated_at, o.refunded_at,
                               (select count(*)::int from bookhomes.seo_pages x where x.order_id = o.id and x.status not in ('removed', 'unpublished')) as pages,
                               (select count(*)::int from bookhomes.seo_pages x where x.order_id = o.id and x.status = 'published') as live,
                               (select count(*)::int from bookhomes.seo_items i where i.order_id = o.id and not i.removed) as items
                              from bookhomes.seo_orders o join bookhomes.listings l on l.id = o.listing_id join bookhomes.hosts h on h.id = o.host_id
                              join bookhomes.profiles p on p.user_id = h.user_id
                              where o.status <> 'expired' or o.created_at > now() - interval '7 days' order by o.created_at desc limit 300`;
      // Boost summary: money actually taken (a FREEAI order counts 0, not its list price) and 30-day results on Boost posts.
      const res30 = (await sql`select count(*) filter (where e.event = 'view')::int as views, count(*) filter (where e.event = 'click')::int as clicks,
          count(*) filter (where e.event = 'enquiry')::int as enquiries, count(*) filter (where e.event = 'booking')::int as bookings
        from bookhomes.boost_events e join bookhomes.seo_pages p on p.id = e.page_id join bookhomes.seo_orders o on o.id = p.order_id
        where o.package like 'boost%' and e.created_at > now() - interval '30 days'`)[0] ?? {};
      const refresh = await eventRefreshList().catch((e) => { console.error("event refresh list", e); return [] as RefreshRow[]; });
      return jsonRes({ orders: rows, boost: { ...boostAdminSummary(rows, res30), funnel_30d: funnelSummary(await getSetting("boost_funnel", {})) }, settings: await settings(), key_set: !!optionalEnv("ANTHROPIC_API_KEY"),
        event_refresh: refresh.map(({ old_ids: _i, facts, ...r }) => ({ ...r, new_text: facts.map((f) => f.text).join(" ") })) });
    }
    case "admin_order": {
      await requireAdmin(req);
      const id = String(b.order_id || "");
      if (!UUID_RE.test(id)) throw new HttpError(400, "Invalid order");
      const o = (await sql`select o.*, l.title as listing_title, l.slug, p.email as host_email from bookhomes.seo_orders o join bookhomes.listings l on l.id = o.listing_id
                            join bookhomes.hosts h on h.id = o.host_id join bookhomes.profiles p on p.user_id = h.user_id where o.id = ${id}`)[0];
      if (!o) throw new HttpError(404, "Order not found");
      const history = await sql`select at, actor_email, action, details from bookhomes.audit_log where entity = 'seo_order' and entity_id = ${id} order by at desc limit 100`;
      return jsonRes({ order: o, pages: await orderPages(id, "admin"), history });
    }
    case "admin_approve": case "admin_send_back": case "admin_retry": case "admin_cancel": case "admin_publish_now": {
      const admin = await requireAdmin(req);
      const id = String(b.order_id || "");
      if (!UUID_RE.test(id)) throw new HttpError(400, "Invalid order");
      const o = (await sql`select * from bookhomes.seo_orders where id = ${id}`)[0];
      if (!o) throw new HttpError(404, "Order not found");
      let out: Record<string, unknown> = {};
      if (action === "admin_approve") {
        if (!["admin_review", "host_review"].includes(o.status)) throw new HttpError(409, `Order is ${o.status}`);
        await sql`update bookhomes.seo_pages set status = 'queued', updated_at = now() where order_id = ${id} and status = 'draft'`;
        await sql`update bookhomes.seo_orders set status = 'publishing', approved_at = coalesce(approved_at, now()), approved_by = ${admin.email},
                    drip_start = case when package in ('boost30', 'boost90') then coalesce(drip_start, now()) else drip_start end, updated_at = now() where id = ${id}`;
        out.published_now = (await sql`select bookhomes.seo_publish_due(${id}::uuid) as n`)[0].n;
        const h = await hostEmail(id);
        if (h?.email) await sendLogged(adminClient(), { toRole: "guest", to: h.email, template: "bh_seo_approved", email: adminNotice(`Your guide pages are approved - ${h.title}`.slice(0, 120), [
          "Your guide pages are approved. The first ones go live with the next site update, then 2 or 3 more each day, so search engines see steady, genuine updates.",
          "Rankings are not guaranteed: search engines decide what they show.",
        ], siteUrl(), `/host/#seo=${id}`) });
      } else if (action === "admin_send_back") {
        if (o.status !== "admin_review") throw new HttpError(409, `Order is ${o.status}`);
        const note = str(b.note, 1000);
        await sql`update bookhomes.seo_orders set status = 'host_review', updated_at = now() where id = ${id}`;
        const h = await hostEmail(id);
        if (h?.email) await sendLogged(adminClient(), { toRole: "guest", to: h.email, template: "bh_seo_changes", email: adminNotice(`Please check your guide pages again - ${h.title}`.slice(0, 120),
          ["Book Homes has asked for a change to your guide pages before they go live.", ...(note ? [`Note: ${note}`] : [])], siteUrl(), `/host/#seo=${id}`) });
        out.note = note;
      } else if (action === "admin_retry") {
        if (!["failed", "needs_setup", "cost_hold"].includes(o.status)) throw new HttpError(409, `Order is ${o.status}`);
        const back = o.plan ? "writing" : o.keywords ? "planning" : o.facts ? "researching" : "paid"; // Boost: same steps, current batch
        // From cost_hold: grant the order's base allowance once more (boost.ai_extra_usd), so Resume is a deliberate top-up.
        const caps = aiCaps((await settings()) as unknown as Record<string, unknown>);
        const extra = o.status === "cost_hold" && caps.perPost ? Math.max(1, +o.pages_target || 0) * caps.perPost : 0;
        await sql`update bookhomes.seo_orders set status = ${back}, attempts = 0, last_error = null, locked_until = null,
                    boost = case when ${extra} > 0 then coalesce(boost, '{}'::jsonb) || jsonb_build_object('ai_extra_usd', coalesce((boost->>'ai_extra_usd')::numeric, 0) + ${extra}) else boost end,
                    updated_at = now() where id = ${id}`;
        out.status = back;
      } else if (action === "admin_publish_now") {
        if (o.status !== "publishing") throw new HttpError(409, `Order is ${o.status}`);
        out.published_now = (await sql`select bookhomes.seo_publish_due(${id}::uuid) as n`)[0].n;
      } else {
        if (["cancelled", "refunded"].includes(o.status)) throw new HttpError(409, "Already cancelled");
        const refund = b.refund === "full";
        if (refund) {
          if (!o.stripe_payment_intent) throw new HttpError(409, "No payment to refund (cancel without a refund instead).");
          const r = await stripeClient().refunds.create({ payment_intent: o.stripe_payment_intent, metadata: { seo_order_id: id } }, { idempotencyKey: `bh-seo-refund-${id}` });
          out.refund_id = r.id;
        }
        await sql`update bookhomes.seo_orders set status = ${refund ? "refunded" : "cancelled"}, cancelled_at = now(), refunded_at = ${refund ? new Date() : null},
                    refund_id = ${(out.refund_id as string) ?? null}, updated_at = now() where id = ${id}`;
        await sql`update bookhomes.seo_pages set status = case when status = 'published' then 'unpublished' else 'removed' end, updated_at = now()
                   where order_id = ${id} and status in ('draft', 'queued', 'published')`;
        out.reason = str(b.reason, 500);
      }
      await audit(admin, action, "seo_order", id, { from: o.status, ...out });
      return jsonRes({ ok: true, ...out });
    }
    case "admin_edit_item": case "admin_remove_item": case "admin_remove_page": {
      const admin = await requireAdmin(req);
      const id = action === "admin_edit_item" ? await editItem(bigint(b.item_id), b.question, b.answer, { admin: true })
        : action === "admin_remove_item" ? await removeItem(bigint(b.item_id), b.removed !== false, { admin: true })
        : await removePage(bigint(b.page_id), b.removed !== false, { admin: true });
      await audit(admin, action, "seo_order", id, { item: b.item_id ?? null, page: b.page_id ?? null, removed: b.removed ?? null });
      return jsonRes({ ok: true });
    }
    case "admin_event_refresh_apply": {
      const admin = await requireAdmin(req);
      const r = await eventRefreshApply(bigint(b.item_id), b.answer);
      await audit(admin, action, "seo_order", r.order_id, { item: b.item_id, fact_ids: r.fact_ids, edited: !!b.answer });
      return jsonRes({ ok: true });
    }
    case "admin_settings": {
      const admin = await requireAdmin(req);
      if (b.settings && typeof b.settings === "object") {
        const before = await settings();
        const next = mergeSettings({ ...before, ...(b.settings as object) });
        await setSetting("seo_boost", next, admin.email);
        await audit(admin, "seo_settings", "settings", "seo_boost", { before, after: next });
        return jsonRes({ settings: next });
      }
      return jsonRes({ settings: await settings() });
    }
  }
  throw new HttpError(400, "Unknown action");
}));
