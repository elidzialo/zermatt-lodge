// BookHomes AI training data collection, learning and fine-tune scaffold (Deno; DB). Pure logic: bh_ai_data.ts. See docs/ai/DATA.md.
// Collects only for accounts that were shown the notice and have not opted out (Settings: "Use my data to improve BookHomes AI").
// Everything here is best effort: a failure is logged and never breaks the customer's action.
import { optionalEnv } from "./base.ts";
import { getSetting, sql } from "./bh.ts";
import {
  areaOf, editRatio, EDITABLE, exportLine, features, fewShotBlock, looksPersonal, NOTICE_VERSION, outputText, type Provenance, scrub, SCRUB_VERSION, wasEdited,
} from "./bh_ai_data.ts";

// deno-lint-ignore no-explicit-any
type J = any;
const MAXT = 8000;

async function setSetting(key: string, value: J) {
  await sql`insert into bookhomes.settings (key, value, updated_at, updated_by) values (${key}, ${sql.json(value)}, now(), 'bookhomes-ai')
            on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = 'bookhomes-ai'`;
}

// ----------------------------------------------------------------------------- notice and opt-out
export async function dataPrefs(userId: string) {
  const a = (await sql`select training_opt_out, training_opt_out_at, notice_version, notice_shown_at from bookhomes.ai_accounts where user_id = ${userId}`)[0] || {};
  return { use_data: !a.training_opt_out, opt_out_at: a.training_opt_out_at ?? null, notice_version: a.notice_version ?? null, notice_shown_at: a.notice_shown_at ?? null,
    current_notice: NOTICE_VERSION, needs_notice: a.notice_version !== NOTICE_VERSION };
}
export async function noticeShown(userId: string, source: string) {
  const src = ["signup", "banner", "settings"].includes(source) ? source : "banner";
  const r = await sql`update bookhomes.ai_accounts set notice_version = ${NOTICE_VERSION}, notice_shown_at = now(), updated_at = now()
                      where user_id = ${userId} and notice_version is distinct from ${NOTICE_VERSION} returning user_id`;
  if (r.length) await sql`insert into bookhomes.ai_data_events (user_id, event, notice_version, source) values (${userId}, 'notice_shown', ${NOTICE_VERSION}, ${src})`;
}
export async function setUseData(userId: string, use: boolean) {
  if (use) {
    const r = await sql`update bookhomes.ai_accounts set training_opt_out = false, training_opt_out_at = null, updated_at = now() where user_id = ${userId} and training_opt_out returning user_id`;
    if (r.length) await sql`insert into bookhomes.ai_data_events (user_id, event, notice_version, source) select ${userId}, 'opt_in', notice_version, 'settings' from bookhomes.ai_accounts where user_id = ${userId}`;
    return { withdrawn: 0 };
  }
  const r = await sql`select bookhomes.ai_data_opt_out(${userId}::uuid, 'settings') as n`;
  return { withdrawn: Number(r[0]?.n || 0) };
}

