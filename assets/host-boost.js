/* BookHomes Boost (29 Nov 2026): BookHomes AI = Boost for your BookHomes listings. See docs/ai/BOOST.md.
   Used in the host portal (/host) and in /ai/app. Flow: pick a listing > Boost > three tabs:
     Tool     package (Boost 30 £90 / Boost 3 months £240), target and exclude keywords, guests, tone, suggested keywords (tick to use)
     Prompt   "Tell BookHomes AI what you want" (saved per listing, read by the writer) + optional Airbnb text suggestions
     Results  last 30 days: views, clicks to the listing, enquiries, bookings, per post, with a simple chart
   One primary button per screen. Settings save by themselves. Data: bookhomes-seo boost_* actions.
   Host portal: "Boost with AI" on every live listing card (#lcards), in the listing editor (#edStatus), a Today card
   (#payBanner), the "BookHomes AI" tab (#boost) and links #boost=<listing id>. No changes to host.js.
   /ai/app: window.BHBoost.init({api}) then BHBoost.open(id). */
(function(){
"use strict";
var FN = "bookhomes-seo";
var $ = function(s, r){ return (r || document).querySelector(s); };
var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(v){ return String(v == null ? "" : v).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
function money(p){ var n = (+p || 0) / 100; return "£" + (n % 1 ? n.toFixed(2) : n.toFixed(0)); }
var API = null;
function api(body){
  if (API) return API(FN, body);
  if (window.BHHost && window.BHHost.api) return window.BHHost.api(FN, body);
  return Promise.reject(new Error("Please wait a moment and try again."));
}
var AS = false; try { AS = !!sessionStorage.getItem("bh_as"); } catch (e) {}
var ST = null, LOADING = null, LAST = 0, ALL = false, RETURN_TO = "host";
var CUR = null, TAB = "tool", PKG = "boost30", SAVE_T = 0, RES = {}, RESULTS = {};
var CODE = "";  // promo code typed in "Have a code?" (e.g. FREEAI), applied at checkout

var EXAMPLES = [
  "Focus on Christmas and New Year family stays, and mention parking for vans.",
  "Write for contractors and work crews: weekly stays, parking, washing machine and fast wifi.",
  "Aim at groups coming for concerts and matches, and how to get to the venues.",
  "Help families visiting relatives in hospital nearby: quiet, self check-in and space to cook."
];

var CSS = "#boostToday{margin:0 0 18px}" +
  ".bb-card{display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap;border:1px solid var(--line-2,#ebebeb);border-radius:18px;padding:18px 20px;background:#fff}" +
  ".bb-card b{font-size:16.5px;display:block;margin-bottom:3px}.bb-card p{margin:0;color:var(--muted,#6a6a6a);font-size:14.5px;max-width:560px}" +
  ".bb-ed{border:1px solid var(--line-2,#ebebeb);border-radius:14px;padding:14px;margin:14px 0}.bb-ed b{display:block;font-size:15px}.bb-ed p{margin:4px 0 10px;font-size:13.5px;color:var(--muted,#6a6a6a)}" +
  ".bb-m{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.45);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px 10px}" +
  ".bb-box{background:#fff;border-radius:20px;max-width:760px;width:100%;position:relative;box-shadow:0 20px 60px rgba(0,0,0,.25);display:flex;flex-direction:column;min-height:min(640px,calc(100vh - 32px))}" +
  ".bb-hd{padding:18px 20px 0}.bb-hd h2{font-size:22px;margin:0 0 4px;padding-right:44px}.bb-sub{color:var(--muted,#6a6a6a);margin:0 0 12px;font-size:14.5px}" +
  ".bb-x{position:absolute;right:12px;top:12px;width:40px;height:40px;border-radius:50%;border:0;background:#f2f2f2;font-size:22px;cursor:pointer}" +
  ".bb-pick{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 12px}.bb-pick select{flex:1 1 220px;min-width:0;max-width:100%;padding:10px 12px;border:1px solid #cfcfcf;border-radius:10px;font:inherit;font-size:15px;background:#fff}" +
  ".bb-pick label{font-size:13.5px;display:inline-flex;gap:6px;align-items:center}" +
  ".bb-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line-2,#ebebeb);margin:0 -20px;padding:0 20px;overflow-x:auto}" +
  ".bb-tabs button{border:0;background:none;padding:10px 12px;font:inherit;font-weight:600;font-size:15px;color:var(--muted,#6a6a6a);border-bottom:3px solid transparent;cursor:pointer;white-space:nowrap}" +
  ".bb-tabs button[aria-selected=true]{color:var(--ink,#222);border-bottom-color:var(--brand,#1f4d3a)}" +
  ".bb-bd{padding:16px 20px;flex:1}.bb-ft{position:sticky;bottom:0;background:#fff;border-top:1px solid var(--line-2,#ebebeb);padding:12px 20px;border-radius:0 0 20px 20px}" +
  ".bb-code{margin:0 0 8px;text-align:center}.bb-code .bb-add input{text-transform:uppercase;letter-spacing:.04em}.bb-add[hidden]{display:none}" +
  ".bb-ft .btn{width:100%}.bb-ft small{display:block;text-align:center;color:var(--muted,#6a6a6a);font-size:12.5px;margin-top:6px}" +
  ".bb-h{font-size:15.5px;font-weight:700;margin:18px 0 6px}.bb-h:first-child{margin-top:0}.bb-h small{font-weight:400;color:var(--muted,#6a6a6a)}" +
  ".bb-pk{display:grid;grid-template-columns:1fr 1fr;gap:10px}.bb-p{border:1.5px solid var(--line-2,#e3e3e3);border-radius:14px;padding:12px 14px;cursor:pointer;position:relative;display:block}" +
  ".bb-p input{position:absolute;opacity:0;pointer-events:none}.bb-p.on{border-color:var(--brand,#1f4d3a);box-shadow:0 0 0 1px var(--brand,#1f4d3a)}" +
  ".bb-p b{display:block;font-size:15.5px}.bb-p .pr{font-size:24px;font-weight:800;margin:2px 0}.bb-p small{color:var(--muted,#6a6a6a);font-size:13px;display:block}" +
  ".bb-save{display:inline-block;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);font-weight:700;font-size:12px;border-radius:999px;padding:2px 8px;margin-left:4px}" +
  ".bb-chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.bb-chip{display:inline-flex;align-items:center;gap:4px;border:1px solid #d6d6d6;border-radius:999px;padding:5px 6px 5px 12px;font-size:14px;background:#fff;max-width:100%}" +
  ".bb-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bb-chip button{border:0;background:#f1f1f1;border-radius:50%;width:24px;height:24px;cursor:pointer;flex:0 0 24px;font-size:15px;line-height:1}" +
  ".bb-add{display:flex;gap:6px}.bb-add input{flex:1;min-width:0;border:1px solid #cfcfcf;border-radius:10px;padding:9px 12px;font:inherit;font-size:15px}.bb-add button{flex:0 0 auto}" +
  ".bb-tog{display:flex;flex-wrap:wrap;gap:6px}.bb-tog label{display:inline-flex;gap:6px;align-items:center;border:1px solid #d6d6d6;border-radius:999px;padding:7px 12px;font-size:14px;cursor:pointer}" +
  ".bb-tog label.on{border-color:var(--brand,#1f4d3a);background:var(--brand-tint,#e9f1ec)}.bb-tog input{position:absolute;opacity:0;pointer-events:none}" +
  ".bb-kw{list-style:none;margin:6px 0;padding:0;max-height:320px;overflow:auto;border:1px solid var(--line-2,#ebebeb);border-radius:12px}" +
  ".bb-kw li{border-top:1px solid #f1f1f1}.bb-kw li:first-child{border-top:0}.bb-kw label{display:flex;gap:10px;align-items:center;padding:8px 12px;font-size:14.5px;cursor:pointer}" +
  ".bb-kw input{width:20px;height:20px;flex:0 0 20px}.bb-kw .q{flex:1;min-width:0}.bb-kw .sc{font-size:12px;color:var(--muted,#6a6a6a);flex:0 0 auto}" +
  ".bb-fine{font-size:13px;color:var(--muted,#6a6a6a);line-height:1.5;margin:6px 0}.bb-linkbtn{border:0;background:none;color:var(--brand,#1f4d3a);font:inherit;font-weight:600;text-decoration:underline;cursor:pointer;padding:4px 0}" +
  ".bb-ta{width:100%;min-height:130px;border:1px solid #cfcfcf;border-radius:12px;padding:12px;font:inherit;font-size:15.5px;line-height:1.5}" +
  ".bb-ex{display:flex;flex-direction:column;gap:6px;margin:8px 0}.bb-ex button{text-align:left;border:1px dashed #cfcfcf;background:#fafafa;border-radius:10px;padding:9px 12px;font:inherit;font-size:14px;cursor:pointer}" +
  ".bb-st{font-size:13px;color:var(--muted,#6a6a6a);min-height:18px}.bb-st.ok{color:var(--brand,#1f4d3a)}" +
  ".bb-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.bb-tile{border:1px solid var(--line-2,#ebebeb);border-radius:12px;padding:10px}.bb-tile b{display:block;font-size:22px}.bb-tile span{font-size:12.5px;color:var(--muted,#6a6a6a)}" +
  ".bb-chart{display:flex;align-items:flex-end;gap:2px;height:90px;border-bottom:1px solid #e5e5e5;margin:14px 0 4px}.bb-chart i{flex:1;background:var(--brand,#1f4d3a);border-radius:2px 2px 0 0;min-height:1px;opacity:.85}" +
  ".bb-posts{width:100%;border-collapse:collapse;font-size:14px;margin-top:10px}.bb-posts th,.bb-posts td{text-align:left;padding:8px 6px;border-top:1px solid #f1f1f1;vertical-align:top}.bb-posts th{font-size:12.5px;color:var(--muted,#6a6a6a);font-weight:600}" +
  ".bb-posts td.n,.bb-posts th.n{text-align:right;width:48px}.bb-posts a{color:inherit}" +
  ".bb-run{border:1px solid var(--line-2,#ebebeb);background:var(--soft,#f7f7f7);border-radius:12px;padding:10px 12px;font-size:14.5px;margin:0 0 12px}" +
  ".bb-msg .msg{margin:8px 0}" +
  "@media(max-width:600px){.bb-m{padding:0}.bb-box{border-radius:0;min-height:100vh}.bb-ft{border-radius:0}.bb-tiles{grid-template-columns:1fr 1fr}.bb-posts .hm{display:none}}";
var styl = document.createElement("style"); styl.textContent = CSS; document.head.appendChild(styl);

var STATUS = {
  checkout: "Waiting for payment", paid: "Paid: starting", needs_setup: "Paid: starting soon", researching: "Researching keywords", planning: "Planning posts",
  writing: "Writing posts", host_review: "Ready to check", admin_review: "Book Homes is checking the posts", publishing: "Live: about one new post a day",
  published: "All posts are live", failed: "Paused: Book Homes has been told", cancelled: "Cancelled", refunded: "Refunded"
};

function load(force){
  if (!force && ST && Date.now() - LAST < 60000) return Promise.resolve(ST);
  if (LOADING) return LOADING;
  LOADING = api({action: "boost_status", all: ALL}).then(function(j){
    (j.listings || []).forEach(function(l){ l.id = +l.id; });
    ST = j; LAST = Date.now(); LOADING = null; drawToday(); drawCards(); drawEd(); return j;
  }, function(e){ LOADING = null; throw e; });
  return LOADING;
}
function L(id){ return ((ST && ST.listings) || []).filter(function(l){ return l.id === +id; })[0]; }
function running(l){ return (l.orders || []).filter(function(o){ return ["paid", "needs_setup", "researching", "planning", "writing", "host_review", "admin_review", "publishing"].indexOf(o.status) >= 0 && /^boost/.test(o.package); })[0]; }
function lastBoost(l){ return (l.orders || []).filter(function(o){ return /^boost/.test(o.package) && o.status !== "cancelled" && o.status !== "refunded"; })[0]; }

/* ---------------- host portal entry points ---------------- */
function boostBtn(id, cls){ return '<button type="button" class="btn ' + (cls || "sm") + '" data-boost="' + id + '">Boost with AI</button>'; }
function drawCards(){
  var box = $("#lcards"); if (!box || !ST) return;
  $$(".lcard", box).forEach(function(c){
    if ($("[data-boost]", c)) return;
    var b = $("[data-edit],[data-calfor]", c); if (!b) return;
    var id = +(b.getAttribute("data-edit") || b.getAttribute("data-calfor")), l = L(id);
    if (!l || !l.boostable) return;
    var acts = $(".acts", c); if (acts) acts.insertAdjacentHTML("beforeend", boostBtn(id, "sm"));
  });
}
function drawToday(){
  var host = $("#payBanner"); if (!host || !ST) return;
  var box = $("#boostToday");
  if (!box){ box = document.createElement("div"); box.id = "boostToday"; host.parentNode.insertBefore(box, host.nextSibling); }
  var live = ST.listings.filter(function(l){ return l.boostable; });
  if (!live.length){ box.innerHTML = ""; return; }
  var on = live.filter(running)[0];
  box.innerHTML = '<div class="bb-card"><div><b>' + (on ? "Boost is running" : "Boost with AI") + "</b><p>" +
    (on ? esc(on.title) + ": " + esc(STATUS[running(on).status] || "") + "." : "BookHomes AI writes guide and Q&A posts about your home and area on bookhomes.co.uk, linking to your listing. From " + money(ST.packages[0].price_pence) + ", one-off.") +
    '</p></div><button type="button" class="btn" data-boost="' + (on ? on.id : live[0].id) + '">' + (on ? "Open Boost" : "Boost a listing") + "</button></div>";
}
function edListing(){ var m = /edit=(\d+)/.exec(location.hash); return m ? +m[1] : null; }
function drawEd(){
  var side = $("#edStatus"), ed = $("#ed");
  if (!side || !ed || ed.classList.contains("hidden") || !ST) return;
  var id = edListing(), l = id && L(id), box = $("#boostEd");
  if (!l){ if (box) box.remove(); return; }
  if (!box){ box = document.createElement("div"); box.id = "boostEd"; box.className = "bb-ed"; }
  if (side.nextSibling !== box) side.parentNode.insertBefore(box, side.nextSibling);
  var r = running(l);
  box.innerHTML = "<b>Boost with AI</b><p>" + (l.boostable ? (r ? esc(STATUS[r.status] || r.status) + "." : "Guide and Q&A posts about this home and its area, linking to this listing.") : "Publish this listing first, then you can boost it.") + "</p>" +
    (l.boostable ? boostBtn(id, "sm") : "");
}
var edObs = null, cardObs = null;
function watch(){
  var side = $("#edStatus"), cards = $("#lcards");
  if (side && !edObs){ edObs = new MutationObserver(function(){ if (ST) drawEd(); }); edObs.observe(side, {childList: true}); }
  if (cards && !cardObs){ cardObs = new MutationObserver(function(){ if (ST) drawCards(); }); cardObs.observe(cards, {childList: true}); }
}

/* ---------------- the Boost screen ---------------- */
function modal(){
  var m = $("#bbM");
  if (m) return m;
  m = document.createElement("div"); m.className = "bb-m"; m.id = "bbM"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", "Boost with AI");
  m.innerHTML = '<div class="bb-box"><button type="button" class="bb-x" data-bbclose aria-label="Close">&times;</button><div class="bb-hd" id="bbHd"></div><div class="bb-bd" id="bbBd"></div><div class="bb-ft" id="bbFt"></div></div>';
  document.body.appendChild(m); document.body.style.overflow = "hidden";
  m.addEventListener("click", onClick); m.addEventListener("input", onInput); m.addEventListener("change", onChange); m.addEventListener("keydown", onKey);
  return m;
}
function close(){
  flush();
  var m = $("#bbM"); if (m) m.remove();
  if (!$("#ed") || $("#ed").classList.contains("hidden")) document.body.style.overflow = "";
  if (/^#boost/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
}
function open(id, tab){
  modal(); $("#bbBd").innerHTML = '<p class="bb-fine">Loading...</p>'; $("#bbFt").innerHTML = ""; $("#bbHd").innerHTML = "<h2>Boost with AI</h2>";
  return load(!ST).then(function(){
    var ls = ST.listings;
    var l = (id && L(id)) || ls.filter(function(x){ return x.boostable && x.own; })[0] || ls[0];
    if (!l){ CUR = null; return drawEmpty(); }
    CUR = l.id; TAB = tab || (running(l) || lastBoost(l) ? "results" : "tool"); PKG = PKG || "boost30";
    draw();
  }).catch(function(e){ $("#bbBd").innerHTML = '<div class="msg err">' + esc(e.message) + "</div>"; });
}
function drawEmpty(){
  $("#bbHd").innerHTML = '<h2>Boost with AI</h2><p class="bb-sub">List your home on BookHomes first. Then BookHomes AI can boost it.</p>';
  $("#bbBd").innerHTML = '<p>It takes about 2 minutes to start: add the basics, and you can finish the rest later.</p><p class="bb-fine">Boost writes guide and Q&A posts about your home and its area on bookhomes.co.uk, linking to your listing.</p>';
  $("#bbFt").innerHTML = '<a class="btn" href="/host/#wizard=new" data-newlisting>List your home first (2 minutes)</a>';
}
function head(l){
  var opts = ST.listings.map(function(x){
    return '<option value="' + x.id + '"' + (x.id === l.id ? " selected" : "") + ">" + esc(x.title) + (x.rental_type === "long" ? " (long-term let)" : "") + (x.boostable ? "" : " - publish first") + (ST.all && !x.own ? " - " + esc(x.owner_email || "") : "") + "</option>";
  }).join("");
  return "<h2>Boost with AI</h2>" +
    '<div class="bb-pick"><select id="bbL" aria-label="Choose a listing">' + opts + "</select>" +
    (ST.is_admin ? '<label><input type="checkbox" id="bbAll"' + (ST.all ? " checked" : "") + "> All listings (admin)</label>" : "") + "</div>" +
    '<div class="bb-tabs" role="tablist">' + [["tool", "Tool"], ["prompt", "Prompt"], ["results", "Results (30 days)"]].map(function(t){
      return '<button type="button" role="tab" data-bbtab="' + t[0] + '" aria-selected="' + (TAB === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>";
}
function draw(){
  var l = L(CUR); if (!l) return drawEmpty();
  $("#bbHd").innerHTML = head(l);
  if (!l.boostable){
    $("#bbBd").innerHTML = '<p><b>' + esc(l.title) + "</b> is not live yet.</p><p>Publish it first (Book Homes checks every listing, usually within one working day). Then you can boost it here.</p>";
    $("#bbFt").innerHTML = l.own ? '<a class="btn" href="/host/#edit=' + l.id + '" data-bbclose data-editl="' + l.id + '">Finish this listing</a>' : "";
    return;
  }
  var r = running(l);
  var top = r ? '<div class="bb-run"><b>' + esc(r.package === "boost90" ? "Boost 3 months" : "Boost 30") + ":</b> " + esc(STATUS[r.status] || r.status) + (r.live ? " · " + r.live + " of " + r.posts + " posts live" : "") + "</div>" : "";
  if (TAB === "tool") $("#bbBd").innerHTML = top + toolHtml(l, !!r);
  else if (TAB === "prompt") $("#bbBd").innerHTML = top + promptHtml(l);
  else { $("#bbBd").innerHTML = top + '<div id="bbRes"><p class="bb-fine">Loading results...</p></div>'; loadResults(l); }
  foot(l, r);
  if (TAB === "tool" && !RES[l.id]) research(l, false);
}
function foot(l, r){
  var f = $("#bbFt");
  if (TAB === "results"){
    f.innerHTML = r || lastBoost(l) ? '<button type="button" class="btn" data-bbclose>Done</button>' : '<button type="button" class="btn" data-bbtab="tool">Choose a Boost</button>';
    return;
  }
  if (r){ f.innerHTML = '<button type="button" class="btn" data-bbclose>Done</button><small>Changes save by themselves and shape the next posts.</small>'; return; }
  if (!l.own){ f.innerHTML = '<button type="button" class="btn" data-bbclose>Done</button><small>Only the listing owner can buy a Boost. Settings you change are saved.</small>'; return; }
  var p = pkg(PKG);
  f.innerHTML = '<div class="bb-code">' + (CODE ? "" : '<button type="button" class="bb-linkbtn" data-code>Have a code?</button>') +
    '<div class="bb-add"' + (CODE ? "" : " hidden") + '><input type="text" id="bbCode" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code" aria-label="Promo code" value="' + esc(CODE) + '"></div></div>' +
    '<button type="button" class="btn" id="bbBuy">' + (CODE ? "Boost with code" : "Boost for " + money(p.price_pence)) + "</button><small>" + esc(p.blurb) + ". One-off payment, no subscription. Rankings are not guaranteed.</small>";
}
function pkg(k){ return (ST.packages || []).filter(function(p){ return p.key === k; })[0] || ST.packages[0]; }
function chips(name, list){
  return '<div class="bb-chips" data-chips="' + name + '">' + (list.length ? list.map(function(k, i){
    return '<span class="bb-chip"><span>' + esc(k) + '</span><button type="button" data-rm="' + name + ":" + i + '" aria-label="Remove ' + esc(k) + '">&times;</button></span>'; }).join("") : '<span class="bb-fine">None yet.</span>') + "</div>" +
    '<div class="bb-add"><input type="text" maxlength="80" id="bbIn_' + name + '" placeholder="' + (name === "targets" ? "e.g. family house liverpool" : "e.g. hotel, student") + '" aria-label="Add a keyword"><button type="button" class="btn ghost sm" data-addkw="' + name + '">Add</button></div>';
}
function toolHtml(l, isRunning){
  var s = l.settings, aud = ST.audiences || {}, tones = ST.tones || {};
  var h = "";
  if (!isRunning) h += '<p class="bb-h">Package</p><div class="bb-pk">' + ST.packages.map(function(p){
    return '<label class="bb-p' + (PKG === p.key ? " on" : "") + '"><input type="radio" name="bbPkg" value="' + p.key + '"' + (PKG === p.key ? " checked" : "") + "><b>" + esc(p.label) +
      (p.save_pence ? '<span class="bb-save">Save ' + money(p.save_pence) + "</span>" : "") + '</b><div class="pr">' + money(p.price_pence) + "</div><small>" + esc(p.blurb) + "</small><small>One-off</small></label>"; }).join("") + "</div>";
  h += '<p class="bb-h">Target keywords <small>(what you want to be found for)</small></p>' + chips("targets", s.targets);
  h += '<p class="bb-h">Exclude keywords <small>(never write about these)</small></p>' + chips("excludes", s.excludes);
  h += '<p class="bb-h">Guests to focus on</p><div class="bb-tog">' + Object.keys(aud).map(function(k){ var on = s.audiences.indexOf(k) >= 0;
    return '<label class="' + (on ? "on" : "") + '"><input type="checkbox" data-aud="' + k + '"' + (on ? " checked" : "") + ">" + esc(aud[k]) + "</label>"; }).join("") + "</div>";
  h += '<p class="bb-h">Tone</p><div class="bb-tog">' + Object.keys(tones).map(function(k){ var on = s.tone === k;
    return '<label class="' + (on ? "on" : "") + '" title="' + esc(tones[k]) + '"><input type="radio" name="bbTone" value="' + k + '"' + (on ? " checked" : "") + ">" + esc(tones[k].split(",")[0]) + "</label>"; }).join("") + "</div>";
  h += '<p class="bb-h">Suggested keywords <small>(tick the ones to use)</small></p><div id="bbKw">' + kwHtml(l) + "</div>";
  h += '<p class="bb-st" id="bbSaved" aria-live="polite"></p>';
  return h;
}
function kwHtml(l){
  var r = RES[l.id];
  if (r === "loading") return '<p class="bb-fine">Researching what guests search for (Google suggestions, AI assistants and your listing). This takes about 30 seconds...</p>';
  if (!r || r.error) return (r && r.error ? '<div class="msg err">' + esc(r.error) + "</div>" : "") + '<button type="button" class="bb-linkbtn" data-research>Find keywords</button>';
  var picked = l.settings.picked;
  var list = (r.keywords || []).slice(0, 40);
  var used = (r.sources || []).filter(function(x){ return x.used; }).map(function(x){ return x.label; });
  return (list.length ? '<ul class="bb-kw">' + list.map(function(k){ var on = picked.indexOf(k.q) >= 0;
    return '<li><label><input type="checkbox" data-pick="' + esc(k.q) + '"' + (on ? " checked" : "") + '><span class="q">' + esc(k.q) + '</span><span class="sc">' + (k.kind === "question" ? "Q&A · " : "") + k.score + "</span></label></li>"; }).join("") + "</ul>"
    : '<p class="bb-fine">No suggestions yet.</p>') +
    '<p class="bb-fine">Sources used: ' + esc(used.join(", ") || "none") + '. <button type="button" class="bb-linkbtn" data-research="1">Refresh</button></p>';
}
function promptHtml(l){
  return '<p class="bb-h"><label for="bbPrompt">Tell BookHomes AI what you want</label></p>' +
    '<textarea class="bb-ta" id="bbPrompt" maxlength="1500" placeholder="e.g. focus on Christmas family stays and parking for vans">' + esc(l.settings.prompt) + "</textarea>" +
    '<p class="bb-st" id="bbSaved" aria-live="polite">' + (l.saved_at ? "Saved." : "") + "</p>" +
    '<p class="bb-fine">Tap an example to use it:</p><div class="bb-ex">' + EXAMPLES.map(function(x, i){ return '<button type="button" data-ex="' + i + '">' + esc(x) + "</button>"; }).join("") + "</div>" +
    '<p class="bb-fine">BookHomes AI follows this where your listing facts support it. It never makes things up, and never promises rankings.</p>' +
    '<details style="margin-top:18px"><summary class="bb-h" style="cursor:pointer">Optional: improve your Airbnb text</summary>' +
    '<p class="bb-fine">Paste your own Airbnb title and description. We suggest a clearer version for you to copy. We never log in to or change your Airbnb listing.</p>' +
    '<textarea class="bb-ta" id="bbAir" maxlength="6000" placeholder="Paste your Airbnb title and description"></textarea>' +
    '<button type="button" class="btn ghost sm" data-air style="margin-top:8px">Get suggestions</button><div id="bbAirOut" class="bb-msg"></div></details>';
}

/* ---------------- settings ---------------- */
function saveSoon(){ clearTimeout(SAVE_T); var st = $("#bbSaved"); if (st){ st.className = "bb-st"; st.textContent = "Saving..."; } SAVE_T = setTimeout(save, 700); }
function flush(){ if (SAVE_T){ clearTimeout(SAVE_T); SAVE_T = 0; save(); } }
function save(){
  SAVE_T = 0;
  var l = L(CUR); if (!l) return Promise.resolve();
  return api({action: "boost_save", listing_id: l.id, settings: l.settings}).then(function(j){
    l.settings = j.settings; l.saved_at = j.saved_at; var st = $("#bbSaved"); if (st){ st.className = "bb-st ok"; st.textContent = "Saved."; }
  }, function(e){ var st = $("#bbSaved"); if (st){ st.className = "bb-st"; st.textContent = e.message; } });
}
function research(l, force){
  RES[l.id] = "loading"; var k = $("#bbKw"); if (k) k.innerHTML = kwHtml(l);
  api({action: "boost_research", listing_id: l.id, settings: l.settings, force: !!force}).then(function(j){ RES[l.id] = j.research; }, function(e){ RES[l.id] = {error: e.message}; })
    .then(function(){ var k2 = $("#bbKw"); if (k2 && CUR === l.id) k2.innerHTML = kwHtml(l); });
}

/* ---------------- results ---------------- */
function loadResults(l){
  api({action: "boost_results", listing_id: l.id}).then(function(j){ RESULTS[l.id] = j; var b = $("#bbRes"); if (b && CUR === l.id && TAB === "results") b.innerHTML = resultsHtml(l, j); },
    function(e){ var b = $("#bbRes"); if (b) b.innerHTML = '<div class="msg err">' + esc(e.message) + "</div>"; });
}
function resultsHtml(l, j){
  var t = j.totals || {}, days = j.days || [];
  var max = Math.max(1, Math.max.apply(null, days.map(function(d){ return d.views; }).concat([0])));
  var tiles = [["Views", t.views], ["Clicks to listing", t.clicks], ["Enquiries", t.enquiries], ["Bookings", t.bookings]];
  var h = '<div class="bb-tiles">' + tiles.map(function(x){ return '<div class="bb-tile"><b>' + (+x[1] || 0) + "</b><span>" + x[0] + "</span></div>"; }).join("") + "</div>";
  h += '<div class="bb-chart" role="img" aria-label="Views per day, last 30 days">' + days.map(function(d){ return '<i title="' + esc(d.day) + ": " + d.views + ' views" style="height:' + Math.round(100 * d.views / max) + '%"></i>'; }).join("") + '</div><p class="bb-fine">Views per day, last 30 days. ' + (t.posts_live || 0) + " posts live.</p>";
  var ps = j.posts || [];
  h += ps.length ? '<table class="bb-posts"><thead><tr><th>Post</th><th class="n">Views</th><th class="n hm">Clicks</th><th class="n hm">Enq.</th><th class="n hm">Book.</th></tr></thead><tbody>' + ps.map(function(p){
    return "<tr><td>" + (p.url ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">' + esc(p.title) + "</a>" : esc(p.title) + ' <span class="bb-fine">(' + (p.status === "published" ? "live" : p.status === "queued" ? "going live soon" : p.status === "unpublished" ? "taken down" : "being checked") + ")</span>") +
      (p.status === "published" || p.status === "queued" || p.status === "draft" ? ' <button type="button" class="bb-linkbtn" data-rmpost="' + p.id + '">Remove</button>' : "") +
      '</td><td class="n">' + p.views + '</td><td class="n hm">' + p.clicks + '</td><td class="n hm">' + p.enquiries + '</td><td class="n hm">' + p.bookings + "</td></tr>"; }).join("") + "</tbody></table>"
    : '<p class="bb-fine" style="margin-top:12px">' + (running(l) ? "Your first posts appear here once they are written and checked, usually within a day or two." : "No posts yet. Choose a Boost in the Tool tab to start.") + "</p>";
  var srcs = (j.sources || []).map(function(s){ return esc(s.source) + " " + s.n; }).join(", ");
  h += '<p class="bb-h">Top search queries</p><p class="bb-fine">' + ((j.queries || []).length ? j.queries.map(esc).join(", ") : esc(j.queries_note || "")) + "</p>" +
    (srcs ? '<p class="bb-fine">Where views came from: ' + srcs + ".</p>" : "") + '<p class="bb-fine">' + esc(j.note || "") + "</p>";
  if (ps.length || (t.views || 0) > 0) h += '<p class="bb-fine"><button type="button" class="bb-linkbtn" data-csv="1">Download results (CSV)</button></p>';
  return h;
}
// CSV of the Results tab: one row per post, then one row per day (no personal data: counts only).
function resultsCsv(j){
  var q = function(v){ v = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var rows = [["Post", "Status", "Live since", "URL", "Views", "Clicks to listing", "Enquiries", "Bookings"]];
  (j.posts || []).forEach(function(p){ rows.push([p.title, p.status, p.published_at ? String(p.published_at).slice(0, 10) : "", p.url ? location.origin + p.url : "", p.views, p.clicks, p.enquiries, p.bookings]); });
  rows.push([]); rows.push(["Day", "", "", "", "Views", "Clicks to listing", "Enquiries", "Bookings"]);
  (j.days || []).forEach(function(d){ rows.push([d.day, "", "", "", d.views, d.clicks, d.enquiries || 0, d.bookings || 0]); });
  return rows.map(function(r){ return r.map(q).join(","); }).join("\r\n");
}

/* ---------------- events ---------------- */
function addKw(name){
  var l = L(CUR), i = $("#bbIn_" + name); if (!l || !i) return;
  var v = i.value.trim().toLowerCase().replace(/[\u2013\u2014]/g, "-"); if (!v) return;
  if (l.settings[name].indexOf(v) < 0) l.settings[name].push(v);
  i.value = ""; redrawTool(); saveSoon(); var j = $("#bbIn_" + name); if (j) j.focus();
}
function redrawTool(){ var l = L(CUR); if (!l || TAB !== "tool") return; var y = $("#bbBd").scrollTop; var r = running(l); $("#bbBd").innerHTML = (r ? $("#bbBd").querySelector(".bb-run").outerHTML : "") + toolHtml(l, !!r); $("#bbBd").scrollTop = y; }
function onKey(e){ if (e.key === "Enter" && e.target.id && /^bbIn_/.test(e.target.id)){ e.preventDefault(); addKw(e.target.id.slice(5)); } if (e.key === "Escape") close(); }
function onInput(e){
  var l = L(CUR); if (!l) return;
  if (e.target.id === "bbPrompt"){ l.settings.prompt = e.target.value; saveSoon(); }
  if (e.target.id === "bbCode"){ CODE = e.target.value.trim().toUpperCase().slice(0, 40); var bb = $("#bbBuy"), pp = pkg(PKG); if (bb && !bb.disabled) bb.textContent = CODE ? "Boost with code" : "Boost for " + money(pp.price_pence); }
}
function onChange(e){
  var t = e.target, l = L(CUR);
  if (t.id === "bbL"){ flush(); CUR = +t.value; var n = L(CUR); TAB = n && (running(n) || lastBoost(n)) ? "results" : "tool"; history.replaceState(null, "", "#boost=" + CUR); draw(); return; }
  if (t.id === "bbAll"){ flush(); ALL = t.checked; load(true).then(function(){ if (!L(CUR)) CUR = ST.listings[0] && ST.listings[0].id; draw(); }); return; }
  if (!l) return;
  if (t.name === "bbPkg"){ PKG = t.value; $$(".bb-p").forEach(function(x){ x.classList.toggle("on", !!$("input:checked", x)); }); foot(l, running(l)); return; }
  if (t.name === "bbTone"){ l.settings.tone = t.value; $$('[name="bbTone"]').forEach(function(x){ x.parentNode.classList.toggle("on", x.checked); }); saveSoon(); return; }
  if (t.hasAttribute("data-aud")){ var k = t.getAttribute("data-aud"), a = l.settings.audiences, i = a.indexOf(k); if (t.checked && i < 0) a.push(k); if (!t.checked && i >= 0) a.splice(i, 1); t.parentNode.classList.toggle("on", t.checked); saveSoon(); return; }
  if (t.hasAttribute("data-pick")){ var q = t.getAttribute("data-pick"), p = l.settings.picked, j = p.indexOf(q); if (t.checked && j < 0) p.push(q); if (!t.checked && j >= 0) p.splice(j, 1); saveSoon(); }
}
function onClick(e){
  var m = $("#bbM");
  var ed = e.target.closest("[data-editl]");
  if (ed && !API){ var eb = document.querySelector('#lcards [data-edit="' + ed.getAttribute("data-editl") + '"]'); close(); if (eb){ e.preventDefault(); eb.click(); } return; }
  if (e.target.closest("[data-newlisting]")){ close(); var nb = $("#newListing"); if (nb){ e.preventDefault(); nb.click(); } return; }
  if (e.target === m || e.target.closest("[data-bbclose]")){ close(); return; }  // links still navigate after closing
  var b = e.target.closest("button"); if (!b) return;
  var l = L(CUR);
  var tab = b.getAttribute("data-bbtab"); if (tab){ flush(); TAB = tab; draw(); return; }
  if (!l) return;
  var add = b.getAttribute("data-addkw"); if (add) return addKw(add);
  var rm = b.getAttribute("data-rm"); if (rm){ var p = rm.split(":"); l.settings[p[0]].splice(+p[1], 1); redrawTool(); saveSoon(); return; }
  if (b.hasAttribute("data-research")){ flush(); research(l, b.getAttribute("data-research") === "1"); return; }
  var ex = b.getAttribute("data-ex"); if (ex != null){ var ta = $("#bbPrompt"); var v = EXAMPLES[+ex]; ta.value = ta.value.trim() ? ta.value.trim() + " " + v : v; l.settings.prompt = ta.value; saveSoon(); ta.focus(); return; }
  if (b.hasAttribute("data-air")){
    var tx = ($("#bbAir") || {}).value || "", out = $("#bbAirOut");
    b.disabled = true; out.innerHTML = '<p class="bb-fine">Reading your text...</p>';
    api({action: "boost_airbnb", listing_id: l.id, text: tx}).then(function(j){
      b.disabled = false;
      out.innerHTML = j.needs_setup ? '<div class="msg">' + esc(j.message) + "</div>" : (j.title ? '<p class="bb-h">Title</p><p>' + esc(j.title) + "</p>" : "") + (j.summary ? '<p class="bb-h">Opening paragraph</p><p>' + esc(j.summary) + "</p>" : "") +
        ((j.tips || []).length ? '<p class="bb-h">Fixes</p><ul>' + j.tips.map(function(x){ return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") +
        ((j.missing || []).length ? '<p class="bb-h">Guests often ask about</p><ul>' + j.missing.map(function(x){ return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") + '<p class="bb-fine">' + esc(j.note || "") + "</p>";
    }, function(e2){ b.disabled = false; out.innerHTML = '<div class="msg err">' + esc(e2.message) + "</div>"; });
    return;
  }
  if (b.hasAttribute("data-csv")){ var rj = RESULTS[l.id]; if (!rj) return;
    var blob = new Blob(["\ufeff" + resultsCsv(rj)], {type: "text/csv;charset=utf-8"}), a2 = document.createElement("a");
    a2.href = URL.createObjectURL(blob); a2.download = "boost-results-" + (rj.listing && rj.listing.slug || l.id) + "-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a2); a2.click(); setTimeout(function(){ URL.revokeObjectURL(a2.href); a2.remove(); }, 1000); return; }
  var rp = b.getAttribute("data-rmpost");
  if (rp){ if (!confirm("Remove this post? If it is live, it comes down with the next site update.")) return;
    api({action: "host_remove_page", page_id: +rp, removed: true}).then(function(){ loadResults(l); }, function(e3){ alert(e3.message); }); return; }
  if (b.hasAttribute("data-code")){ var cw = b.parentNode.querySelector(".bb-add"); cw.hidden = false; b.remove(); $("#bbCode").focus(); return; }
  if (b.id === "bbBuy"){
    if (AS) { alert("You are viewing as admin: the host has to buy this."); return; }
    var p2 = pkg(PKG); b.disabled = true; b.textContent = "Opening secure payment...";
    clearTimeout(SAVE_T); SAVE_T = 0;
    var q2 = {action: "boost_checkout", listing_id: l.id, package: p2.key, settings: l.settings, return_to: RETURN_TO}; if (CODE) q2.code = CODE;
    api(q2).then(function(j){ location.href = j.url; },
      function(e4){ b.disabled = false; b.textContent = CODE ? "Boost with code" : "Boost for " + money(p2.price_pence); var old = $("#bbFt .msg.err"); if (old) old.remove(); var f = $("#bbFt"); f.insertAdjacentHTML("afterbegin", '<div class="msg err" style="margin-bottom:8px">' + esc(e4.message) + "</div>"); });
  }
}

/* ---------------- wiring ---------------- */
document.addEventListener("click", function(e){
  var b = e.target.closest("[data-boost]"); if (!b) return;
  e.preventDefault(); open(+b.getAttribute("data-boost") || null);
});
function fromUrl(){
  var q = new URLSearchParams(location.search), h = /^#boost(?:=(\d+))?$/.exec(location.hash);
  if (q.get("boost") === "paid" && q.get("order")){
    var id = q.get("order"); history.replaceState(null, "", location.pathname + location.hash);
    return api({action: "boost_confirm", order_id: id}).catch(function(){}).then(function(){ return load(true); }).then(function(){ open(h && +h[1], "results").then(function(){
      var bd = $("#bbBd"); if (bd) bd.insertAdjacentHTML("afterbegin", '<div class="msg ok">Thank you, your Boost is confirmed. BookHomes AI is researching keywords and writing your first posts. Book Homes checks them, then about one goes live each day.</div>'); }); });
  }
  if (q.get("boost") === "cancelled"){ history.replaceState(null, "", location.pathname + location.hash); }
  if (h) return open(h[1] ? +h[1] : null);
}
var started = false;
document.addEventListener("bh:host", function(e){
  if (!e.detail || e.detail.type !== "me") return;
  watch();
  setTimeout(function(){ load(!started).then(function(){ if (started) return; started = true; fromUrl(); }).catch(function(){}); }, 0);
});
window.addEventListener("hashchange", function(){ if (ST) drawEd(); if (/^#boost/.test(location.hash) && !$("#bbM") && (started || API)) fromUrl(); });
window.BHBoost = {
  open: open, reload: function(){ return load(true); },
  init: function(o){ API = o.api; RETURN_TO = o.returnTo || "ai"; started = true; return load(true).then(function(j){ fromUrl(); return j; }); },
  state: function(){ return ST; }
};
})();
