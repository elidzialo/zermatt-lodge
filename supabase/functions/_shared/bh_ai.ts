// BookHomes AI server helpers (Deno): accounts, plans, credits, AI checks, generation and Stripe subscription sync.
// Shared by bookhomes-ai, bookhomes-ai-billing and bookhomes-ai-cron. Pure logic lives in bh_ai_core.ts.
import { optionalEnv } from "./base.ts";
import { type AuthUser, getSetting, HttpError, sql } from "./bh.ts";
import { fewShot } from "./bh_ai_collect.ts";
import {
  askChatGPT, askClaude, askGemini, askPerplexity, checkOutput, claudeWrite, COSTS, detectMention, extractJsonLoose, factsFor,
  FREE_LISTINGS, guestQuestions, PLANS, promptFor, scoreListing, STRIPE_PRICES, visibilityReport,
} from "./bh_ai_core.ts";

// deno-lint-ignore no-explicit-any
type J = any;
export const SITE = "https://bookhomes.co.uk";
export const WRITER_SOON = "The AI writer switches on soon. Your credits have not been used.";

export interface AiSettings {
  enabled: boolean; writer_model: string; cheap_model: string; openai_model: string; gemini_model: string; perplexity_model: string;
  claude_check_model: string; questions_per_check: number;
}
const DEFAULTS: AiSettings = {
  enabled: true, writer_model: "claude-sonnet-5-5", cheap_model: "claude-haiku-5-5", openai_model: "gpt-5-mini", gemini_model: "gemini-2.5-flash",
  perplexity_model: "sonar", claude_check_model: "claude-haiku-5-5", questions_per_check: 4,
};
const MODEL_RE = /^[a-zA-Z0-9._:-]{2,80}$/;
export async function aiSettings(): Promise<AiSettings> {
  const v = (await getSetting<Record<string, unknown>>("ai_app", {})) || {};
  const out = { ...DEFAULTS } as Record<string, unknown>;
  for (const k of Object.keys(DEFAULTS)) {
    const x = v[k];
    if (k === "enabled") out.enabled = x !== false;
    else if (k === "questions_per_check") out[k] = Math.min(6, Math.max(1, Number(x) || DEFAULTS.questions_per_check));
    else if (typeof x === "string" && MODEL_RE.test(x)) out[k] = x;
  }
  return out as unknown as AiSettings;
}

export function writerKey(): string | undefined { return optionalEnv("ANTHROPIC_API_KEY"); }
export function engines(s: AiSettings) {
  const list: { engine: string; label: string; key: string; model: string; ask: typeof askClaude }[] = [];
  const o = optionalEnv("OPENAI_API_KEY"), g = optionalEnv("GEMINI_API_KEY"), p = optionalEnv("PERPLEXITY_API_KEY"), a = optionalEnv("ANTHROPIC_API_KEY");
  if (o) list.push({ engine: "chatgpt", label: "ChatGPT", key: o, model: s.openai_model, ask: askChatGPT });
  if (g) list.push({ engine: "gemini", label: "Gemini", key: g, model: s.gemini_model, ask: askGemini });
  if (p) list.push({ engine: "perplexity", label: "Perplexity", key: p, model: s.perplexity_model, ask: askPerplexity });
  if (a) list.push({ engine: "claude", label: "Claude", key: a, model: s.claude_check_model, ask: askClaude });
  return list;
}
export const ALL_ENGINES = [
  { engine: "chatgpt", label: "ChatGPT", secret: "OPENAI_API_KEY" }, { engine: "gemini", label: "Gemini", secret: "GEMINI_API_KEY" },
  { engine: "perplexity", label: "Perplexity", secret: "PERPLEXITY_API_KEY" }, { engine: "claude", label: "Claude", secret: "ANTHROPIC_API_KEY" },
];

// ----------------------------------------------------------------------------- accounts
export async function ensureAccount(user: AuthUser) {
  await sql`insert into bookhomes.ai_accounts (user_id, email) values (${user.id}, ${user.email}) on conflict (user_id) do nothing`;
  return (await sql`select * from bookhomes.ai_accounts where user_id = ${user.id}`)[0];
}
export function listingLimit(a: J): number { return a.plan === "pro" ? Math.max(1, Number(a.pro_quantity) || 1) : FREE_LISTINGS; }
export function isPro(a: J): boolean { return a.plan === "pro"; }