// ----------------------------------------------------------------------------- collection
async function collector(userId: string): Promise<{ names: string[] } | null> {
  const a = (await sql`select email, name, training_opt_out, notice_shown_at from bookhomes.ai_accounts where user_id = ${userId}`)[0];
  if (!a || a.training_opt_out || !a.notice_shown_at) return null;
  return { names: [a.email, a.name].filter(Boolean) };
}
const clip = (t: string | null) => (t ? t.slice(0, MAXT) : null);
async function latestRate(listingId: number): Promise<{ rate: number | null; run_at: string | null }> {
  const r = await sql`select run_id, max(run_at) run_at, count(*) filter (where mentioned is not null)::int asked, count(*) filter (where mentioned)::int hit
                      from bookhomes.ai_checks where listing_id = ${listingId} group by run_id order by max(run_at) desc limit 1`;
  if (!r.length || !r[0].asked) return { rate: null, run_at: r[0]?.run_at ?? null };
  return { rate: Math.round((r[0].hit / r[0].asked) * 1000) / 1000, run_at: r[0].run_at };
}
interface Rec { userId: string; l: J; provenance: Provenance; task: string; before?: string | null; after?: string | null; outcome: J; ref?: string | null }
async function insert(r: Rec, names: string[]) {
  const ctx = { names, home: r.l.name };
  let before = r.before ? scrub(r.before, ctx) : null, after = r.after ? scrub(r.after, ctx) : null;
  if (before && looksPersonal(before)) before = null; // the scrubber missed something: drop the text rather than store it
  if (after && looksPersonal(after)) after = null;
  const f = features(r.l, ctx);
  await sql`insert into bookhomes.ai_training_examples (account_hash, listing_hash, ref_hash, area, property_type, bedrooms, features, before_text, after_text,
              provenance, task_type, outcome, scrub_version, notice_version)
            values (bookhomes.ai_data_hash('acct', ${r.userId}), bookhomes.ai_data_hash('listing', ${String(r.l.id)}), ${r.ref ? sql`bookhomes.ai_data_hash('ref', ${r.ref})` : null},
              ${areaOf(r.l.area)}, ${r.l.type ?? null}, ${r.l.bedrooms ?? null}, ${sql.json(f)}, ${clip(before)}, ${clip(after)}, ${r.provenance}, ${r.task},
              ${sql.json(r.outcome)}, ${SCRUB_VERSION}, ${NOTICE_VERSION})
            on conflict (ref_hash) do update set after_text = excluded.after_text, before_text = excluded.before_text, provenance = excluded.provenance,
              features = excluded.features, outcome = bookhomes.ai_training_examples.outcome || excluded.outcome, updated_at = now()
              where not bookhomes.ai_training_examples.withdrawn`;
}
const safe = (what: string, p: Promise<unknown>) => p.catch((e) => console.warn("ai data", what, (e as Error).message.slice(0, 200)));

/** (a) listing snapshot: on add, and on edits that change the customer's own description. */
export function recordListing(userId: string, row: J, prev: J | null, score: J) {
  return safe("listing", (async () => {
    const c = await collector(userId);
    if (!c) return;
    const desc = String(row.details?.description || ""), old = prev ? String(prev.details?.description || "") : null;
    if (prev && !wasEdited(old || "", desc) && JSON.stringify(prev.details || {}) === JSON.stringify(row.details || {})) return;
    const m = await latestRate(row.id);
    await insert({ userId, l: { ...row, score: score?.score ?? row.score, score_detail: score ?? row.score_detail }, provenance: "customer_original", task: "listing",
      before: prev ? old : null, after: desc || null,
      outcome: { event: prev ? "edit" : "add", score_before: prev ? prev.score ?? null : null, score_after: score?.score ?? null, mention_before: m.rate, before_run_at: m.run_at, at: new Date().toISOString() } }, c.names);
  })());
}
/** (b) a draft the customer approved (as is, or edited) or deleted. */
export function recordDecision(userId: string, o: J, l: J, decision: "approved" | "edited" | "deleted") {
  return safe("decision", (async () => {
    if (o.type === "report") return;
    const c = await collector(userId);
    if (!c) return;
    const gen = outputText(o.type, o.content);
    const edited = decision === "edited" && !!o.final_text && wasEdited(gen, o.final_text);
    const m = await latestRate(l.id);
    await insert({ userId, l, ref: `output:${o.id}`, task: o.type, provenance: edited ? "customer_edited" : "claude_generated",
      before: edited ? gen : null, after: decision === "deleted" ? null : edited ? o.final_text : gen, // deleted drafts: the decision only, no text
      outcome: { decision: edited ? "edited" : decision === "deleted" ? "deleted" : "approved", source: o.source, edit_ratio: edited ? editRatio(gen, o.final_text) : 0,
        score_before: l.score ?? null, mention_before: m.rate, before_run_at: m.run_at, created: o.created_at, decided_at: new Date().toISOString() } }, c.names);
  })());
}
/** (c) after an AI check: store the outcome and fill in "after" numbers for the changes made since the previous check. */
export function recordCheck(l: J, runId: string | null) {
  return safe("check", (async () => {
    if (!runId) return;
    const runs = await sql`select run_id, max(run_at) run_at, count(*) filter (where mentioned is not null)::int asked, count(*) filter (where mentioned)::int hit,
                             jsonb_object_agg(engine, mentioned) filter (where mentioned is not null) by_engine
                           from bookhomes.ai_checks where listing_id = ${l.id} group by run_id order by max(run_at) desc limit 2`;
    const cur = runs.find((x: J) => x.run_id === runId);
    if (!cur || !cur.asked) return;
    const prev = runs.find((x: J) => x.run_id !== runId);
    const rate = Math.round((cur.hit / cur.asked) * 1000) / 1000;
    const fresh = (await sql`select * from bookhomes.ai_listings where id = ${l.id}`)[0] || l;
    // outcomes for earlier changes on this listing (also for rows collected before an opt-in change; withdrawn rows are left alone)
    await sql`update bookhomes.ai_training_examples set outcome = outcome || ${sql.json({ mention_after: rate, after_run_at: cur.run_at, score_after_check: fresh.score ?? null })}
                 || case when outcome ? 'score_after' then '{}'::jsonb else jsonb_build_object('score_after', ${fresh.score ?? null}::int) end, updated_at = now()
              where listing_hash = bookhomes.ai_data_hash('listing', ${String(l.id)}) and not withdrawn and task_type <> 'check_outcome'
                and not (outcome ? 'mention_after') and coalesce(outcome->>'decision', '') <> 'deleted' and created_at < ${cur.run_at}`;
    const c = await collector(l.user_id);
    if (!c) return;
    const since = prev ? await sql`select task_type, count(*)::int n from bookhomes.ai_training_examples where listing_hash = bookhomes.ai_data_hash('listing', ${String(l.id)})
                                     and created_at between ${prev.run_at} and ${cur.run_at} and task_type <> 'check_outcome' group by task_type` : [];
    await insert({ userId: l.user_id, l: fresh, provenance: "engine_check_result", task: "check_outcome",
      outcome: { run_at: cur.run_at, asked: cur.asked, mentioned: cur.hit, mention_rate: rate, by_engine: cur.by_engine || {}, prev_rate: prev && prev.asked ? Math.round((prev.hit / prev.asked) * 1000) / 1000 : null,
        prev_run_at: prev?.run_at ?? null, score: fresh.score ?? null, changes_since_prev: Object.fromEntries(since.map((x: J) => [x.task_type, x.n])) } }, c.names);
  })());
}

