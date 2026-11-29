// POST /functions/v1/bookhomes-ai-cron   BookHomes AI worker (pg_cron hourly, header x-cron-secret). verify_jwt off.
// Each call does a small batch within about 100 seconds:
//   1. re-sync BookHomes AI subscriptions from Stripe once a day (status, quantity, new period -> monthly Pro credits),
//      so plans stay right even before a webhook signing secret is set
//   2. weekly AI visibility check for Pro listings (only with at least one engine key)
//   3. Agent Autopilot (weekly, per listing): drafts a social post, a Google Business Profile post, a Meta ad set and a
//      guide page, plus a visibility report. Everything is saved as a draft for the host to approve; nothing is posted.
//   4. training data (docs/ai/DATA.md): check outcomes are recorded after each check; nightly the learned examples are
//      re-ranked and withdrawn rows older than 30 days are purged; the fine-tune scaffold runs only with FINETUNE_API_KEY.
// Source: github.com/elidzialo/zermatt-lodge supabase/functions/bookhomes-ai-cron (deployed pinned by commit).
import { adminClient, stripeClient } from "../_shared/util.ts";
import { handle, HttpError, jsonRes, sql } from "../_shared/bh.ts";
import { sendLogged } from "../_shared/mailer.ts";
import { adminNotice } from "../_shared/bh_emails.ts";
import { finetuneTick, nightly, recordCheck } from "../_shared/bh_ai_collect.ts";
import { aiSettings, applySubscription, engines, generate, rescore, runCheck, SITE, weeklyReport, writerKey } from "../_shared/bh_ai.ts";

// deno-lint-ignore no-explicit-any
type J = any;

Deno.serve(handle(async (req) => {
  const given = req.headers.get("x-cron-secret") ?? "";
  const row = await sql`select value #>> '{}' as v from bookhomes.settings where key = 'cron_secret'`;
  if (!row.length || !given || given !== row[0].v) throw new HttpError(401, "Not allowed");
  const t0 = Date.now(), done: string[] = [];
  const s = await aiSettings();
  if (!s.enabled) return jsonRes({ ok: true, paused: true });

  // 1. subscriptions
  const subs = await sql`select stripe_subscription_id, user_id from bookhomes.ai_subscriptions where status not in ('canceled', 'incomplete_expired')
                          and synced_at < now() - interval '20 hours' order by synced_at limit 10`;
  if (subs.length) {
    const stripe = stripeClient();
    for (const x of subs) {
      try { await applySubscription(await stripe.subscriptions.retrieve(x.stripe_subscription_id), x.user_id); done.push("sub"); }
      catch (e) { console.error("ai sub sync", x.stripe_subscription_id, (e as Error).message); }
    }
  }

  // 2. weekly checks
  if (engines(s).length) {
    const due = await sql`select l.* from bookhomes.ai_listings l join bookhomes.ai_accounts a on a.user_id = l.user_id
                           where l.status = 'active' and a.plan = 'pro' and (l.last_check_at is null or l.last_check_at < now() - interval '7 days')
                           order by l.last_check_at nulls first limit 3`;
    for (const l of due) {
      if (Date.now() - t0 > 60000) break;
      try { const r = await runCheck(l, s); await recordCheck(l, r.run_id); done.push("check"); } catch (e) { console.error("ai weekly check", l.id, (e as Error).message); }
    }
  }

  // 3. autopilot
  const auto = await sql`select l.*, a.email from bookhomes.ai_listings l join bookhomes.ai_accounts a on a.user_id = l.user_id
                          where l.status = 'active' and a.autopilot and a.plan = 'pro' and (l.last_autopilot_at is null or l.last_autopilot_at < now() - interval '7 days')
                          order by l.last_autopilot_at nulls first limit 2`;
  for (const l of auto) {
    if (Date.now() - t0 > 70000) break;
    await sql`update bookhomes.ai_listings set last_autopilot_at = now() where id = ${l.id}`;
    const acct = (await sql`select * from bookhomes.ai_accounts where user_id = ${l.user_id}`)[0];
    let made = 0;
    await rescore(l);
    await weeklyReport({ ...l, score: (await sql`select score from bookhomes.ai_listings where id = ${l.id}`)[0].score });
    made++;
    if (writerKey()) {
      for (const type of ["social", "gbp_post", "meta_ads", "guide"]) {
        if (Date.now() - t0 > 100000) break;
        try { const r: J = await generate(acct, l, type, "autopilot", s); if (r.output) made++; } catch (e) { console.warn("autopilot draft failed", l.id, type, (e as Error).message); }
      }
    }
    try {
      await sendLogged(adminClient(), { toRole: "guest", to: l.email, template: "bh_ai_autopilot", email: adminNotice(`Your weekly BookHomes AI drafts - ${l.name}`.slice(0, 120), [
        `Agent Autopilot has prepared ${made} draft${made === 1 ? "" : "s"} for ${l.name}${writerKey() ? "" : " (the visibility report; the AI writer switches on soon)"}.`,
        "Nothing has been posted anywhere. Open BookHomes AI to read, approve and copy them.",
      ], SITE, "/ai/app") });
    } catch (e) { console.warn("autopilot email failed", (e as Error).message); }
    done.push("autopilot");
  }
  // 4. training data: learned examples + purge (once a day), fine-tune scaffold (does nothing without its secrets)
  if (Date.now() - t0 < 110000) {
    try { done.push(...await nightly()); } catch (e) { console.error("ai data nightly", (e as Error).message); }
    try { done.push(...await finetuneTick()); } catch (e) { console.error("ai finetune tick", (e as Error).message); }
  }
  return jsonRes({ ok: true, steps: done, ms: Date.now() - t0 });
}));
