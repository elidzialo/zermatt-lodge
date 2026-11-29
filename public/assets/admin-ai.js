/* Book Homes admin: "AI customers" tab (BookHomes AI, 29 Nov 2026).
   Accounts with plan, listings, MRR, credits balance and credits used, last AI check; totals at the top; engine and
   AI writer status (which keys are set). Read-only. Data: bookhomes-ai admin_list (admin + 2-step on the server).
   Needs window.BHAdmin.fn from admin/index.html.
   "AI data" panel (training data, docs/ai/DATA.md): counts by provenance and task, notice / opt-out rate, learned examples in
   use, fine-tune status, and an Export (JSONL) button. Pure Claude-written text is left out unless the box is ticked. */
(function(){
"use strict";
var $ = function(s, r){ return (r || document).querySelector(s); };
function esc(v){ return String(v == null ? "" : v).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
function money(p){ return new Intl.NumberFormat("en-GB", {style: "currency", currency: "GBP"}).format((+p || 0) / 100); }
var fmt = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short", year: "2-digit"});
function dt(s){ return s ? fmt.format(new Date(s)) : "-"; }
var st = document.createElement("style");
st.textContent = ".ai-t{width:100%;border-collapse:collapse;font-size:14px}.ai-t th,.ai-t td{text-align:left;padding:9px 8px;border-bottom:1px solid #eee;vertical-align:top;word-break:break-word}" +
  ".ai-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:14px}.ai-k div{border:1px solid #e6e6e6;border-radius:12px;padding:12px}.ai-k b{display:block;font-size:22px}" +
  ".ai-e{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.ai-e span{font-size:12.5px;font-weight:700;border-radius:999px;padding:2px 10px;background:#eee;color:#555}.ai-e span.on{background:#e9f1ec;color:#1f4d3a}" +
  ".ai-d{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-top:10px}.ai-d label{font-size:13.5px;display:flex;flex-direction:column;gap:4px}.ai-d label.ck{flex-direction:row;align-items:center}" +
  ".ai-d select,.ai-d input[type=date]{min-height:38px;border:1px solid #ccc;border-radius:8px;padding:4px 8px;font:inherit}" +
  "@media(max-width:760px){.ai-t .hm{display:none}}";
document.head.appendChild(st);
function load(){
  var box = $("#aiAdmin"); if (!box || !window.BHAdmin) return;
  window.BHAdmin.fn("bookhomes-ai", {action: "admin_list"}).then(function(j){
    var t = j.totals, c = j.config;
    box.innerHTML = '<div class="card"><div class="ai-k"><div>Accounts<b>' + t.accounts + '</b></div><div>Pro<b>' + t.pro + '</b></div><div>Autopilot<b>' + t.autopilot + '</b></div><div>MRR<b>' + money(t.mrr_pence) + '</b></div><div>Credits used<b>' + t.credits_used + "</b></div></div>" +
      '<p class="muted" style="font-size:13.5px">AI writer: <b>' + (c.writer_ready ? "on" : "off (set ANTHROPIC_API_KEY)") + '</b>. AI checks:</p><div class="ai-e">' + c.engines.map(function(e){ return '<span class="' + (e.on ? "on" : "") + '">' + esc(e.label) + (e.on ? "" : " off") + "</span>"; }).join("") + "</div>" +
      '<table class="ai-t"><thead><tr><th>Email</th><th>Plan</th><th class="hm">Listings</th><th>MRR</th><th class="hm">Credits</th><th>Used</th><th class="hm">Last check</th><th class="hm">Joined</th></tr></thead><tbody>' +
      (j.accounts.length ? j.accounts.map(function(a){ return "<tr><td>" + esc(a.email) + "</td><td>" + (a.plan === "pro" ? "Pro x" + a.pro_quantity : "Free") + (a.autopilot ? " + Autopilot" : "") + '</td><td class="hm">' + a.listings + "</td><td>" + money(a.mrr_pence) + '</td><td class="hm">' + a.credits + "</td><td>" + a.credits_used + '</td><td class="hm">' + dt(a.last_check) + '</td><td class="hm">' + dt(a.created_at) + "</td></tr>"; }).join("") : '<tr><td colspan="8" class="muted">No BookHomes AI accounts yet.</td></tr>') +
      "</tbody></table></div>";
    loadData();
  }, function(e){ box.innerHTML = '<div class="card"><div class="msg err">' + esc(e.message) + "</div></div>"; });
}
var PROV = {customer_original: "Customer written", customer_edited: "Customer edited", claude_generated: "Claude written", engine_check_result: "AI check results"};
function loadData(){
  var box = $("#aiAdmin"); if (!box) return;
  var el = document.createElement("div"); el.className = "card"; el.id = "aiData"; el.innerHTML = '<h3 style="margin-top:0">AI data</h3><p class="muted">Loading...</p>';
  box.appendChild(el);
  window.BHAdmin.fn("bookhomes-ai", {action: "admin_data_stats"}).then(function(j){
    var a = j.accounts || {}, ft = j.finetune || {}, rate = a.total ? Math.round(100 * a.collecting / a.total) : 0;
    var prov = {}, task = {}, total = 0;
    (j.by || []).forEach(function(r){ prov[r.provenance] = (prov[r.provenance] || 0) + r.n; task[r.task_type] = (task[r.task_type] || 0) + r.n; total += r.n; });
    var tasks = Object.keys(task).sort();
    var ftLine = !ft.key_set || !ft.provider_supported ? "waiting for the provider key (secrets FINETUNE_PROVIDER and FINETUNE_API_KEY)" + (ft.need_more ? " and " + ft.need_more + " more examples" : "")
      : !ft.enabled ? "switched off in settings" : ft.need_more ? "waiting for " + ft.need_more + " more examples (" + ft.eligible + " of " + ft.min_examples + ")"
      : ft.state && ft.state.job_id ? "job " + esc(ft.state.job_id) + ": " + esc(ft.state.status || "-") + (ft.state.model_id ? ", model " + esc(ft.state.model_id) : "") : "ready, starts on the next worker run";
    el.innerHTML = '<h3 style="margin-top:0">AI data</h3><div class="ai-k"><div>Records<b>' + total + "</b></div><div>Data on<b>" + rate + "%</b><small class=\"muted\">" + (a.collecting || 0) + " of " + (a.total || 0) + " accounts</small></div><div>Opted out<b>" + (a.opted_out || 0) + "</b></div><div>Not yet notified<b>" + (a.no_notice || 0) + "</b></div><div>Withdrawn rows<b>" + (j.withdrawn || 0) + "</b></div></div>" +
      '<p style="font-size:14px;margin:6px 0"><b>Learning:</b> ' + (j.learned_total || 0) + " winning examples in use" + (j.state && j.state.learned_at ? " (refreshed " + dt(j.state.learned_at) + ")" : "") + ". <b>Fine-tune:</b> " + ftLine + ".</p>" +
      (ft.state && ft.state.error ? '<p class="msg err" style="font-size:13px">Last fine-tune error: ' + esc(ft.state.error) + "</p>" : "") +
      '<table class="ai-t"><thead><tr><th>Task</th>' + Object.keys(PROV).map(function(p){ return "<th>" + PROV[p] + "</th>"; }).join("") + "</tr></thead><tbody>" +
      (tasks.length ? tasks.map(function(t){ return "<tr><td>" + esc(t) + "</td>" + Object.keys(PROV).map(function(p){ var r = (j.by || []).filter(function(x){ return x.task_type === t && x.provenance === p; })[0]; return "<td>" + (r ? r.n : 0) + "</td>"; }).join("") + "</tr>"; }).join("") : '<tr><td colspan="5" class="muted">No training records yet.</td></tr>') +
      "</tbody></table>" +
      '<div class="ai-d"><label>Format<select id="axF"><option value="chat">Fine-tuning chat (JSONL)</option><option value="raw">All records with metrics (JSONL)</option></select></label>' +
      '<label>Task<select id="axT"><option value="">All</option>' + tasks.map(function(t){ return "<option>" + esc(t) + "</option>"; }).join("") + "</select></label>" +
      '<label>From<input type="date" id="axS"></label><label class="ck"><input type="checkbox" id="axC"> Include Claude-written text</label>' +
      '<button type="button" class="btn" id="axGo">Export</button></div><p class="muted" style="font-size:12.5px">Claude-written text stays out by default (Anthropic terms: no training competing models without approval). Get legal advice before ticking the box. Opted-out and withdrawn data is never exported.</p>';
    $("#axGo").addEventListener("click", exportData);
  }, function(e){ el.innerHTML = '<h3 style="margin-top:0">AI data</h3><div class="msg err">' + esc(e.message) + "</div>"; });
}
function exportData(){
  var b = $("#axGo"), inc = $("#axC").checked;
  if (inc && !confirm("Include Claude-written text? Only do this for uses Anthropic's terms allow (not training a competing model) or after written approval.")) return;
  b.disabled = true; b.textContent = "Exporting...";
  window.BHAdmin.fn("bookhomes-ai", {action: "admin_data_export", format: $("#axF").value, task_type: $("#axT").value || undefined, since: $("#axS").value || undefined, include_claude_outputs: inc}).then(function(j){
    b.disabled = false; b.textContent = "Export";
    if (!j.count) return alert("No records match.");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([j.jsonl], {type: "application/x-ndjson"})); a.download = j.filename; document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }, function(e){ b.disabled = false; b.textContent = "Export"; alert(e.message); });
}
var tab = $('nav.tabs [data-tab="mpai"]'); if (tab) tab.addEventListener("click", load);
})();