// ----------------------------------------------------------------------------- learning: few-shot from winning examples
const SHOT_TASKS: Record<string, string[]> = { copy: ["copy", "listing"], qa_pack: ["qa_pack"], social: ["social"], meta_ads: ["meta_ads"], gbp_post: ["gbp_post"], guide: ["guide"] };
export async function fewShot(type: string, l: J): Promise<string> {
  try {
    const cfg = (await getSetting<J>("ai_app", {})) || {};
    if (cfg.learning === false) return "";
    const tasks = SHOT_TASKS[type];
    if (!tasks) return "";
    const n = Math.min(5, Math.max(3, Number(cfg.learning_examples) || 4));
    const rows = await sql`select text, area, property_type, bedrooms from bookhomes.ai_learned_examples
                           where task_type = any(${tasks}) and listing_hash is distinct from bookhomes.ai_data_hash('listing', ${String(l.id)})
                           order by (case when lower(property_type) = lower(${l.type ?? ""}) then 2 else 0 end)
                                  + (case when lower(area) = lower(${areaOf(l.area) ?? ""}) then 2 else 0 end)
                                  + (case when abs(coalesce(bedrooms, -9) - ${Number(l.bedrooms ?? -99)}) <= 1 then 1 else 0 end)
                                  + rank_score / 5 desc
                           limit ${n}`;
    return fewShotBlock(rows);
  } catch (e) {
    console.warn("ai data fewshot", (e as Error).message.slice(0, 200));
    return "";
  }
}