export async function refreshPlan(userId: string) {
  const subs = await sql`select kind, quantity from bookhomes.ai_subscriptions where user_id = ${userId} and status in ('active', 'trialing', 'past_due')`;
  const pro = subs.filter((x: J) => x.kind === "pro");
  const qty = pro.reduce((n: number, x: J) => n + Number(x.quantity || 0), 0);
  await sql`update bookhomes.ai_accounts set plan = ${pro.length ? "pro" : "free"}, pro_quantity = ${qty},
              autopilot = ${subs.some((x: J) => x.kind === "autopilot")}, updated_at = now() where user_id = ${userId}`;
}

export async function credit(userId: string, delta: number, reason: string, ref: string | null): Promise<number | null> {
  const r = await sql`select bookhomes.ai_credit(${userId}::uuid, ${delta}::int, ${reason}, ${ref}) as bal`;
  return r[0].bal == null ? null : Number(r[0].bal);
}

// ----------------------------------------------------------------------------- listings
export async function ownListing(userId: string, id: unknown) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, "Choose a listing");
  const r = await sql`select * from bookhomes.ai_listings where id = ${n} and user_id = ${userId} and status = 'active'`;
  if (!r.length) throw new HttpError(404, "Listing not found");
  return r[0];
}
export async function rescore(l: J) {
  const qa = await sql`select 1 from bookhomes.ai_outputs where listing_id = ${l.id} and type = 'qa_pack' and status = 'approved' limit 1`;
  const sc = scoreListing(l, { qaApproved: qa.length > 0, profileLive: l.profile_status === "live" });
  await sql`update bookhomes.ai_listings set score = ${sc.score}, score_detail = ${sql.json(sc)}, score_at = now(), updated_at = now() where id = ${l.id}`;
  return sc;
}

// ----------------------------------------------------------------------------- AI visibility check
export async function runCheck(l: J, s: AiSettings): Promise<{ run_id: string | null; ran: number; needs_setup?: boolean }> {
  const es = engines(s);
  if (!es.length) return { run_id: null, ran: 0, needs_setup: true };
  const qs = guestQuestions(l, s.questions_per_check);
  const runId = crypto.randomUUID();
  const jobs = es.flatMap((e) => qs.map((q) => ({ e, q })));
  const res = await Promise.allSettled(jobs.map(({ e, q }) => e.ask(e.key, e.model, q)));
  const rows = res.map((r, i) => {
    const { e, q } = jobs[i];
    if (r.status === "fulfilled") { const m = detectMention(r.value.text, r.value.citations, l); return { e, q, mentioned: m.mentioned, excerpt: m.excerpt, error: null }; }
    console.warn("ai check failed", e.engine, String((r.reason as Error)?.message || r.reason).slice(0, 200));
    return { e, q, mentioned: null, excerpt: null, error: "This AI service did not answer. We'll try again next time." };
  });
  for (const r of rows) {
    await sql`insert into bookhomes.ai_checks (listing_id, user_id, run_id, engine, model, question, mentioned, excerpt, error)
              values (${l.id}, ${l.user_id}, ${runId}, ${r.e.engine}, ${r.e.model}, ${r.q}, ${r.mentioned}, ${r.excerpt}, ${r.error})`;
  }
  await sql`update bookhomes.ai_listings set last_check_at = now() where id = ${l.id}`;
  return { run_id: runId, ran: rows.length };
}
export async function checkHistory(listingId: number) {
  const rows = await sql`select run_id, engine, question, mentioned, excerpt, error, run_at from bookhomes.ai_checks where listing_id = ${listingId}
                          and run_at > now() - interval '120 days' order by run_at desc limit 400`;
  const runs = new Map<string, J>();
  for (const r of rows) {
    const k = r.run_id as string;
    if (!runs.has(k)) runs.set(k, { run_id: k, run_at: r.run_at, asked: 0, mentioned: 0, rows: [] });
    const x = runs.get(k);
    x.rows.push(r);
    if (r.mentioned != null) { x.asked++; if (r.mentioned) x.mentioned++; }
  }
  const list = [...runs.values()];
  return { latest: list[0] ?? null, trend: list.slice(0, 12).reverse().map((x) => ({ run_at: x.run_at, asked: x.asked, mentioned: x.mentioned })) };
}

