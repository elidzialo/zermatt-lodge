// POST /functions/v1/bookhomes-ai-billing   BookHomes AI billing (29 Nov 2026). verify_jwt off: own auth per action.
// RETIRED for new sales on 29 Nov 2026 (see RETIRED below and docs/ai/BOOST.md).
//   {plan: "pro"|"autopilot", quantity?}  or  {pack: "credits_200"|"credits_600"|"credits_1500"}   -> {url}
//       Signed in: a Stripe Checkout URL (live, platform account). Not signed in: {url: "/ai/app?next=..."} so the visitor
//       signs up first and the app continues to checkout. The marketing pages (/ai, /ai/pricing) call this.
//   {action: "verify", session_id}  back from Stripe: retrieves the Checkout Session server-side and applies it (idempotent)
//   {action: "portal"}              Stripe customer portal link (manage or cancel), when the portal is set up in Stripe
//   {action: "set_quantity", quantity}  change how many listings Pro covers (Stripe prorates)
//   webhook (Stripe-Signature header): checkout.session.completed, customer.subscription.*, invoice.paid.
//       Signed with BOOKHOMES_AI_STRIPE_WEBHOOK_SECRET (or BOOKHOMES_STRIPE_WEBHOOK_SECRET). Without a secret, events are refused
//       and the app still works: sessions are verified on return and bookhomes-ai-cron re-syncs subscriptions daily.
// Source: github.com/elidzialo/zermatt-lodge supabase/functions/bookhomes-ai-billing (deployed pinned by commit).
import Stripe from "npm:stripe@17.7.0";
import { adminClient, optionalEnv, stripeClient } from "../_shared/util.ts";
import { getUser, handle, HttpError, int, jsonRes, rateLimit, readBody, returnBase, sql, UUID_RE } from "../_shared/bh.ts";
import { sendLogged } from "../_shared/mailer.ts";
import { adminNotice } from "../_shared/bh_emails.ts";
import { applySubscription, credit, ensureAccount, isPro, SITE } from "../_shared/bh_ai.ts";
import { PACKS, PLANS, STRIPE_PRICES } from "../_shared/bh_ai_core.ts";

// deno-lint-ignore no-explicit-any
type J = any;

async function customerFor(stripe: Stripe, acct: J): Promise<string> {
  if (acct.stripe_customer_id) return acct.stripe_customer_id;
  const c = await stripe.customers.create({ email: acct.email, metadata: { app: "bookhomes_ai", user_id: acct.user_id } }, { idempotencyKey: `bhai-cus-${acct.user_id}` });
  const r = await sql`update bookhomes.ai_accounts set stripe_customer_id = coalesce(stripe_customer_id, ${c.id}), updated_at = now() where user_id = ${acct.user_id} returning stripe_customer_id`;
  return r[0].stripe_customer_id;
}

function appBase(req: Request) {
  const b = returnBase(req);
  return /bookhomes\.co\.uk$|vercel\.app$/.test(new URL(b).hostname) ? b : SITE;
}