// ----------------------------------------------------------------------------- export (admin)
export interface ExportFilter { task_type?: string; provenance?: string[]; since?: string; until?: string; area?: string; include_claude_outputs?: boolean; format?: "chat" | "raw"; limit?: number }
const ISO = /^\d{4}-\d{2}-\d{2}/;
export async function exportRows(f: ExportFilter): Promise<{ lines: string[]; scanned: number }> {
  const prov = (f.provenance || []).filter((p) => ["customer_original", "customer_edited", "claude_generated", "engine_check_result"].includes(p));
  const lim = Math.min(20000, Math.max(1, Number(f.limit) || 5000));
  const rows = await sql`select * from bookhomes.ai_training_examples e
    where not e.withdrawn and e.account_hash in (select account_hash from bookhomes.ai_data_active_accounts())
      ${f.task_type ? sql`and e.task_type = ${String(f.task_type).slice(0, 40)}` : sql``}
      ${prov.length ? sql`and e.provenance = any(${prov})` : sql``}
      ${f.since && ISO.test(f.since) ? sql`and e.created_at >= ${f.since}` : sql``}
      ${f.until && ISO.test(f.until) ? sql`and e.created_at < ${f.until}` : sql``}
      ${f.area ? sql`and lower(e.area) like ${"%" + String(f.area).toLowerCase().slice(0, 60) + "%"}` : sql``}
    order by e.id limit ${lim}`;
  const lines = rows.map((r: J) => exportLine(r, { include_claude_outputs: f.include_claude_outputs === true, format: f.format === "raw" ? "raw" : "chat" })).filter(Boolean) as string[];
  return { lines, scanned: rows.length };
}

// ----------------------------------------------------------------------------- stats (admin)
export async function dataStats() {
  const by = await sql`select provenance, task_type, count(*)::int n from bookhomes.ai_training_examples where not withdrawn group by 1, 2 order by 1, 2`;
  const acc = (await sql`select count(*)::int total, count(*) filter (where not training_opt_out and notice_shown_at is not null)::int collecting,
                           count(*) filter (where training_opt_out)::int opted_out, count(*) filter (where notice_shown_at is null)::int no_notice from bookhomes.ai_accounts`)[0];
  const w = (await sql`select count(*)::int n from bookhomes.ai_training_examples where withdrawn`)[0].n;
  const learned = await sql`select task_type, count(*)::int n from bookhomes.ai_learned_examples group by 1 order by 1`;
  return { by, accounts: acc, withdrawn: w, learned, learned_total: learned.reduce((n: number, x: J) => n + x.n, 0),
    state: (await getSetting<J>("ai_data_state", {})) || {}, finetune: await finetuneStatus() };
}

// ----------------------------------------------------------------------------- nightly jobs (cron)
export async function nightly(): Promise<string[]> {
  const done: string[] = [];
  const st = (await getSetting<J>("ai_data_state", {})) || {};
  if (st.learned_at && Date.now() - Date.parse(st.learned_at) < 20 * 3600 * 1000) return done;
  const n = (await sql`select bookhomes.ai_refresh_learned() as n`)[0].n;
  const purged = (await sql`delete from bookhomes.ai_training_examples where withdrawn and withdrawn_at < now() - interval '30 days'`).count ?? 0;
  await setSetting("ai_data_state", { ...st, learned_at: new Date().toISOString(), learned_count: Number(n), purged_last: Number(purged) });
  done.push("learned");
  return done;
}

