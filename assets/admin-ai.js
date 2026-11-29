/* Book Homes admin: "AI customers" tab (BookHomes AI, 29 Nov 2026).
   Accounts with plan, listings, MRR, credits balance and credits used, last AI check; totals at the top; engine and
   AI writer status (which keys are set). Read-only. Data: bookhomes-ai admin_list (admin + 2-step on the server).
   Needs window.BHAdmin.fn from admin/index.html. */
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
  }, function(e){ box.innerHTML = '<div class="card"><div class="msg err">' + esc(e.message) + "</div></div>"; });
}
var tab = $('nav.tabs [data-tab="mpai"]'); if (tab) tab.addEventListener("click", load);
})();