// ----------------------------------------------------------------------------- generation (credits taken first, given back on failure)
export async function generate(acct: J, l: J, type: string, source: "user" | "autopilot", s: AiSettings) {
  const c = COSTS[type];
  if (!c) throw new HttpError(400, "Unknown item");
  if (c.pro_only && !isPro(acct) && source === "user") throw new HttpError(402, `${c.label} is part of Pro.`, "NEED_PRO");
  const key = writerKey();
  if (!key) return { needs_setup: true, message: WRITER_SOON };
  const cost = source === "autopilot" ? 0 : c.credits;
  const ref = crypto.randomUUID();
  if (cost > 0) {
    const bal = await credit(acct.user_id, -cost, `spend:${type}`, ref);
    if (bal == null) throw new HttpError(402, `You need ${cost} credit${cost === 1 ? "" : "s"} for this. Buy a credit pack in Billing.`, "NEED_CREDITS");
  }
  try {
    const facts = factsFor(l);
    const p = promptFor(type, l, facts);
    p.user += await fewShot(type, l); // learned examples: anonymised winning texts for similar homes (style only; facts still from this listing)
    const r = await claudeWrite(key, s.writer_model, p);
    const content = checkOutput(type, extractJsonLoose(r.text), facts);
    const row = (await sql`insert into bookhomes.ai_outputs (listing_id, user_id, type, content, source, credits_used, model, tokens_in, tokens_out)
                            values (${l.id}, ${l.user_id}, ${type}, ${sql.json(content)}, ${source}, ${cost}, ${s.writer_model}, ${r.tin}, ${r.tout}) returning *`)[0];
    return { output: row };
  } catch (e) {
    console.error("ai generate failed", type, (e as Error).message.slice(0, 300));
    if (cost > 0) await credit(acct.user_id, cost, `refund:${type}`, ref);
    throw new HttpError(502, "The AI writer could not finish this one. Your credits have been given back. Please try again.");
  }
}
export async function weeklyReport(l: J) {
  const runs = await sql`select engine, mentioned, run_at from bookhomes.ai_checks where listing_id = ${l.id} and run_at > now() - interval '7 days'`;
  const content = visibilityReport(l, Number(l.score ?? 0), runs);
  return (await sql`insert into bookhomes.ai_outputs (listing_id, user_id, type, content, source) values (${l.id}, ${l.user_id}, 'report', ${sql.json(content)}, 'autopilot') returning id`)[0];
}

// ----------------------------------------------------------------------------- Stripe subscriptions
export function kindOfPrice(priceId: string | null | undefined): "pro" | "autopilot" | null {
  return priceId === STRIPE_PRICES.pro ? "pro" : priceId === STRIPE_PRICES.autopilot ? "autopilot" : null;
}
const ts = (n: unknown) => (typeof n === "number" && n > 0 ? new Date(n * 1000).toISOString() : null);
// Upsert one Stripe subscription, refresh the account plan and give the monthly Pro credits once per billing period.
export async function applySubscription(sub: J, fallbackUser?: string): Promise<{ user_id: string | null; kind: string | null }> {
  const item = sub?.items?.data?.[0];
  const kind = kindOfPrice(item?.price?.id) ?? (sub?.metadata?.kind === "pro" || sub?.metadata?.kind === "autopilot" ? sub.metadata.kind : null);
  let userId: string | null = sub?.metadata?.user_id || fallbackUser || null;
  if (!userId && typeof sub?.customer === "string") {
    const a = await sql`select user_id from bookhomes.ai_accounts where stripe_customer_id = ${sub.customer}`;
    userId = a[0]?.user_id ?? null;
  }
  if (!kind || !userId || (sub?.metadata?.app !== "bookhomes_ai" && !fallbackUser)) return { user_id: null, kind: null };
  const acc = await sql`select 1 from bookhomes.ai_accounts where user_id = ${userId}`;
  if (!acc.length) return { user_id: null, kind: null };
  const start = ts(sub.current_period_start ?? item?.current_period_start), end = ts(sub.current_period_end ?? item?.current_period_end);
  const qty = Number(item?.quantity || 1);
  await sql`insert into bookhomes.ai_subscriptions (user_id, kind, stripe_subscription_id, stripe_customer_id, price_id, status, quantity,
              current_period_start, current_period_end, cancel_at_period_end, synced_at)
            values (${userId}, ${kind}, ${sub.id}, ${typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null}, ${item?.price?.id ?? null},
              ${sub.status}, ${qty}, ${start}, ${end}, ${!!sub.cancel_at_period_end}, now())
            on conflict (stripe_subscription_id) do update set status = excluded.status, quantity = excluded.quantity, price_id = excluded.price_id,
              current_period_start = excluded.current_period_start, current_period_end = excluded.current_period_end,
              cancel_at_period_end = excluded.cancel_at_period_end, synced_at = now(), updated_at = now()`;
  await refreshPlan(userId);
  if (kind === "pro" && ["active", "trialing"].includes(sub.status) && start) {
    await credit(userId, PLANS.pro.monthly_credits * qty, "pro_monthly", `${sub.id}:${start}`);
  }
  return { user_id: userId, kind };
}