// ----------------------------------------------------------------------------- automatic fine-tune scaffold
// Runs only with secrets FINETUNE_API_KEY (+ FINETUNE_PROVIDER or settings ai_app.finetune.provider) and enough eligible examples.
// Eligible: customer_original (and customer_edited only if ai_app.finetune.include_customer_edited is true). Never claude_generated.
const PROVIDERS: Record<string, { files: string; jobs: string; model: string }> = {
  openai: { files: "https://api.openai.com/v1/files", jobs: "https://api.openai.com/v1/fine_tuning/jobs", model: "gpt-4.1-mini-2025-04-14" },
  together: { files: "https://api.together.xyz/v1/files/upload", jobs: "https://api.together.xyz/v1/fine-tunes", model: "meta-llama/Meta-Llama-3.1-8B-Instruct-Reference" },
};
async function ftConfig() {
  const cfg = ((await getSetting<J>("ai_app", {})) || {}).finetune || {};
  const provider = String(optionalEnv("FINETUNE_PROVIDER") || cfg.provider || "").toLowerCase();
  const prov = ["customer_original", ...(cfg.include_customer_edited === true ? ["customer_edited"] : [])];
  return { cfg, provider, key: optionalEnv("FINETUNE_API_KEY"), min: Math.max(50, Number(cfg.min_examples) || 1000), prov, model: String(cfg.base_model || PROVIDERS[provider]?.model || "") };
}
async function eligibleCount(prov: string[]): Promise<number> {
  return (await sql`select count(*)::int n from bookhomes.ai_training_examples where not withdrawn and provenance = any(${prov}) and task_type <> 'check_outcome'
                     and length(coalesce(after_text, '')) >= 40 and account_hash in (select account_hash from bookhomes.ai_data_active_accounts())`)[0].n;
}
export async function finetuneStatus() {
  const c = await ftConfig();
  const st = (await getSetting<J>("ai_finetune_state", {})) || {};
  const n = await eligibleCount(c.prov);
  const ready = !!c.key && !!PROVIDERS[c.provider] && c.cfg.enabled !== false;
  return { provider: c.provider || null, provider_supported: !!PROVIDERS[c.provider], key_set: !!c.key, enabled: c.cfg.enabled !== false, eligible: n, min_examples: c.min,
    need_more: Math.max(0, c.min - n), ready, base_model: c.model || null, include_customer_edited: c.prov.includes("customer_edited"), state: st };
}
async function call(url: string, key: string, init: RequestInit) {
  const r = await fetch(url, { ...init, headers: { authorization: `Bearer ${key}`, ...(init.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${t.slice(0, 200)}`);
  return JSON.parse(t);
}
export async function finetuneTick(): Promise<string[]> {
  const c = await ftConfig();
  if (!c.key || !PROVIDERS[c.provider] || c.cfg.enabled === false || !c.model) return [];
  const P = PROVIDERS[c.provider];
  const st = (await getSetting<J>("ai_finetune_state", {})) || {};
  if (st.checked_at && Date.now() - Date.parse(st.checked_at) < 6 * 3600 * 1000) return [];
  const save = (v: J) => setSetting("ai_finetune_state", { ...st, ...v, checked_at: new Date().toISOString() });
  try {
    if (st.job_id && !["succeeded", "failed", "cancelled", "completed", "error"].includes(String(st.status))) {
      const j = await call(`${P.jobs}/${encodeURIComponent(st.job_id)}`, c.key, { method: "GET" });
      await save({ status: j.status, model_id: j.fine_tuned_model || j.output_name || st.model_id || null });
      return ["finetune_poll"];
    }
    const n = await eligibleCount(c.prov);
    if (n < c.min || (st.examples && n < Number(st.examples) * 1.5)) { await save({ eligible: n }); return []; }
    const rows = await sql`select * from bookhomes.ai_training_examples where not withdrawn and provenance = any(${c.prov}) and task_type <> 'check_outcome'
                           and account_hash in (select account_hash from bookhomes.ai_data_active_accounts()) order by id desc limit 20000`;
    const jsonl = rows.map((r: J) => exportLine(r, { format: "chat" })).filter(Boolean).map((l: string) => { const x = JSON.parse(l); delete x.metadata; return JSON.stringify(x); }).join("\n") + "\n";
    const fd = new FormData();
    fd.append("purpose", "fine-tune");
    if (c.provider === "together") fd.append("file_name", `bookhomes-ai-${Date.now()}.jsonl`);
    fd.append("file", new Blob([jsonl], { type: "application/jsonl" }), `bookhomes-ai-${Date.now()}.jsonl`);
    const file = await call(P.files, c.key, { method: "POST", body: fd });
    const job = await call(P.jobs, c.key, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ training_file: file.id, model: c.model }) });
    await save({ job_id: job.id, file_id: file.id, provider: c.provider, base_model: c.model, status: job.status || "queued", examples: rows.length, started_at: new Date().toISOString(), model_id: null, error: null });
    return ["finetune_start"];
  } catch (e) {
    console.error("ai finetune", (e as Error).message.slice(0, 300));
    await save({ error: (e as Error).message.slice(0, 300) });
    return [];
  }
}
export { EDITABLE };
