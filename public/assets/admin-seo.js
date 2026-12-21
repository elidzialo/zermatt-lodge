/* Book Homes admin: SEO Boost tab (25 Nov 2026).
   Orders list (status, package, price, pages, AI cost), order panel (questionnaire facts, keyword set and its source,
   pages and answers with the facts each one uses, history), actions: Approve (first pages go live at the next build,
   then 2-3 a day), Send back to host, Publish next batch now, Retry, Cancel (with or without a full Stripe refund),
   edit / remove / take down answers and pages, and Settings (package prices and page counts, cap per listing, model).
   Everything goes through bookhomes-seo (admin + 2-step checked on the server, every change audit-logged).
   Needs window.BHAdmin.fn from admin/index.html. */
(function(){
"use strict";
var $ = function(s, r){ return (r || document).querySelector(s); };
function esc(v){ return String(v == null ? "" : v).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
function money(p){ return new Intl.NumberFormat("en-GB", {style: "currency", currency: "GBP"}).format((+p || 0) / 100); }
var fmtT = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London"});
function tfmt(s){ return s ? fmtT.format(new Date(s)) : "-"; }
function api(body){ if (!window.BHAdmin || !window.BHAdmin.fn) return Promise.reject(new Error("Admin is still loading.")); return window.BHAdmin.fn("bookhomes-seo", body); }
function toast(t){ var o = $(".toast"); if (o) o.remove(); var d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(function(){ d.remove(); }, 4500); }
var CSS = ".sa-t{width:100%;border-collapse:collapse;font-size:14px}.sa-t th,.sa-t td{text-align:left;padding:9px 8px;border-bottom:1px solid #eee;vertical-align:top}" +
  ".sa-t tr[data-o]{cursor:pointer}.sa-t tr[data-o]:hover{background:#f7f7f7}.sa-st{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:2px 9px;background:#eef2ef;color:#1F4D3A}" +
  ".sa-st.warn{background:#fff3e0;color:#8a4b00}.sa-st.bad{background:#fdeceb;color:#b42318}.sa-acts{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}" +
  ".sa-pg{border:1px solid #e6e6e6;border-radius:12px;padding:12px 14px;margin:10px 0}.sa-pg.off,.sa-it.off{opacity:.5}.sa-it{border-top:1px solid #f2f2f2;padding:8px 0}" +
  ".sa-it p{margin:4px 0;white-space:pre-line;font-size:14px;line-height:1.5}.sa-f{font-size:12.5px;color:#6a6a6a}.sa-kw{columns:3;font-size:13px;margin:6px 0}.sa-kw li{break-inside:avoid}" +
  ".sa-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;align-items:end}.sa-g label{display:block;font-size:13.5px;font-weight:600}.sa-g input{width:100%;margin-top:4px}" +
  ".sa-g input[type=number],.sa-g input[type=text]{height:44px;border:1px solid #c4c4c4;border-radius:10px;padding:0 12px;background:#fff;font-variant-numeric:tabular-nums}.sa-g input:focus{border-color:var(--brand,#1f4d3a);outline:2px solid var(--brand-tint,#e9f1ec);outline-offset:0}" +
  ".sa-g label:has(input[type=checkbox]){display:flex;align-items:center;gap:8px;min-height:44px}.sa-g input[type=checkbox]{width:20px!important;height:20px;margin:0;accent-color:var(--brand,#1f4d3a)}.sa-g .btn{min-height:44px}" +
  "#seoPanel{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.4);overflow:auto;padding:20px}#seoPanel .card{max-width:980px;margin:0 auto}" +
  ".sa-ask{border:1px solid #f0dfbf;background:#fbf6ec;border-radius:14px;padding:14px 16px;margin:0 0 12px;max-width:560px}.sa-ask b{display:block;font-size:15.5px}.sa-ask p{margin:4px 0 0;font-size:14px;color:#4a3a1e;line-height:1.45}" +
  ".sa-ask label{display:block;font-size:13.5px;font-weight:600;margin:8px 0 4px}.sa-ask textarea{width:100%;min-height:96px;border:1px solid #d9d4c7;border-radius:10px;padding:10px;font:inherit;font-size:14.5px;box-sizing:border-box}.sa-ask textarea:focus{outline:2px solid var(--brand,#1f4d3a);outline-offset:1px}" +
  ".sa-ask .sa-acts{margin:12px 0 0}.sa-ask .btn{min-height:44px}" +
  ".sa-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:4px 0 14px}.sa-tile{border:1px solid var(--line,#e6e6e6);border-radius:12px;padding:12px 14px;min-width:0}" +
  ".sa-tile small{display:block;font-size:12.5px;font-weight:600;color:var(--muted,#6a6a6a)}.sa-tile b{display:block;font-size:24px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;margin-top:2px}" +
  ".sa-tile span{display:block;font-size:12.5px;color:var(--muted,#6a6a6a);margin-top:2px}.sa-tile.hot{border-color:var(--accent,#c8873a);background:var(--accent-tint,#f8efe3)}.sa-tile.hot b{color:var(--accent-ink,#8a5a1f)}" +
  ".sa-sub{font-size:12.5px;font-weight:700;color:var(--muted,#6a6a6a);margin:0 0 8px;text-transform:none}.sa-funnel{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px;color:var(--ink-2,#3d3d3d)}.sa-funnel b{font-variant-numeric:tabular-nums;color:var(--ink,#222)}" +
  ".sa-hd{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:4px}.sa-hd h2{margin:0!important}.sa-n{display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:999px;background:var(--accent,#c8873a);color:#1b1307;font-size:12.5px;font-weight:800;padding:0 7px}" +
  ".sa-rf{border:1px solid var(--line,#e6e6e6);border-radius:14px;padding:16px;margin-top:12px}.sa-rf .sa-where{font-size:12.5px;color:var(--muted,#6a6a6a);margin:0 0 2px}.sa-rf .sa-q{font-size:15.5px;font-weight:700;margin:0 0 12px;line-height:1.35}" +
  ".sa-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}.sa-col{min-width:0}.sa-lab{display:block;font-size:12.5px;font-weight:700;color:var(--muted,#6a6a6a);margin-bottom:6px}" +
  ".sa-old{background:var(--soft,#f7f7f7);border-radius:10px;padding:10px 12px;font-size:14px;line-height:1.55;color:var(--ink-2,#3d3d3d);margin:0}.sa-old del{background:#fdeceb;color:#b42318;text-decoration:line-through;border-radius:3px;padding:0 2px}" +
  ".sa-rf textarea{display:block;width:100%;min-height:120px;border:1px solid #c4c4c4;border-radius:10px;padding:10px 12px;font-size:14px;line-height:1.55;resize:vertical;background:#fff}.sa-rf textarea:focus{border-color:var(--brand,#1f4d3a);outline:2px solid var(--brand-tint,#e9f1ec);outline-offset:0}" +
  ".sa-fact{display:flex;gap:8px;align-items:flex-start;background:var(--brand-tint,#e9f1ec);color:var(--brand-ink,#163a2b);border-radius:10px;padding:9px 12px;font-size:13.5px;line-height:1.45;margin:0 0 12px}.sa-fact b{white-space:nowrap}" +
  ".sa-chg{font-size:12.5px;color:var(--muted,#6a6a6a);margin:8px 0 0}.sa-chg mark{background:var(--brand-tint,#e9f1ec);color:var(--brand-ink,#163a2b);font-weight:700;border-radius:4px;padding:1px 5px;margin-right:4px;display:inline-block}" +
  ".sa-warn{background:var(--accent-tint,#f8efe3);color:var(--accent-ink,#8a5a1f);border-radius:10px;padding:9px 12px;font-size:13.5px;margin:8px 0 0}.sa-rf .sa-acts{margin:12px 0 0;align-items:center}.sa-rf .sa-acts .btn{min-height:44px}.sa-rf .sa-acts small{font-size:12.5px;color:var(--muted,#6a6a6a)}" +
  ".sa-fn{list-style:none;margin:2px 0 0;padding:0;display:grid;gap:6px;max-width:640px}.sa-fn li{display:grid;grid-template-columns:170px minmax(0,1fr) 56px;grid-template-areas:'l b n' '. s s';align-items:center;column-gap:12px;font-size:14px}" +
  ".sa-fn .l{grid-area:l;color:var(--ink-2,#3d3d3d)}.sa-fn .b{grid-area:b;height:10px;border-radius:99px;background:#eef2ef;overflow:hidden}.sa-fn .b i{display:block;height:100%;border-radius:99px;background:var(--brand,#1f4d3a)}" +
  ".sa-fn li:last-child .b i{background:var(--accent,#c8873a)}.sa-fn b{grid-area:n;text-align:right;font-variant-numeric:tabular-nums}.sa-fn small{grid-area:s;font-size:12px;color:var(--muted,#6a6a6a);margin-top:-2px}.sa-fn small:empty{display:none}" +
  ".sa-fn0{font-size:14px;color:var(--muted,#6a6a6a);margin:0}.sa-funnel+.sa-sub{margin-top:18px}" +
  "@media(max-width:560px){.sa-fn li{grid-template-columns:minmax(0,1fr) 48px;grid-template-areas:'l n' 'b b' 's s';row-gap:4px}}" +
  "@media(max-width:900px){.sa-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.sa-two{grid-template-columns:1fr}}" +
  "@media(max-width:760px){.sa-t .hm{display:none}.sa-kw{columns:1}.sa-tile b{font-size:21px}.sa-rf{padding:14px 12px}.sa-rf .sa-acts .btn{width:100%}}";
var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
var WARN = {needs_setup: 1, failed: 1, admin_review: 1, cost_hold: 1}, BAD = {failed: 1, refunded: 1, cancelled: 1};
var LABEL = {checkout: "Paying", expired: "Not paid", paid: "Paid", needs_setup: "Needs AI key", researching: "Keyword research", planning: "Planning",
  writing: "Writing", host_review: "Host checking", admin_review: "To approve", publishing: "Going live", published: "All live", failed: "Failed", cost_hold: "Paused: AI cost cap", cancelled: "Cancelled", refunded: "Refunded"};
var PKG = {boost30: "Boost 30", boost90: "Boost 3 months", mini: "Mini", max: "Max"};
function pkg(k){ return PKG[k] || k; }
function nf(n){ return new Intl.NumberFormat("en-GB").format(+n || 0); }
function badge(s){ return '<span class="sa-st' + (BAD[s] ? " bad" : WARN[s] ? " warn" : "") + '">' + esc(LABEL[s] || s) + "</span>"; }
var D = null;

function load(){
  var box = $("#seoAdmin"); if (!box) return;
  api({action: "admin_list"}).then(function(j){ D = j; draw(); }, function(e){ box.innerHTML = '<div class="card"><div class="msg err">' + esc(e.message) + "</div></div>"; });
}
function draw(){
  var box = $("#seoAdmin"), s = D.settings, os = D.orders;
  var todo = os.filter(function(o){ return o.status === "admin_review"; }).length;
  var n = $("#mpSeoN"); if (n){ n.textContent = todo || ""; n.classList.toggle("hidden", !todo); }
  var paid = os.filter(function(o){ return o.paid_at && o.status !== "refunded"; });
  var rev = paid.reduce(function(a, o){ return a + (o.amount_paid_pence != null ? +o.amount_paid_pence : o.price_pence); }, 0), cost = paid.reduce(function(a, o){ return a + (+o.cost_usd || 0); }, 0);
  box.innerHTML = (D.key_set ? "" : '<div class="card"><div class="msg err"><b>ANTHROPIC_API_KEY is not set.</b> Paid orders wait as "Needs AI key" until it is added in Supabase > Edge Functions > Secrets, then they start on their own within 2 minutes.</div></div>') +
    boostCard(D.boost) + refreshCard(D.event_refresh) +
    '<div class="card"><h2>SEO Boost orders</h2><p class="muted">' + paid.length + " paid, " + money(rev) + " taken, AI cost about $" + cost.toFixed(2) + ". " + todo + " to approve.</p>" +
    (os.length ? '<table class="sa-t"><thead><tr><th>Listing</th><th>Package</th><th>Status</th><th class="hm">Pages</th><th class="hm">Keywords</th><th class="hm">AI cost</th><th class="hm">Created</th></tr></thead><tbody>' +
      os.map(function(o){
        return '<tr data-o="' + esc(o.id) + '"><td><b>' + esc(o.listing_title) + '</b><br><span class="sa-f">' + esc(o.host_email) + "</span></td><td>" + esc(pkg(o.package)) + " " + (o.paid_at && o.promo_code ? money(o.amount_paid_pence) + ' <span class="sa-f">(' + esc(o.promo_code) + ")</span>" : money(o.price_pence)) + "</td><td>" + badge(o.status) +
          (o.last_error ? '<br><span class="sa-f">' + esc(o.last_error.slice(0, 80)) + "</span>" : "") + '</td><td class="hm">' + o.live + " live / " + o.pages + " of " + o.pages_target + " (" + o.items + ' Q&As)</td><td class="hm">' + esc(o.keyword_source || "-") +
          '</td><td class="hm">$' + (+o.cost_usd || 0).toFixed(3) + '</td><td class="hm">' + tfmt(o.created_at) + "</td></tr>";
      }).join("") + "</tbody></table>" : '<p class="muted">No orders yet.</p>') + "</div>" +
    '<div class="card"><h2>Packages and settings</h2><form id="saSet" class="sa-g">' +
    '<label>Mini price (\u00a3)<input type="number" step="0.01" min="0.3" name="mini_price" value="' + (s.mini.price_pence / 100) + '"></label>' +
    '<label>Mini pages<input type="number" min="1" max="30" name="mini_pages" value="' + s.mini.pages + '"></label>' +
    '<label>Max price (\u00a3)<input type="number" step="0.01" min="0.3" name="max_price" value="' + (s.max.price_pence / 100) + '"></label>' +
    '<label>Max pages<input type="number" min="1" max="30" name="max_pages" value="' + s.max.pages + '"></label>' +
    '<label>Most pages per listing<input type="number" min="1" max="30" name="cap" value="' + s.max_pages_per_listing + '"></label>' +
    '<label>Model<input type="text" name="model" value="' + esc(s.model) + '"></label>' +
    '<label>$ per million input tokens<input type="number" step="0.01" min="0" name="pin" value="' + s.usd_per_mtok_in + '"></label>' +
    '<label>$ per million output tokens<input type="number" step="0.01" min="0" name="pout" value="' + s.usd_per_mtok_out + '"></label>' +
    '<label><input type="checkbox" name="enabled"' + (s.enabled ? " checked" : "") + ' style="width:auto"> Selling on (hosts see the card)</label>' +
    '<div><button class="btn" type="submit">Save</button></div></form><p class="muted">Upgrade Mini to Max costs the Max price minus what the host paid for Mini. Pages go live 2 or 3 a day (05:40 UK, built at 06:10).</p></div>';
}
// Boost 30 / Boost 3 months at a glance: money actually taken (FREEAI orders count 0), posts live, 30-day results.
function boostCard(b){
  if (!b) return "";
  var pk = b.by_package || {}, r = b.results_30d || {};
  var n = function(k){ return pk[k] ? pk[k].orders : 0; };
  var tile = function(label, big, sub, hot){ return '<div class="sa-tile' + (hot ? " hot" : "") + '"><small>' + label + "</small><b>" + big + "</b>" + (sub ? "<span>" + sub + "</span>" : "") + "</div>"; };
  return '<div class="card"><h2>Boost</h2><div class="sa-tiles">' +
    tile("Taken", esc(money(b.revenue_pence)), b.paying + " paid" + (b.free ? ", " + b.free + " free with a code" : "")) +
    tile("Orders", nf(b.orders), "Boost 30: " + n("boost30") + " · 3 months: " + n("boost90")) +
    tile("Posts live", nf(b.posts_live), "AI cost about $" + (+b.ai_cost_usd || 0).toFixed(2)) +
    tile("To approve", nf(b.to_approve), b.awaiting_payment ? b.awaiting_payment + " checkout" + (b.awaiting_payment === 1 ? "" : "s") + " not finished" : "No checkouts waiting", b.to_approve > 0) +
    '</div><p class="sa-sub">Boost posts, last 30 days</p><div class="sa-funnel"><span><b>' + nf(r.views) + "</b> views</span><span><b>" + nf(r.clicks) + "</b> clicks to listings</span><span><b>" + nf(r.enquiries) + "</b> enquir" + (+r.enquiries === 1 ? "y" : "ies") + "</span><span><b>" + nf(r.bookings) + "</b> booking" + (+r.bookings === 1 ? "" : "s") + "</span></div>" + funnelLine(b.funnel_30d) + "</div>";
}
// Hosts' listings that reached each Boost step in the last 30 days (distinct listings; Book Homes admins not counted).
function funnelLine(f){
  if (!f) return "";
  // design pass (AGENT 3, 14 Dec 2026): the steps as a small funnel (bar against "opened Boost", share kept from the step before).
  // "Shown Boost" (AGENT 2, 17 Dec 2026): the host signed in and their live listing showed a Boost button (counting from 17 Dec).
  // "Pressed Buy" (AGENT 2, 21 Dec 2026): counted even when the payment page was refused (writer off), counting from 21 Dec.
  var st = [["offered", "Shown Boost"], ["seen", "Opened Boost"], ["saved", "Saved settings"], ["research", "Ran keyword research"], ["buy", "Pressed Buy"], ["checkout", "Opened payment"], ["paid", "Paid"]];
  var top = Math.max(1, +f.offered || 0, +f.seen || 0), prev = null;
  var head = '<p class="sa-sub">Host listings, last 30 days' + (f.since ? " (counting since " + esc(f.since) + ")" : " (counting started 14 December 2026)") + "</p>";
  if (!(+f.seen > 0) && !(+f.offered > 0)) return head + '<p class="sa-fn0">No host has signed in and seen Boost on a live listing in this period yet.</p>';
  return head + '<ol class="sa-fn">' + st.map(function(x, i){
    var v = +f[x[0]] || 0, keep = prev ? Math.round(100 * v / prev) : null; prev = v || null;
    return '<li><span class="l">' + x[1] + '</span><span class="b" aria-hidden="true"><i style="width:' + Math.max(v ? 2 : 0, Math.round(100 * v / top)) + '%"></i></span><b>' + nf(v) + "</b>" +
      '<small>' + (i === 0 ? "listings" : keep == null ? "" : keep + "% of the step before") + "</small></li>"; }).join("") + "</ol>";
}
// Word-level diff (small LCS): which words of a are not in b, in order. Used to show what the date swap changes.
function wdiff(a, b){
  var A = String(a || "").split(/(\s+)/), B = String(b || "").split(/(\s+)/), m = A.length, n = B.length;
  if (m * n > 250000) return {a: A.map(function(w){ return {w: w}; }), add: []};
  var L = []; for (var i = 0; i <= m; i++){ L.push(new Uint16Array(n + 1)); }
  for (i = m - 1; i >= 0; i--) for (var j = n - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  var out = [], add = [], run = [], flush = function(){ if (run.join("").trim()) add.push(run.join("").trim()); run = []; };
  i = 0; j = 0;
  while (i < m || j < n){
    if (i < m && j < n && A[i] === B[j]){ out.push({w: A[i]}); flush(); i++; j++; }
    else if (j < n && (i >= m || L[i][j + 1] >= L[i + 1][j])){ run.push(B[j]); j++; }
    else { out.push({w: A[i], del: /\S/.test(A[i])}); i++; }
  }
  flush();
  return {a: out, add: add};
}
function oldHtml(d){ return d.a.map(function(x){ return x.del ? "<del>" + esc(x.w) + "</del>" : esc(x.w); }).join(""); }
// Event posts whose event has ended but the playbook has the next verified dates: check the new answer, then apply.
function refreshCard(rs){
  if (!rs || !rs.length) return "";
  return '<div class="card"><div class="sa-hd"><h2>Event posts to refresh</h2><span class="sa-n" aria-label="' + rs.length + ' to check">' + rs.length + "</span></div>" +
    '<p class="muted">The event in these answers has ended, so they are hidden on the live post. The next dates are verified. Check the new answer, edit it if needed, then apply. It shows again after the next site build.</p>' +
    rs.map(function(r){
      var d = r.proposed ? wdiff(r.answer, r.proposed) : null, tid = "rf" + r.item_id;
      return '<div class="sa-rf" data-rf="' + r.item_id + '"><p class="sa-where">' + esc(r.listing_title) + " · " + esc(r.page_title) + '</p><p class="sa-q">' + esc(r.question) + "</p>" +
        '<p class="sa-fact"><b>Next dates</b><span>' + esc(r.new_text) + "</span></p>" +
        '<div class="sa-two"><div class="sa-col"><span class="sa-lab">Now (hidden)</span><p class="sa-old">' + (d ? oldHtml(d) : esc(r.answer)) + "</p></div>" +
        '<div class="sa-col"><label class="sa-lab" for="' + tid + '">New answer</label><textarea id="' + tid + '" maxlength="1900"' + (r.proposed ? "" : ' data-orig="' + esc(r.answer) + '"') + ">" + esc(r.proposed || r.answer) + "</textarea>" +
        (d && d.add.length ? '<p class="sa-chg">Changed: ' + d.add.map(function(w){ return "<mark>" + esc(w) + "</mark>"; }).join("") + "</p>" : "") +
        (r.proposed ? "" : '<p class="sa-warn">The dates could not be swapped by themselves. Write the new dates into the answer.</p>') + "</div></div>" +
        '<div class="sa-acts"><button class="btn" type="button" data-rfa' + (r.proposed ? "" : " disabled") + ">" + (r.proposed ? "Apply new dates" : "Apply new answer") + "</button>" +
        (r.proposed ? "" : "<small>Turns on once you edit the answer.</small>") + "</div></div>";
    }).join("") + "</div>";
}
function saveSettings(f){
  var v = function(n){ return f.elements[n].value; };
  api({action: "admin_settings", settings: {enabled: f.elements.enabled.checked, mini: {price_pence: Math.round(v("mini_price") * 100), pages: +v("mini_pages")},
    max: {price_pence: Math.round(v("max_price") * 100), pages: +v("max_pages")}, max_pages_per_listing: +v("cap"), model: v("model").trim(),
    usd_per_mtok_in: +v("pin"), usd_per_mtok_out: +v("pout")}}).then(function(){ toast("Saved"); load(); }, function(e){ toast(e.message); });
}

function panel(html){ var p = $("#seoPanel"); if (!p){ p = document.createElement("div"); p.id = "seoPanel"; document.body.appendChild(p); p.addEventListener("click", onPanel); } p.innerHTML = '<div class="card">' + html + "</div>"; return p; }
function closePanel(){ var p = $("#seoPanel"); if (p) p.remove(); }
var CUR = null;
function openOrder(id){
  CUR = id; panel("<p>Loading...</p>");
  api({action: "admin_order", order_id: id}).then(drawOrder, function(e){ panel('<div class="msg err">' + esc(e.message) + '</div><button class="btn ghost" data-x>Close</button>'); });
}
function drawOrder(j){
  var o = j.order, kw = o.keywords || {}, facts = o.facts || [], fmap = {};
  facts.forEach(function(f){ fmap[f.id] = f; });
  var a = o.answers || {};
  var acts = [];
  if (o.status === "admin_review" || o.status === "host_review") acts.push('<button class="btn" data-a="admin_approve">Approve and start publishing</button>');
  if (o.status === "admin_review") acts.push('<button class="btn ghost" data-a="admin_send_back">Send back to host</button>');
  if (o.status === "publishing") acts.push('<button class="btn ghost" data-a="admin_publish_now">Publish next batch now</button>');
  if (o.status === "failed" || o.status === "needs_setup") acts.push('<button class="btn ghost" data-a="admin_retry">Retry</button>');
  if (o.status === "cost_hold") acts.push('<button class="btn ghost" data-a="admin_retry">Resume (allow the same AI spend again)</button>');
  if (o.status !== "cancelled" && o.status !== "refunded" && o.status !== "expired") acts.push((o.stripe_payment_intent ? '<button class="btn red" data-a="refund">Cancel and refund ' + money(o.price_pence) + "</button>" : "") + '<button class="btn ghost" data-a="cancel">Cancel, no refund</button>');
  var live = o.slug ? "/" + o.slug + "/guide/" : null;
  panel('<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h2 style="margin:0">' + esc(o.listing_title) + "</h2><p class='muted'>" + esc(o.host_email) + " · " + esc(o.package === "boost90" ? "Boost 3 months" : o.package === "boost30" ? "Boost 30" : o.package) + " " + money(o.price_pence) + " · " + o.pages_target + " pages · " + badge(o.status) + "</p></div><button class='btn ghost sm' data-x>Close</button></div>" +
    (o.last_error ? '<div class="msg err">' + esc(o.last_error) + "</div>" : "") +
    '<div class="sa-acts" id="saActs">' + acts.join("") + '</div><div id="saAsk"></div>' +
    '<p class="sa-f">Paid ' + tfmt(o.paid_at) + " · model " + esc(o.model || "none") + " · tokens " + o.tokens_in + " in / " + o.tokens_out + " out · cost $" + (+o.cost_usd || 0).toFixed(3) + " · Stripe " + esc(o.stripe_payment_intent || o.stripe_session_id || "none") + "</p>" +
    "<details><summary><b>Host answers and facts</b> (" + facts.length + ")</summary><ul>" + facts.map(function(f){ return "<li><b>" + esc(f.id) + "</b> " + esc(f.label) + ": " + esc(f.text) + "</li>"; }).join("") + "</ul>" +
    (facts.length ? "" : "<pre style='white-space:pre-wrap'>" + esc(JSON.stringify(a, null, 1)) + "</pre>") + "</details>" +
    "<details><summary><b>Keyword set</b> · " + esc(o.keyword_source || "not yet") + " (" + ((kw.suggestions || []).length) + " suggestions)</summary><p class='sa-f'>" + esc(kw.note || "") + "</p>" +
    ((kw.suggestions || []).length ? "<ul class='sa-kw'>" + kw.suggestions.map(function(k){ return "<li>" + esc(k.q) + "</li>"; }).join("") + "</ul>" : "") +
    ((kw.questions || []).length ? "<p><b>AI candidate searches</b> (Autocomplete was blocked)</p><ul class='sa-kw'>" + kw.questions.map(function(q){ return "<li>" + esc(q) + "</li>"; }).join("") + "</ul>" : "") + "</details>" +
    "<h3>Pages (" + j.pages.length + ")</h3>" +
    j.pages.map(function(p){
      var off = p.status === "removed" || p.status === "unpublished";
      return '<div class="sa-pg' + (off ? " off" : "") + '" data-page="' + p.id + '"><b>' + esc(p.title) + "</b> " + badge(p.status === "published" ? "published" : p.status) +
        (p.status === "published" && live ? ' <a href="' + esc(live + p.topic_slug) + '" target="_blank" rel="noopener">open</a>' : "") +
        '<div class="sa-f">/' + esc(o.slug) + "/guide/" + esc(p.topic_slug) + (p.keyword ? " · search: " + esc(p.keyword) : "") + (p.meta_description ? " · " + esc(p.meta_description) : "") + "</div>" +
        p.items.map(function(it){
          return '<div class="sa-it' + (it.removed ? " off" : "") + '" data-item="' + it.id + '"><b>' + esc(it.question) + "</b>" + (it.on_listing ? ' <span class="sa-st">on listing</span>' : "") + (it.edited_by_host ? ' <span class="sa-st warn">edited by host</span>' : "") +
            "<p>" + esc(it.answer) + '</p><div class="sa-f">Facts: ' + (it.fact_ids || []).map(function(id){ return esc(id) + (fmap[id] ? " (" + esc(fmap[id].label) + ")" : ""); }).join(", ") + "</div>" +
            '<div class="sa-acts"><button class="btn ghost sm" data-ed>Edit</button><button class="btn ghost sm" data-rm="' + (it.removed ? "0" : "1") + '">' + (it.removed ? "Put back" : "Remove") + "</button></div></div>";
        }).join("") +
        '<div class="sa-acts"><button class="btn ghost sm" data-rmp="' + (off ? "0" : "1") + '">' + (off ? "Put page back" : p.status === "published" ? "Take page down" : "Remove page") + "</button></div></div>";
    }).join("") +
    "<details><summary><b>History</b></summary><ul>" + j.history.map(function(h){ return "<li>" + tfmt(h.at) + " " + esc(h.actor_email || "system") + " " + esc(h.action) + " <span class='sa-f'>" + esc(JSON.stringify(h.details || {}).slice(0, 300)) + "</span></li>"; }).join("") + "</ul></details>");
}
var ASKS = {
  refund: ["Cancel and refund in full?", "The order is cancelled, its pages come down and the host gets the full amount back through Stripe.", "Yes, cancel and refund", "red"],
  cancel: ["Cancel with no refund?", "The order is cancelled and its pages come down. The host gets nothing back.", "Yes, cancel, no refund", "red"],
  admin_send_back: ["Send back to the host?", "", "Send back", ""]
};
function ask(k, from){
  var q = ASKS[k], box = $("#saAsk"); if (!box) return;
  box.innerHTML = '<div class="sa-ask" role="group" aria-labelledby="saAskT"><b id="saAskT">' + q[0] + "</b>" + (q[1] ? "<p>" + q[1] + "</p>" : "") +
    (k === "admin_send_back" ? '<label for="saAskNote">What should the host change? It is emailed to them.</label><textarea id="saAskNote" maxlength="1500"></textarea>' : "") +
    '<div class="sa-acts"><button type="button" class="btn ghost sm" data-ask-no>Keep it</button><button type="button" class="btn sm ' + q[3] + '" data-ask-go="' + k + '">' + q[2] + "</button></div></div>";
  box.setAttribute("data-from", from.getAttribute("data-a"));
  var f = $("#saAskNote") || $("[data-ask-go]", box); if (f) f.focus();
}
function closeAsk(){ var box = $("#saAsk"); if (!box) return; var k = box.getAttribute("data-from"); box.innerHTML = ""; var b = k && $('#saActs [data-a="' + k + '"]'); if (b) b.focus(); }
function onPanel(e){
  var p = $("#seoPanel");
  if (e.target === p || e.target.closest("[data-x]")) return closePanel();
  var b = e.target.closest("button"); if (!b) return;
  var it = b.closest("[data-item]"), pg = b.closest("[data-page]");
  var run = function(body, msg){ b.disabled = true; api(body).then(function(r){ toast(msg + (r && r.published_now != null ? " (" + r.published_now + " pages live now; rebuild the site to show them)" : "")); openOrder(CUR); load(); }, function(er){ b.disabled = false; toast(er.message); }); };
  var a = b.getAttribute("data-a");
  // design pass (AGENT 3, 10 Dec 2026): inline question under the actions instead of browser confirm()/prompt(); same calls.
  if (a === "refund" || a === "cancel" || a === "admin_send_back") return ask(a, b);
  if (b.hasAttribute("data-ask-no")) return closeAsk();
  if (b.hasAttribute("data-ask-go")){
    var k = b.getAttribute("data-ask-go");
    if (k === "refund") return run({action: "admin_cancel", order_id: CUR, refund: "full"}, "Refunded");
    if (k === "cancel") return run({action: "admin_cancel", order_id: CUR, refund: "none"}, "Cancelled");
    var nt = $("#saAskNote"); return run({action: "admin_send_back", order_id: CUR, note: nt ? nt.value : ""}, "Sent back");
  }
  if (a) run({action: a, order_id: CUR}, "Done");
  else if (b.hasAttribute("data-rm")) run({action: "admin_remove_item", item_id: +it.getAttribute("data-item"), removed: b.getAttribute("data-rm") === "1"}, "Saved");
  else if (b.hasAttribute("data-rmp")) run({action: "admin_remove_page", page_id: +pg.getAttribute("data-page"), removed: b.getAttribute("data-rmp") === "1"}, "Saved");
  else if (b.hasAttribute("data-ed")){
    var q = $("b", it).textContent, ans = $("p", it).textContent;
    it.innerHTML = '<input type="text" style="width:100%" maxlength="190" value="' + esc(q) + '"><textarea style="width:100%;min-height:140px;margin-top:6px" maxlength="1900">' + esc(ans) + '</textarea><div class="sa-acts"><button class="btn sm" data-save>Save</button></div>';
  } else if (b.hasAttribute("data-save")) run({action: "admin_edit_item", item_id: +it.getAttribute("data-item"), question: $("input", it).value, answer: $("textarea", it).value}, "Saved");
}

document.addEventListener("click", function(e){
  var r = e.target.closest("#seoAdmin tr[data-o]"); if (r) openOrder(r.getAttribute("data-o"));
  var ap = e.target.closest("#seoAdmin [data-rfa]");
  if (ap){
    var box = ap.closest("[data-rf]"), id = +box.getAttribute("data-rf"), txt = $("textarea", box).value;
    var row = (D.event_refresh || []).filter(function(x){ return x.item_id === id; })[0];
    ap.disabled = true;
    api({action: "admin_event_refresh_apply", item_id: id, answer: row && row.proposed === txt ? "" : txt}).then(function(){ toast("Applied. Rebuild the site to show it."); load(); }, function(er){ ap.disabled = false; toast(er.message); });
  }
});
document.addEventListener("input", function(e){
  var t = e.target; if (!t.matches || !t.matches("#seoAdmin [data-rf] textarea[data-orig]")) return;
  var bt = t.closest("[data-rf]").querySelector("[data-rfa]"), same = t.value.trim() === t.getAttribute("data-orig").trim() || !t.value.trim();
  bt.disabled = same; var h = bt.parentNode.querySelector("small"); if (h) h.classList.toggle("hidden", !same);
});
document.addEventListener("submit", function(e){ if (e.target.id === "saSet"){ e.preventDefault(); saveSettings(e.target); } });
var tab = $('nav.tabs [data-tab="mpseo"]'); if (tab) tab.addEventListener("click", load);
// badge with the number to approve, once signed in
var tries = 0, iv = setInterval(function(){ if (++tries > 30) return clearInterval(iv); if (window.BHAdmin && $("#viewApp") && !$("#viewApp").classList.contains("hidden")){ clearInterval(iv); load(); } }, 1000);
})();
