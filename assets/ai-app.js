/* BookHomes AI app (/ai/app). Rebuilt 29 Nov 2026: BookHomes AI = Boost for your BookHomes listings (docs/ai/BOOST.md).
   Same Supabase Auth accounts as /host. Signed in: your BookHomes listings, one "Boost with AI" button (the Boost screen is
   assets/host-boost.js, shared with the host portal). No listing yet: "List your home first (2 minutes)" -> /host.
   Kept: the training-data notice and the Settings opt-out (bookhomes-ai data_* actions, docs/ai/DATA.md).
   Retired: AI score, checks, credits, Pro and Autopilot (old accounts still sign in; nothing is charged). */
(function(){
"use strict";
var SUPABASE_URL = "https://kddhkuwnkkjcnbjegsmc.supabase.co";
var SUPABASE_KEY = "sb_publishable_zASd1ua4ZuknbOatR4MnTA_nVwqRZlR";
var FN = SUPABASE_URL + "/functions/v1/";
var REDIRECT = location.origin + "/ai/app";
var $ = function(s, r){ return (r || document).querySelector(s); };
var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(v){ return String(v == null ? "" : v).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
function money(p){ var n = (+p || 0) / 100; return "£" + (n % 1 ? n.toFixed(2) : n.toFixed(0)); }
function show(el, on){ (typeof el === "string" ? $(el) : el).classList.toggle("hidden", !on); }
function msg(sel, t, kind){ var b = $(sel); b.innerHTML = t ? '<div class="msg ' + (kind || "err") + '">' + esc(t) + "</div>" : ""; }
var TT = 0;
function toast(t){ var b = $("#toast"); b.textContent = t; show(b, true); clearTimeout(TT); TT = setTimeout(function(){ show(b, false); }, 4200); }
var fmtD = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short"});
function d(s){ return s ? fmtD.format(new Date(s)) : "-"; }

var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit"}});
var SESSION = null, ME = null, CUR = null, DET = null, SIGNUP = true, BUSY = {};
var Q = new URLSearchParams(location.search);

function api(fn, body){
  return sb.auth.getSession().then(function(r){
    var t = r.data && r.data.session && r.data.session.access_token;
    if (!t) throw new Error("Please log in again.");
    return fetch(FN + fn, {method: "POST", headers: {"Content-Type": "application/json", "Authorization": "Bearer " + t, "apikey": SUPABASE_KEY}, body: JSON.stringify(body || {})});
  }).then(function(res){ return res.json().catch(function(){ return {}; }).then(function(j){ if (!res.ok){ var e = new Error(j.error || ("Error " + res.status)); e.code = j.code; throw e; } return j; }); });
}
var ai = function(b){ return api("bookhomes-ai", b); };

function niceErr(e){
  var m = (e && e.message) || String(e || "Something went wrong.");
  if (/invalid login credentials/i.test(m)) return "Wrong email or password.";
  if (/email not confirmed/i.test(m)) return "Please confirm your email first: open the link we sent you.";
  if (/already registered/i.test(m)) return "There's already an account with that email. Log in instead.";
  if (/rate limit|too many|security purposes/i.test(m)) return "Too many tries. Please wait a minute and try again.";
  if (/password should|weak password|pwned/i.test(m)) return "Please choose a stronger password: at least 10 characters, not one used on other sites.";
  if (/failed to fetch|network/i.test(m)) return "We couldn't reach BookHomes AI. Check your connection and try again.";
  return m;
}

/* ---------------- auth ---------------- */
function view(n){ ["Load", "Auth", "SetPw", "Dash"].forEach(function(v){ show("#v" + v, v === n); }); }
function setMode(signup){
  SIGNUP = signup;
  $("#tSignup").setAttribute("aria-selected", signup ? "true" : "false"); $("#tLogin").setAttribute("aria-selected", signup ? "false" : "true");
  $("#auBtn").textContent = signup ? "Create account" : "Log in";
  $("#auPw").setAttribute("autocomplete", signup ? "new-password" : "current-password");
  show("#pwHint", signup); show("#forgot", !signup); msg("#auMsg", "");
}
$("#tSignup").addEventListener("click", function(){ setMode(true); });
$("#tLogin").addEventListener("click", function(){ setMode(false); });
$("#auForm").addEventListener("submit", function(e){
  e.preventDefault();
  var em = $("#auEmail").value.trim().toLowerCase(), pw = $("#auPw").value, b = $("#auBtn");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return msg("#auMsg", "Please enter your email.");
  if (pw.length < (SIGNUP ? 10 : 1)) return msg("#auMsg", SIGNUP ? "Use at least 10 characters for your password." : "Please enter your password.");
  b.disabled = true;
  if (SIGNUP) noteFlag();
  var p = SIGNUP ? sb.auth.signUp({email: em, password: pw, options: {emailRedirectTo: REDIRECT, data: {app: "bookhomes_ai"}}})
                 : sb.auth.signInWithPassword({email: em, password: pw});
  p.then(function(r){
    b.disabled = false;
    if (r.error) return msg("#auMsg", niceErr(r.error));
    if (SIGNUP && !r.data.session) msg("#auMsg", "Nearly there: we've sent a link to " + em + ". Open it to confirm your email (check spam too).", "ok");
  }, function(err){ b.disabled = false; msg("#auMsg", niceErr(err)); });
});
function noteFlag(){ try { localStorage.setItem("bhai_notice", "signup"); } catch (e) {} } // the sign-up form showed the data notice
$("#gBtn").addEventListener("click", function(){
  if (SIGNUP) noteFlag();
  sb.auth.signInWithOAuth({provider: "google", options: {redirectTo: REDIRECT}}).then(function(r){
    if (r.error) msg("#auMsg", /not enabled|unsupported provider/i.test(r.error.message) ? "Google sign-in is not switched on here yet. Please use email." : niceErr(r.error));
  });
});
$("#forgot").addEventListener("click", function(){
  var em = $("#auEmail").value.trim().toLowerCase();
  if (!em) return msg("#auMsg", "Type your email above first.");
  sb.auth.resetPasswordForEmail(em, {redirectTo: REDIRECT}).then(function(r){ msg("#auMsg", r.error ? niceErr(r.error) : "If there's an account for " + em + ", a reset link is on its way.", r.error ? "err" : "ok"); });
});
$("#spForm").addEventListener("submit", function(e){
  e.preventDefault();
  var pw = $("#spPw").value; if (pw.length < 10) return msg("#spMsg", "At least 10 characters.");
  sb.auth.updateUser({password: pw}).then(function(r){ if (r.error) return msg("#spMsg", niceErr(r.error)); toast("Password saved"); boot(); });
});
$("#outBtn").addEventListener("click", function(){ sb.auth.signOut().then(function(){ location.href = "/ai/app"; }); });

var RECOVERY = false;
sb.auth.onAuthStateChange(function(evt, session){
  if (evt === "PASSWORD_RECOVERY"){ RECOVERY = true; setTimeout(function(){ view("SetPw"); }, 0); return; }
  if (/^(INITIAL_SESSION|SIGNED_IN|SIGNED_OUT)$/.test(evt)) setTimeout(function(){ route(session); }, 0);
  if (evt === "SIGNED_IN" && /access_token|error_description/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
});
function route(session){
  SESSION = session || null;
  show("#who", !!session); show("#outBtn", !!session);
  if (!session){ ME = null; view("Auth"); setMode(!/login/.test(location.hash)); return; }
  if (RECOVERY) return;
  $("#who").textContent = session.user.email || "";
  boot();
}

function notice(){
  var dd = ME.data; if (!dd || !dd.needs_notice) return;
  var src = ""; try { src = localStorage.getItem("bhai_notice") || ""; localStorage.removeItem("bhai_notice"); } catch (e) {}
  if (src !== "signup") $("#banner").innerHTML = '<div class="ai-card note" role="status"><p>' + esc(dd.notice_text) + ' <a href="/privacy">How we use data</a>.</p><div class="acts"><a class="btn ghost xs" href="#settings">Settings</a><button type="button" class="btn xs" data-noteok>OK</button></div></div>';
  ai({action: "data_notice_seen", source: src === "signup" ? "signup" : "banner"}).then(function(){ dd.needs_notice = false; }, function(){});
}
function drawSettings(){
  var box = $("#settings"), dd = ME.data; if (!box) return;
  if (!dd){ show(box, false); return; }
  show(box, true);
  // design pass (AGENT 3, 4 Dec 2026): short on phones. A switch, one plain line, the full explainer behind "What we use".
  box.innerHTML = '<h2 id="setH">Settings</h2><label class="tog sw"><span><b>Use my data to improve BookHomes AI</b><small>' + (dd.use_data ? "On. Personal details are always removed." : "Off since " + d(dd.opt_out_at) + ".") + '</small></span><input type="checkbox" role="switch" id="useData" aria-describedby="useDataMore"' + (dd.use_data ? " checked" : "") + "></label>" +
    '<details class="ai-more"><summary>What we use</summary><p id="useDataMore">We use your listing details and results, with personal details (names, emails, phone numbers, addresses, guest and payment details) removed, to train and improve BookHomes AI. Switch this off at any time: we stop collecting and remove your data from our training set. <a href="/privacy">Privacy policy</a></p></details>';
}

/* ---------------- dashboard: pick a listing, Boost ---------------- */
var BOOTED = false;
function boot(){
  if (!ME) view("Load");
  ai({action: "me"}).then(function(j){ ME = j; notice(); drawSettings(); }, function(){ ME = {}; });
  if (!window.BHBoost){ view("Dash"); $("#body").innerHTML = errCard("The Boost screen did not load", "Check your connection and try again."); return Promise.resolve(); }
  return window.BHBoost.init({api: api, returnTo: "ai"}).then(function(st){ view("Dash"); BOOTED = true; draw(st); },
    function(e){ view("Dash"); $("#body").innerHTML = errCard("We could not load your listings", /^(Error \d+|Server error|Internal server error)$/i.test(niceErr(e)) ? "Something went wrong on our side. Nothing is lost: please try again in a minute." : niceErr(e)); });
}
/* design pass (AGENT 3, 3 Dec 2026): calm error card, empty state with steps, listing rows with Boost status and one primary action */
var ICO = {
  home: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
  warn: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8v5"/><path d="M12 16.5v.5"/><circle cx="12" cy="12" r="9"/></svg>'
};
function errCard(title, text){
  return '<section class="ai-card ai-state" role="alert"><span class="ic warn">' + ICO.warn + "</span><h1>" + esc(title) + '</h1><p class="lead">' + esc(text) + "</p>" +
    '<button class="btn" type="button" onclick="location.reload()">Try again</button><p class="fine">Still not working? Email <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a>.</p></section>';
}
var RUN = ["paid", "needs_setup", "researching", "planning", "writing", "host_review", "admin_review", "publishing", "cost_hold"];
// One plain status line per listing (from boost_status orders; newest first).
function lstate(l){
  // design pass (AGENT 3, 7 Dec 2026 evening): say where a listing that is not live is, and the date a host pause ends.
  // design pass (AGENT 3, 24 Dec 2026): a paid Boost on a listing that is not live says it is on hold, not "unpause to boost".
  var oh = !l.boostable && (l.orders || []).filter(function(o){ return /^boost/.test(o.package) && RUN.indexOf(o.status) >= 0; })[0];
  if (oh) return {k: "hold", t: (oh.package === "boost90" ? "Boost 3 months" : "Boost 30") + " on hold: " + ({pending: "Book Homes is checking your listing", rejected: "make the changes asked"}[l.status] || "make your listing live again"), o: oh, live: Math.min(+oh.live || 0, +oh.posts || 0), off: 1};
  if (!l.boostable) return {k: "off", t: {pending: "Book Homes is checking it", rejected: "Changes asked: update it first", paused: "Listing paused: unpause to boost"}[l.status] || "Draft: finish it first",
    a: {pending: "View", rejected: "Make changes", paused: "Open"}[l.status] || "Finish listing"};
  var bs = (l.orders || []).filter(function(o){ return /^boost/.test(o.package) && o.status !== "cancelled" && o.status !== "refunded" && o.status !== "checkout"; });
  var o = bs.filter(function(x){ return RUN.indexOf(x.status) >= 0; })[0] || bs[0];
  if (!o) return {k: "new", t: "Not boosted yet"};
  var nm = o.package === "boost90" ? "Boost 3 months" : "Boost 30", live = Math.min(+o.live || 0, +o.posts || 0);
  if (o.status === "cost_hold") return {k: "hold", t: nm + ": paused for now", o: o, live: live};
  if (o.status === "failed") return {k: "hold", t: nm + ": paused, Book Homes is sorting it out" + (live ? " · " + live + " of " + o.posts + " live" : ""), o: o, live: live};
  if (o.paused_at && RUN.indexOf(o.status) >= 0) return {k: "hold", t: nm + ": paused by you" + (o.pause_ends_at ? ", starts again " + d(o.pause_ends_at) : "") + (live ? " · " + live + " of " + o.posts + " live" : ""), o: o, live: live};
  if (o.status === "host_review") return {k: "on", t: nm + ": new posts ready for you to check", o: o, live: live};
  if (RUN.indexOf(o.status) >= 0) return {k: "on", t: live ? nm + ": " + live + " of " + o.posts + " posts live" : nm + ": first posts on the way", o: o, live: live};
  return {k: "done", t: nm + " finished: " + live + " posts live", o: o, live: live};
}
function draw(st){
  var ls = (st && st.listings) || [];
  if (!ls.length){
    $("#body").innerHTML = '<section class="ai-card ai-state"><span class="ic">' + ICO.home + '</span><h1>List your home first</h1><p class="lead">BookHomes AI boosts homes listed on BookHomes. It writes guide and Q&amp;A posts about your home and its area on bookhomes.co.uk, each linking to your listing.</p>' +
      '<ol class="ai-steps"><li><span>1</span>Add the basics of your home (about 2 minutes, same login).</li><li><span>2</span>Book Homes checks it, usually within one working day.</li><li><span>3</span>Come back here and choose a Boost.</li></ol>' +
      '<a class="btn block" href="/host/#wizard=new">List your home first (2 minutes)</a>' +
      '<p class="fine">Not a BookHomes host yet? Your account still works here, and nothing is charged.</p></section>';
    return;
  }
  var S = ls.map(lstate);
  // design pass (AGENT 3, 17 Dec 2026): a home not boosted yet says what Boost costs, so the price is clear before opening it.
  var pk = (st.packages || [])[0];
  if (pk) S.forEach(function(x){ if (x.k === "new") x.t = "Not boosted yet · from " + money(pk.price_pence); });
  // Exactly one filled button: the first live home not boosted yet, else the first running Boost, else a paused one, else the first live home.
  var pi = S.findIndex(function(x){ return x.k === "new"; });
  // design pass (AGENT 3, 1 Jan 2027): a running Boost gets the filled button before a paused or on-hold one.
  if (pi < 0) pi = S.findIndex(function(x){ return x.k === "on"; });
  if (pi < 0) pi = S.findIndex(function(x){ return x.k === "hold"; });
  if (pi < 0) pi = S.findIndex(function(x){ return x.k !== "off"; });
  $("#body").innerHTML = '<section class="ai-card ai-dash"><h1>Your listings</h1><p class="lead">Choose a home to boost. BookHomes AI writes guide and Q&amp;A posts that help guests find it. Rankings are not guaranteed.</p>' +
    '<ul class="bl2">' + ls.map(function(l, i){ var s = S[i], prim = i === pi;
      var act = s.k === "off" ? '<a class="pb" href="/host/#edit=' + l.id + '">' + esc(s.a) + "</a>"
        : '<button type="button" class="pb' + (prim ? " p" : "") + '" data-boost="' + l.id + '" aria-label="' + esc((s.k === "new" ? "Boost " : "Open Boost for ") + l.title) + '">' + (s.k === "new" ? "Boost" : s.off ? "What to do" : "See results") + "</button>";
      return '<li class="' + s.k + '"><span class="th" aria-hidden="true">' + ICO.home + '</span><div class="w"><b>' + esc(l.title) + "</b><small>" + esc(l.rental_type === "long" ? "Long-term let" : "Short stay") + (l.area ? " · " + esc(l.area) : "") + "</small>" +
        '<span class="st"><i aria-hidden="true"></i>' + esc(s.t) + "</span>" +
        (s.o && s.o.posts && (s.k === "on" || s.k === "hold") ? '<span class="pg" aria-hidden="true"><i style="width:' + Math.round(100 * s.live / s.o.posts) + '%"></i></span>' : "") + "</div>" + act + "</li>"; }).join("") + "</ul>" +
    '<p class="fine"><a href="/host/#wizard=new">Add another home</a> or manage your listings in the <a href="/host/">host portal</a>.</p></section>';
}
// The Boost sheet closed: redraw the rows now from what it saw, then from a fresh boost_status (status lines lagged until reload).
document.addEventListener("bh:boost-closed", function(){
  if (!BOOTED || !window.BHBoost) return;
  var st = window.BHBoost.state(); if (st) draw(st);
  window.BHBoost.reload().then(draw, function(){});
});
$("#banner").addEventListener("click", function(e){ if (e.target.closest("[data-noteok]")) $("#banner").innerHTML = ""; });
document.addEventListener("change", function(e){
  if (e.target.id !== "useData") return;
  var on = e.target.checked, t = e.target;
  // design pass (AGENT 3, 11 Dec 2026): switching off asks inline under the switch, not with a browser confirm().
  if (!on){ t.checked = true; askOff(); return; }
  setData(true);
});
function askOff(){
  if ($("#dataAsk")) return $("#dataAsk [data-dataoff]").focus();
  $("#settings .tog.sw").insertAdjacentHTML("afterend", '<div class="ai-ask" id="dataAsk" role="group" aria-labelledby="dataAskQ"><p id="dataAskQ"><b>Switch this off?</b> We stop collecting your data and remove what we hold from our training set.</p>' +
    '<div class="acts"><button type="button" class="btn ghost" data-datakeep>Keep it on</button><button type="button" class="btn" data-dataoff>Switch off</button></div></div>');
  $("#dataAsk [data-dataoff]").focus();
}
document.addEventListener("click", function(e){
  if (e.target.closest("[data-datakeep]")){ var a = $("#dataAsk"); if (a) a.remove(); $("#useData").focus(); return; }
  var off = e.target.closest("[data-dataoff]"); if (!off) return;
  off.disabled = true; off.textContent = "Switching off...";
  setData(false);
});
function setData(on){
  var t = $("#useData");
  t.disabled = true;
  ai({action: "data_set", use_data: on}).then(function(j){ ME.data.use_data = j.use_data; ME.data.opt_out_at = j.opt_out_at; drawSettings(); toast(on ? "Thanks: your data helps improve BookHomes AI" : "Done: we no longer use your data" + (j.withdrawn ? " and removed " + j.withdrawn + " item" + (j.withdrawn === 1 ? "" : "s") : "")); },
    function(err){ t.disabled = false; t.checked = !on; var b = $("#dataAsk [data-dataoff]"); if (b){ b.disabled = false; b.textContent = "Switch off"; } toast(niceErr(err)); });
}
})();