// 29 Nov 2026: Pro, Agent Autopilot and credit packs are no longer sold (BookHomes AI is now Boost, bought in bookhomes-seo
// boost_checkout). verify, portal, set_quantity and the webhook stay for anything bought before.
const RETIRED = true;
async function checkout(req: Request, b: J): Promise<Response> {
  if (RETIRED) throw new HttpError(410, "BookHomes AI is now Boost for BookHomes listings. Open /ai/app to boost your listing.", "RETIRED");
  const plan = b.plan === "pro" || b.plan === "autopilot" ? b.plan : null;
  const pk = /^\d+$/.test(String(b.pack ?? "")) ? `credits_${b.pack}` : String(b.pack ?? ""); // the /ai pages send {pack: "200"}
  const pack = PACKS[pk] ? pk : null;
  if (!plan && !pack) throw new HttpError(400, "Choose a plan or a credit pack");
  const next = plan ? `plan:${plan}` : `pack:${pack}`;
  const hasAuth = /^Bearer\s+\S+\.\S+\.\S+$/i.test(req.headers.get("Authorization") ?? "");
  if (!hasAuth) return jsonRes({ url: `${appBase(req)}/ai/app?next=${encodeURIComponent(next)}#signup`, needs_login: true });
  const user = await getUser(req, false);
  await rateLimit("ai_checkout", user.id, 12, 3600);
  const acct = await ensureAccount(user);
  const stripe = stripeClient();
  const customer = await customerFor(stripe, acct);
  const base = appBase(req);
  const meta = { app: "bookhomes_ai", user_id: user.id, kind: plan ?? "pack", ...(pack ? { pack, credits: String(PACKS[pack].credits) } : {}) };
  const success = `${base}/ai/app?checkout=success&session_id={CHECKOUT_SESSION_ID}`, cancel = `${base}/ai/app?checkout=cancelled`;
  let session: Stripe.Checkout.Session;
  if (plan) {
    const live = await sql`select stripe_subscription_id from bookhomes.ai_subscriptions where user_id = ${user.id} and kind = ${plan} and status in ('active', 'trialing', 'past_due')`;
    if (live.length) throw new HttpError(409, plan === "pro" ? "You already have Pro. Change how many listings it covers in Billing." : "Agent Autopilot is already on.", "ALREADY");
    if (plan === "autopilot" && !isPro(acct)) throw new HttpError(409, "Agent Autopilot is an add-on to Pro. Start Pro first.", "NEED_PRO");
    const listings = (await sql`select count(*)::int n from bookhomes.ai_listings where user_id = ${user.id} and status = 'active'`)[0].n;
    const quantity = plan === "pro" ? (int(b.quantity, 1, 50) ?? Math.max(1, listings)) : 1;
    session = await stripe.checkout.sessions.create({
      mode: "subscription", customer, client_reference_id: user.id,
      line_items: [{ price: STRIPE_PRICES[plan], quantity, ...(plan === "pro" ? { adjustable_quantity: { enabled: true, minimum: 1, maximum: 50 } } : {}) }],
      subscription_data: { metadata: meta, description: plan === "pro" ? "BookHomes AI Pro (per listing)" : "BookHomes AI Agent Autopilot" },
      metadata: meta, allow_promotion_codes: true, success_url: success, cancel_url: cancel,
      custom_text: { submit: { message: "Cancel any time. BookHomes AI helps your listing get found; it can't guarantee rankings." } },
    });
  } else {
    session = await stripe.checkout.sessions.create({
      mode: "payment", customer, client_reference_id: user.id,
      line_items: [{ price: STRIPE_PRICES[pack as keyof typeof STRIPE_PRICES], quantity: 1 }],
      metadata: meta, payment_intent_data: { metadata: meta, description: `BookHomes AI ${PACKS[pack!].label}` },
      success_url: success, cancel_url: cancel, invoice_creation: { enabled: true },
    });
  }
  return jsonRes({ url: session.url, session_id: session.id });
}

// Apply a completed Checkout Session (from the return page, the webhook or the cron). Idempotent.
async function applySession(stripe: Stripe, s: Stripe.Checkout.Session, expectUser?: string): Promise<{ applied: string; user_id: string | null }> {
  const m = s.metadata || {};
  if (m.app !== "bookhomes_ai" || !m.user_id || !UUID_RE.test(m.user_id)) return { applied: "not_ours", user_id: null };
  if (expectUser && m.user_id !== expectUser) throw new HttpError(403, "This payment belongs to a different account.");
  if (s.status !== "complete") return { applied: "not_complete", user_id: m.user_id };
  if (s.mode === "payment") {
    if (s.payment_status !== "paid" || !PACKS[m.pack]) return { applied: "not_paid", user_id: m.user_id };
    const bal = await credit(m.user_id, PACKS[m.pack].credits, "pack", s.id);
    if (bal != null) await receipt(m.user_id, `Your BookHomes AI credits`, [`Thanks. ${PACKS[m.pack].credits} credits have been added to your BookHomes AI account. Your balance is now ${bal} credits.`, "Stripe sends a separate card receipt."]);
    return { applied: bal != null ? "credits" : "already", user_id: m.user_id };
  }
  if (s.mode === "subscription" && s.subscription) {
    const sub = await stripe.subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id);
    const before = await sql`select 1 from bookhomes.ai_subscriptions where stripe_subscription_id = ${sub.id}`;
    const r = await applySubscription(sub, m.user_id);
    if (!before.length && r.kind) {
      await receipt(m.user_id, r.kind === "pro" ? "Welcome to BookHomes AI Pro" : "Agent Autopilot is on",
        r.kind === "pro" ? ["Thanks for starting BookHomes AI Pro. Your weekly AI visibility checks, answer pack, AI profile page and monthly credits are ready in the app.", "BookHomes AI helps your listing get found. Search engines and AI assistants decide what they show, so rankings can't be guaranteed."]
          : ["Agent Autopilot is on. Each week it drafts posts, guides, ads and a visibility report for your listings. Nothing is posted anywhere until you approve it."]);
    }
    return { applied: r.kind ?? "unknown", user_id: m.user_id };
  }
  return { applied: "ignored", user_id: m.user_id };
}
async function receipt(userId: string, subject: string, lines: string[]) {
  const a = await sql`select email from bookhomes.ai_accounts where user_id = ${userId}`;
  if (!a[0]?.email) return;
  try { await sendLogged(adminClient(), { toRole: "guest", to: a[0].email, template: "bh_ai_billing", email: adminNotice(subject, lines, SITE, "/ai/app") }); }
  catch (e) { console.warn("ai receipt email failed", (e as Error).message); }
}

