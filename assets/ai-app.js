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
  box.innerHTML = '<h2 id="setH">Settings</h2><label class="tog"><input type="checkbox" id="useData"' + (dd.use_data ? " checked" : "") + '><span><b>Use my data to improve BookHomes AI</b><small>We use your listing details and results, with personal details (names, emails, phone numbers, addresses, guest and payment details) removed, to train and improve BookHomes AI. Switch this off at any time: we stop collecting and remove your data from our training set.' + (dd.use_data ? "" : " Off since " + d(dd.opt_out_at) + ".") + ' <a href="/privacy">Privacy policy</a></small></span></label>';
}

/* ---------------- dashboard: pick a listing, Boost ---------------- */
var BOOTED = false;
function boot(){
  if (!ME) view("Load");
  ai({action: "me"}).then(function(j){ ME = j; notice(); drawSettings(); }, function(){ ME = {}; });
  if (!window.BHBoost){ view("Dash"); $("#body").innerHTML = '<div class="ai-card"><div class="msg err">The Boost screen did not load. Check your connection and try again.</div><button class="btn" type="button" onclick="location.reload()">Try again</button></div>'; return Promise.resolve(); }
  return window.BHBoost.init({api: api, returnTo: "ai"}).then(function(st){ view("Dash"); BOOTED = true; draw(st); },
    function(e){ view("Dash"); $("#body").innerHTML = '<div class="ai-card"><div class="msg err">' + esc(niceErr(e)) + '</div><button class="btn" type="button" onclick="location.reload()">Try again</button></div>'; });
}
function draw(st){
  var ls = (st && st.listings) || [], live = ls.filter(function(l){ return l.boostable; });
  if (!ls.length){
    $("#body").innerHTML = '<section class="ai-card"><h1>List your home first</h1><p class="lead">BookHomes AI boosts homes listed on BookHomes: it writes guide and Q&amp;A posts about your home and its area on bookhomes.co.uk, linking to your listing.</p>' +
      '<p>The first step takes about 2 minutes. Use the same login.</p><a class="btn block" href="/host/#wizard=new">List your home first (2 minutes)</a>' +
      '<p class="fine">Not a BookHomes host? Your account still works here, and nothing is charged.</p></section>';
    return;
  }
  $("#body").innerHTML = '<section class="ai-card"><h1>Boost your listing</h1><p class="lead">Pick a listing, choose a Boost, and BookHomes AI writes posts that help guests find it. Rankings are not guaranteed.</p>' +
    '<ul class="bl">' + ls.map(function(l){ var o = (l.orders || [])[0];
      return '<li><span><b>' + esc(l.title) + "</b><small>" + esc(l.rental_type === "long" ? "Long-term let" : "Short stay") + (l.area ? " · " + esc(l.area) : "") +
        (l.boostable ? (o && /^boost/.test(o.package) ? " · Boost: " + (o.live || 0) + " of " + o.posts + " posts live" : "") : " · publish first") + "</small></span>" +
        (l.boostable ? '<button type="button" class="linkbtn" data-boost="' + l.id + '">Open</button>' : '<a class="linkbtn" href="/host/#edit=' + l.id + '">Finish</a>') + "</li>"; }).join("") + "</ul>" +
    (live.length ? '<button type="button" class="btn block" data-boost="' + live[0].id + '">Boost with AI</button>' : '<a class="btn block" href="/host/">Finish your listing</a>') +
    '<p class="fine">Manage everything else about your listings in the <a href="/host/">host portal</a>.</p></section>';
}
$("#banner").addEventListener("click", function(e){ if (e.target.closest("[data-noteok]")) $("#banner").innerHTML = ""; });
document.addEventListener("change", function(e){
  if (e.target.id !== "useData") return;
  var on = e.target.checked, t = e.target;
  if (!on && !confirm("Stop using your data to improve BookHomes AI? We'll stop collecting it and remove what we hold from our training set.")){ t.checked = true; return; }
  t.disabled = true;
  ai({action: "data_set", use_data: on}).then(function(j){ ME.data.use_data = j.use_data; ME.data.opt_out_at = j.opt_out_at; drawSettings(); toast(on ? "Thanks: your data helps improve BookHomes AI" : "Done: we no longer use your data" + (j.withdrawn ? " and removed " + j.withdrawn + " item" + (j.withdrawn === 1 ? "" : "s") : "")); },
    function(err){ t.disabled = false; t.checked = !on; toast(niceErr(err)); });
});
})();