async function webhook(req: Request): Promise<Response> {
  const secret = optionalEnv("BOOKHOMES_AI_STRIPE_WEBHOOK_SECRET") ?? optionalEnv("BOOKHOMES_STRIPE_WEBHOOK_SECRET");
  if (!secret) { console.error("BookHomes AI webhook: no signing secret set"); return jsonRes({ error: "webhook not configured" }, 503); }
  const body = await req.text();
  let ev: Stripe.Event;
  try { ev = await Stripe.webhooks.constructEventAsync(body, req.headers.get("stripe-signature") ?? "", secret, undefined, Stripe.createSubtleCryptoProvider()); }
  catch { return jsonRes({ error: "bad signature" }, 400); }
  const stripe = stripeClient();
  const o = ev.data.object as J;
  if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") await applySession(stripe, o);
  else if (ev.type.startsWith("customer.subscription.") && o?.metadata?.app === "bookhomes_ai") await applySubscription(o);
  else if (ev.type === "invoice.paid" && o?.subscription) {
    const sub = await stripe.subscriptions.retrieve(typeof o.subscription === "string" ? o.subscription : o.subscription.id);
    if (sub.metadata?.app === "bookhomes_ai") await applySubscription(sub);
  }
  return jsonRes({ received: true });
}

Deno.serve(handle(async (req) => {
  if (req.method !== "POST") throw new HttpError(405, "Method not allowed");
  if (req.headers.get("stripe-signature")) return await webhook(req);
  const b = await readBody(req, 4000);
  const action = String(b.action || (b.plan || b.pack ? "checkout" : ""));
  switch (action) {
    case "checkout": return await checkout(req, b);
    case "verify": {
      const user = await getUser(req, false);
      const id = String(b.session_id || "");
      if (!/^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(id)) throw new HttpError(400, "Invalid session");
      const stripe = stripeClient();
      const s = await stripe.checkout.sessions.retrieve(id);
      const r = await applySession(stripe, s, user.id);
      const a = await sql`select plan, pro_quantity, autopilot, credits from bookhomes.ai_accounts where user_id = ${user.id}`;
      return jsonRes({ ...r, account: a[0] ?? null });
    }
    case "portal": {
      const user = await getUser(req, false);
      const acct = await ensureAccount(user);
      if (!acct.stripe_customer_id) throw new HttpError(409, "There's nothing to manage yet.");
      try {
        const p = await stripeClient().billingPortal.sessions.create({ customer: acct.stripe_customer_id, return_url: `${appBase(req)}/ai/app#billing` });
        return jsonRes({ url: p.url });
      } catch (e) {
        console.warn("ai portal failed", (e as Error).message);
        throw new HttpError(503, "Online subscription management isn't switched on yet. Email cs@zugati.co.uk and we'll change or cancel it for you.", "NO_PORTAL");
      }
    }
    case "set_quantity": {
      const user = await getUser(req, false);
      const q = int(b.quantity, 1, 50);
      if (!q) throw new HttpError(400, "Choose how many listings");
      const n = (await sql`select count(*)::int n from bookhomes.ai_listings where user_id = ${user.id} and status = 'active'`)[0].n;
      if (q < n) throw new HttpError(409, `You have ${n} listings. Remove some before lowering your plan to ${q}.`);
      const s = await sql`select stripe_subscription_id from bookhomes.ai_subscriptions where user_id = ${user.id} and kind = 'pro' and status in ('active', 'trialing', 'past_due') limit 1`;
      if (!s.length) throw new HttpError(409, "Start Pro first.", "NEED_PRO");
      const stripe = stripeClient();
      const sub = await stripe.subscriptions.retrieve(s[0].stripe_subscription_id);
      const updated = await stripe.subscriptions.update(sub.id, { items: [{ id: sub.items.data[0].id, quantity: q }], proration_behavior: "create_prorations" });
      await applySubscription(updated, user.id);
      return jsonRes({ ok: true, quantity: q, monthly_pence: q * PLANS.pro.price_pence });
    }
    default: throw new HttpError(400, "Unknown action");
  }
}));
