/* BookHomes AI app (/ai/app, 29 Nov 2026). Vanilla JS, same Supabase Auth accounts as /host.
   Sign up / log in, add a listing (paste a link: Airbnb links are read automatically; or fill in a short form),
   then per listing: AI Visibility Score ring + top 5 fixes, AI checks by engine, Generate (credit cost shown),
   drafts (Approve / Copy), public AI profile, "Ask BookHomes AI" chat, and Billing (plan, credits, packs, Stripe portal).
   API: bookhomes-ai and bookhomes-ai-billing. ?next=plan:pro|pack:credits_200 continues to checkout after sign-in. */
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
var START = {pro: "plan:pro", autopilot: "plan:autopilot", "pack-200": "pack:credits_200", "pack-600": "pack:credits_600", "pack-1500": "pack:credits_1500"}; // /ai page buttons: ?start=
var NEXT = Q.get("next") || START[Q.get("start") || ""] || "";
try { if (NEXT) sessionStorage.setItem("bhai_next", NEXT); else NEXT = sessionStorage.getItem("bhai_next") || ""; } catch (e) {}

function api(fn, body){
  return sb.auth.getSession().then(function(r){
    var t = r.data && r.data.session && r.data.session.access_token;
    if (!t) throw new Error("Please log in again.");
    return fetch(FN + fn, {method: "POST", headers: {"Content-Type": "application/json", "Authorization": "Bearer " + t, "apikey": SUPABASE_KEY}, body: JSON.stringify(body || {})});
  }).then(function(res){ return res.json().catch(function(){ return {}; }).then(function(j){ if (!res.ok){ var e = new Error(j.error || ("Error " + res.status)); e.code = j.code; throw e; } return j; }); });
}
var ai = function(b){ return api("bookhomes-ai", b); };
var bill = function(b){ return api("bookhomes-ai-billing", b); };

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
  $("#auBtn").textContent = signup ? "Create free account" : "Log in";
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
  sb.auth.signInWithOAuth({provider: "google", options: {redirectTo: REDIRECT + (NEXT ? "?next=" + encodeURIComponent(NEXT) : "")}}).then(function(r){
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
  if (!session){ ME = null; view("Auth"); setMode(!/login/.test(location.hash)); if (NEXT) $("#auLead").textContent = "Create a free account or log in to continue to checkout. Already a Book Homes host? Use the same login."; return; }
  if (RECOVERY) return;
  $("#who").textContent = session.user.email || "";
  boot();
}

/* ---------------- dashboard ---------------- */
function boot(){
  if (!ME) view("Load");
  return ai({action: "me"}).then(function(j){
    ME = fixIds(j); view("Dash"); notice();
    var sid = Q.get("session_id");
    if (Q.get("checkout") === "success" && sid){
      history.replaceState(null, "", location.pathname);
      return bill({action: "verify", session_id: sid}).then(function(v){ toast(v.applied === "credits" ? "Credits added. Thank you!" : v.applied === "pro" ? "Pro is on. Thank you!" : v.applied === "autopilot" ? "Agent Autopilot is on." : "Payment received."); Q = new URLSearchParams(""); return boot(); },
        function(e){ toast(niceErr(e)); draw(); });
    }
    if (Q.get("checkout") === "cancelled"){ history.replaceState(null, "", location.pathname); Q = new URLSearchParams(""); toast("Checkout cancelled. You have not been charged."); }
    if (NEXT){ var n = NEXT; NEXT = ""; try { sessionStorage.removeItem("bhai_next"); } catch (e) {} return go(n); }
    draw();
  }, function(e){ view("Dash"); $("#body").innerHTML = '<div class="ai-card"><div class="msg err">' + esc(niceErr(e)) + '</div><button class="btn" type="button" onclick="location.reload()">Try again</button></div>'; });
}
/* ---------------- data notice + settings (docs/ai/DATA.md). Older API without "data": nothing shows. ---------------- */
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
function fixIds(j){ (j.listings || []).forEach(function(l){ l.id = +l.id; }); (j.bookhomes_listings || []).forEach(function(l){ l.id = +l.id; }); return j; } // bigint ids arrive as strings
function go(next){
  var m = /^(plan|pack):([a-z0-9_]+)$/.exec(next || "");
  if (!m){ draw(); return; }
  var body = m[1] === "plan" ? {plan: m[2]} : {pack: m[2]};
  return bill(body).then(function(j){ if (j.url && !j.needs_login) location.href = j.url; else draw(); }, function(e){ draw(); toast(niceErr(e)); });
}
function acctBar(){
  var a = ME.account;
  return '<span class="chip ' + (a.plan === "pro" ? "pro" : "") + '">' + (a.plan === "pro" ? "Pro" + (a.pro_quantity > 1 ? " x" + a.pro_quantity : "") : "Free plan") + "</span>" +
    (a.autopilot ? '<span class="chip pro">Autopilot</span>' : "") +
    '<span class="chip">' + esc(a.credits) + " credits</span>" +
    (ME.config.writer_ready ? "" : '<span class="chip warn">AI writer switches on soon</span>') +
    '<a class="btn ghost xs" href="#billing">Billing</a>';
}
function draw(){
  $("#acct").innerHTML = acctBar();
  var ls = ME.listings || [];
  if (CUR && !ls.some(function(l){ return l.id === CUR; })) CUR = null;
  if (!CUR && ls.length){ var h = /#l=(\d+)/.exec(location.hash); CUR = h && ls.some(function(l){ return l.id === +h[1]; }) ? +h[1] : ls[0].id; }
  $("#lsel").innerHTML = ls.map(function(l){ return '<button type="button" data-l="' + l.id + '" aria-current="' + (l.id === CUR ? "true" : "false") + '">' + esc(l.name) + (l.score != null ? " · " + l.score : "") + "</button>"; }).join("") +
    (ls.length ? '<button type="button" data-add>+ Add listing</button>' : "");
  drawBilling(); drawSettings();
  if (!ls.length){ $("#body").innerHTML = addForm(); wireAdd(); return; }
  loadListing(CUR);
}
document.addEventListener("click", function(e){
  var t = e.target.closest("[data-l]"); if (t){ CUR = +t.getAttribute("data-l"); history.replaceState(null, "", "#l=" + CUR); draw(); return; }
  if (e.target.closest("[data-add]")){ var a = ME.account; if ((ME.listings || []).length >= a.listing_limit) return upsell(a.plan === "pro" ? "seat" : "pro"); sheet(addForm(true)); wireAdd(); return; }
});

function loadListing(id){
  $("#body").innerHTML = '<div class="ai-card"><p class="muted">Loading your listing...</p></div>';
  return ai({action: "listing", id: id}).then(function(j){ DET = j; j.listing.id = +j.listing.id; (j.outputs || []).forEach(function(o){ o.id = +o.id; }); drawListing(); }, function(e){ $("#body").innerHTML = '<div class="ai-card"><div class="msg err">' + esc(niceErr(e)) + "</div></div>"; });
}
function ring(n){
  var r = 52, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, +n || 0)), col = v >= 75 ? "#1f4d3a" : v >= 50 ? "#c8873a" : "#b42318";
  return '<div class="ring" role="img" aria-label="AI Visibility Score ' + v + ' out of 100"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#ececec" stroke-width="12"/><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + (c * v / 100).toFixed(1) + " " + c.toFixed(1) + '"/></svg><b>' + v + "</b></div>";
}
var TYPE = {copy: "Listing copy", qa_pack: "AI answer pack", social: "Social post", meta_ads: "Meta ad set", gbp_post: "Google Business post", guide: "Guide page", report: "Visibility report"};
function drawListing(){
  var l = DET.listing, sc = DET.score || {score: 0, fixes: []}, a = ME.account, pro = a.plan === "pro", cfg = ME.config;
  var h = "";
  // score
  h += '<section class="ai-card"><div class="score">' + ring(sc.score) + '<div><h2>AI Visibility Score</h2><p class="muted" style="font-size:14px;margin-bottom:6px">How ready ' + esc(l.name) + ' is to be understood and recommended by Google and AI assistants. Higher scores help your listing get found; nobody can guarantee rankings.</p>' +
    (sc.fixes.length ? '<h3>Top ' + sc.fixes.length + ' fixes</h3><ol class="fixes">' + sc.fixes.map(function(f){ return "<li><span>" + esc(f.fix) + "</span><em>+" + (f.points - f.got) + "</em></li>"; }).join("") + "</ol>" : '<p class="msg ok">Everything on the checklist is done. Nice work.</p>') +
    '<div class="acts"><button type="button" class="btn sm" data-edit>Edit details</button></div></div></div></section>';
  // AI check
  var ck = DET.checks || {}, run = ck.latest;
  h += '<section class="ai-card"><h2>AI visibility check</h2><p class="muted" style="font-size:14px">We ask AI assistants the questions real guests ask about ' + esc(l.area || "your area") + ' and record whether they mention your home.' + (pro ? " Runs every week." : "") + "</p>" +
    '<div class="eng">' + cfg.engines.map(function(e){ return '<span class="' + (e.on ? "on" : "") + '">' + esc(e.label) + (e.on ? "" : " (soon)") + "</span>"; }).join("") + "</div>";
  if (ck.trend && ck.trend.length > 1) h += '<div class="trend" aria-label="Mentions over time">' + ck.trend.map(function(t){ var p = t.asked ? t.mentioned / t.asked : 0; return '<i title="' + d(t.run_at) + ": " + t.mentioned + "/" + t.asked + '" style="height:' + Math.max(6, Math.round(p * 100)) + '%"></i>'; }).join("") + '</div><p class="fine" style="margin-top:0">Share of answers that mentioned you, per check.</p>';
  if (run){
    h += '<p style="font-size:14px;margin:6px 0"><b>' + run.mentioned + " of " + run.asked + "</b> answers mentioned you on " + d(run.run_at) + '.</p><table class="tbl"><thead><tr><th style="width:24%">Engine</th><th class="hm">Question</th><th style="width:22%">Mentioned</th></tr></thead><tbody>' +
      run.rows.map(function(r){ var en = cfg.engines.filter(function(e){ return e.engine === r.engine; })[0]; return "<tr><td>" + esc(en ? en.label : r.engine) + '</td><td class="q hm">' + esc(r.question) + "</td><td>" + (r.mentioned == null ? '<span class="no">No answer</span>' : r.mentioned ? '<span class="yes">Yes</span>' : '<span class="no">No</span>') + (r.excerpt ? '<div class="ex">' + esc(r.excerpt.slice(0, 220)) + "</div>" : "") + "</td></tr>"; }).join("") + "</tbody></table>";
  } else h += '<p class="msg info">No checks yet.</p>';
  h += '<div class="acts"><button type="button" class="btn sm" data-check' + (pro ? "" : " data-locked") + ">" + (pro ? "Run AI check" : "Run AI check (Pro)") + "</button></div></section>";
  // generate
  h += '<section class="ai-card"><h2>Create with AI</h2><p class="muted" style="font-size:14px;margin-bottom:10px">Drafts use only the facts you gave us. Nothing is posted anywhere: you approve and copy.' + (cfg.writer_ready ? "" : " <b>The AI writer switches on soon.</b>") + '</p><div class="gens">' +
    Object.keys(cfg.costs).map(function(k){ var c = cfg.costs[k]; var lock = c.pro_only && !pro; return '<button type="button" class="gen" data-gen="' + k + '"' + (lock ? " data-locked" : "") + ">" + esc(c.label) + "<small>" + (c.credits ? c.credits + " credit" + (c.credits === 1 ? "" : "s") : lock ? "Pro" : "Included in Pro") + "</small></button>"; }).join("") + "</div></section>";
  // drafts
  var outs = DET.outputs || [];
  h += '<section class="ai-card"><h2>Drafts</h2>' + (outs.length ? outs.map(draftHtml).join("") : '<p class="muted" style="font-size:14px">Your drafts appear here.</p>') + "</section>";
  // profile
  var live = l.profile_status === "live", url = l.profile_slug ? location.origin + "/ai/p/" + l.profile_slug : "";
  h += '<section class="ai-card"><h2>AI profile page</h2><p class="muted" style="font-size:14px">A public page with your home\'s facts in a format search engines and AI assistants read (structured data, Q&As and links to where guests can book). It is only published after you confirm the details are accurate.</p>' +
    (live ? '<p class="msg ok">Live: <a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(url) + '</a></p><div class="acts"><button type="button" class="btn ghost sm" data-unpub>Unpublish</button><button type="button" class="btn ghost sm" data-copy="' + esc(url) + '">Copy link</button></div>'
      : pro ? '<label class="f" style="display:flex;gap:10px;align-items:flex-start;font-weight:500"><input type="checkbox" id="pfOk" style="width:22px;height:22px;margin:0;flex:0 0 22px"> I confirm these details are accurate and I have the right to advertise this home.</label><button type="button" class="btn sm" data-pub>Publish my AI profile</button>'
      : '<button type="button" class="btn sm" data-locked>Publish (Pro)</button>') + "</section>";
  // chat
  h += '<section class="ai-card"><h2>Ask BookHomes AI</h2><div class="chat" id="chat">' + (DET.chat || []).map(function(m){ return '<div class="bub ' + m.role + '">' + esc(m.content) + "</div>"; }).join("") +
    ((DET.chat || []).length ? "" : '<div class="bub assistant">Hi! Ask me anything about getting ' + esc(l.name) + ' found, for example "What should I fix first?"</div>') +
    '</div><form class="chatf" id="chatF"><input id="chatIn" maxlength="2000" placeholder="Ask a question" aria-label="Ask BookHomes AI"><button class="btn sm" type="submit">Send</button></form>' + (pro ? "" : '<p class="fine">Free plan: 5 questions a day.</p>') + "</section>";
  h += '<p class="fine" style="text-align:center;margin-bottom:12px"><button type="button" class="linkbtn" data-archive>Remove this listing from BookHomes AI</button></p>';
  $("#body").innerHTML = h;
  var c = $("#chat"); if (c) c.scrollTop = c.scrollHeight;
}
function contentText(o){
  var c = o.content || {};
  switch (o.type){
    case "copy": return "Title: " + c.title + "\n\n" + c.description + "\n\nHouse rules:\n" + (c.house_rules || "") + "\n\nAmenities:\n" + (c.amenities_wording || []).map(function(x){ return "- " + x; }).join("\n") + ((c.tips || []).length ? "\n\nTips:\n" + c.tips.map(function(x){ return "- " + x; }).join("\n") : "");
    case "qa_pack": return (c.items || []).map(function(x, i){ return (i + 1) + ". " + x.q + "\n" + x.a; }).join("\n\n");
    case "guide": return c.title + "\n\n" + (c.intro || "") + "\n\n" + (c.items || []).map(function(x){ return x.q + "\n" + x.a; }).join("\n\n");
    case "social": return "Instagram:\n" + (c.instagram || {}).caption + "\n" + ((c.instagram || {}).hashtags || []).map(function(t){ return "#" + t; }).join(" ") + "\n\nTikTok:\n" + (c.tiktok || {}).hook + "\n" + (c.tiktok || {}).caption + "\n\nFacebook:\n" + (c.facebook || {}).post + "\n\nImage prompt:\n" + (c.image_prompt || "");
    case "meta_ads": return (c.variants || []).map(function(v, i){ return "Variant " + (i + 1) + (v.angle ? " (" + v.angle + ")" : "") + "\nPrimary text: " + v.primary_text + "\nHeadline: " + v.headline + "\nDescription: " + (v.description || "") + "\nButton: " + v.cta; }).join("\n\n") + (c.audience_notes ? "\n\nAudience: " + c.audience_notes : "");
    case "gbp_post": return c.text + "\n\nButton: " + (c.cta || "Book");
    case "report": return c.title + "\n\nScore: " + c.score + "/100\n" + c.summary + "\n\n" + (c.note || "");
  }
  return JSON.stringify(c, null, 2);
}
var EDITABLE = ["copy", "social", "meta_ads", "gbp_post"]; // qa_pack and guide feed the public profile, so they are approve-only
function textOf(o){ return o.final_text || contentText(o); }
function draftHtml(o){
  var canEdit = ME.data && o.status !== "approved" && EDITABLE.indexOf(o.type) >= 0;
  return '<div class="draft" data-o="' + o.id + '"><div class="h"><span>' + esc(TYPE[o.type] || o.type) + ' <small class="muted">' + d(o.created_at) + (o.source === "autopilot" ? " · Autopilot" : "") + '</small></span><span class="st ' + o.status + '">' + (o.status === "approved" ? (o.edited ? "Approved (your edit)" : "Approved") : "Draft") + "</span></div>" +
    "<pre>" + esc(textOf(o)) + '</pre><div class="acts">' + (o.status !== "approved" ? '<button type="button" class="btn xs" data-appr="' + o.id + '">Approve</button>' : "") + (canEdit ? '<button type="button" class="btn ghost xs" data-edito="' + o.id + '">Edit</button>' : "") +
    '<button type="button" class="btn ghost xs" data-copyo="' + o.id + '">Copy</button><button type="button" class="btn ghost xs" data-arch="' + o.id + '">Delete</button></div></div>';
}
function copy(t){ (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function(){ toast("Copied"); }, function(){ var x = document.createElement("textarea"); x.value = t; document.body.appendChild(x); x.select(); try { document.execCommand("copy"); toast("Copied"); } catch (e) {} x.remove(); }); }

document.addEventListener("click", function(e){
  var t = e.target.closest("button,a"); if (!t || !$("#vDash").contains(t) && !$("#sheet").contains(t)) return;
  if (t.hasAttribute("data-locked")){ e.preventDefault(); return upsell("pro"); }
  if (t.hasAttribute("data-edit")){ sheet(addForm(true, DET.listing)); wireAdd(DET.listing); return; }
  if (t.hasAttribute("data-check")){
    if (BUSY.check) return; BUSY.check = 1; t.disabled = true; t.textContent = "Asking AI assistants... (up to a minute)";
    ai({action: "run_check", id: CUR}).then(function(j){ BUSY.check = 0; if (j.needs_setup) { toast(j.message); t.disabled = false; t.textContent = "Run AI check"; return; } toast("Check done"); loadListing(CUR); },
      function(err){ BUSY.check = 0; t.disabled = false; t.textContent = "Run AI check"; toast(niceErr(err)); });
    return;
  }
  var g = t.getAttribute("data-gen");
  if (g){
    var c = ME.config.costs[g];
    if (c.credits && ME.account.credits < c.credits) return upsell("credits");
    if (BUSY.gen) return; BUSY.gen = 1; var lbl = t.innerHTML; t.disabled = true; t.innerHTML = "Writing...<small>about 20 seconds</small>";
    ai({action: "generate", id: CUR, type: g}).then(function(j){
      BUSY.gen = 0; t.disabled = false; t.innerHTML = lbl;
      if (j.needs_setup) return toast(j.message);
      ME.account.credits = j.credits; $("#acct").innerHTML = acctBar(); toast("Draft ready below"); loadListing(CUR);
    }, function(err){ BUSY.gen = 0; t.disabled = false; t.innerHTML = lbl; if (err.code === "NEED_CREDITS") return upsell("credits"); if (err.code === "NEED_PRO") return upsell("pro"); toast(niceErr(err)); });
    return;
  }
  var ap = t.getAttribute("data-appr") || t.getAttribute("data-arch");
  if (ap){ ai({action: "approve", output_id: +ap, status: t.hasAttribute("data-appr") ? "approved" : "archived"}).then(function(){ toast(t.hasAttribute("data-appr") ? "Approved" : "Deleted"); loadListing(CUR); reMe(); }, function(err){ toast(niceErr(err)); }); return; }
  var co = t.getAttribute("data-copyo"); if (co){ var o = DET.outputs.filter(function(x){ return x.id === +co; })[0]; if (o) copy(textOf(o)); return; }
  var eo = t.getAttribute("data-edito"); if (eo){ var od = DET.outputs.filter(function(x){ return x.id === +eo; })[0], box = t.closest(".draft"); if (!od || !box) return;
    box.querySelector("pre").outerHTML = '<label class="f"><span class="sr">Edit this draft</span><textarea class="edt" maxlength="20000">' + esc(textOf(od)) + "</textarea></label>";
    box.querySelector(".acts").innerHTML = '<button type="button" class="btn xs" data-saveo="' + od.id + '">Save and approve</button><button type="button" class="btn ghost xs" data-l="' + CUR + '">Cancel</button>'; box.querySelector("textarea").focus(); return; }
  var so = t.getAttribute("data-saveo"); if (so){ var tx = t.closest(".draft").querySelector("textarea").value; t.disabled = true;
    ai({action: "approve", output_id: +so, status: "approved", edited_text: tx}).then(function(){ toast("Saved and approved"); loadListing(CUR); reMe(); }, function(err){ t.disabled = false; toast(niceErr(err)); }); return; }
  if (t.hasAttribute("data-noteok")){ $("#banner").innerHTML = ""; return; }
  if (t.hasAttribute("data-copy")){ copy(t.getAttribute("data-copy")); return; }
  if (t.hasAttribute("data-pub")){
    if (!$("#pfOk").checked) return toast("Please tick to confirm the details are accurate.");
    ai({action: "profile", id: CUR, confirm: true}).then(function(j){ toast("Your AI profile is live"); loadListing(CUR); reMe(); }, function(err){ toast(niceErr(err)); }); return;
  }
  if (t.hasAttribute("data-unpub")){ ai({action: "profile", id: CUR, publish: false}).then(function(){ toast("Unpublished"); loadListing(CUR); reMe(); }, function(err){ toast(niceErr(err)); }); return; }
  if (t.hasAttribute("data-archive")){ if (!confirm("Remove this listing from BookHomes AI? Its checks and drafts will be hidden.")) return; ai({action: "archive_listing", id: CUR}).then(function(){ CUR = null; toast("Removed"); reMe(); }, function(err){ toast(niceErr(err)); }); return; }
  var pk = t.getAttribute("data-buy"); if (pk){ t.disabled = true; bill(/^credits_/.test(pk) ? {pack: pk} : {plan: pk, quantity: +($("#qty") || {}).value || undefined}).then(function(j){ location.href = j.url; }, function(err){ t.disabled = false; toast(niceErr(err)); }); return; }
  if (t.hasAttribute("data-portal")){ t.disabled = true; bill({action: "portal"}).then(function(j){ location.href = j.url; }, function(err){ t.disabled = false; toast(niceErr(err)); }); return; }
  if (t.hasAttribute("data-setq")){ var q = +$("#qty2").value; if (!confirm("Change Pro to cover " + q + " listing" + (q === 1 ? "" : "s") + " (" + money(q * ME.config.plans.pro.price_pence) + " a month)? Stripe adjusts your next bill.")) return;
    bill({action: "set_quantity", quantity: q}).then(function(){ toast("Plan updated"); reMe(); }, function(err){ toast(niceErr(err)); }); return; }
  if (t.hasAttribute("data-bh")){ addSave({bh_listing_id: +t.getAttribute("data-bh")}); return; }
});
document.addEventListener("change", function(e){
  if (e.target.id !== "useData") return;
  var on = e.target.checked, t = e.target;
  if (!on && !confirm("Stop using your data to improve BookHomes AI? We'll stop collecting it and remove what we hold from our training set. Your listings, drafts and checks are not affected.")){ t.checked = true; return; }
  t.disabled = true;
  ai({action: "data_set", use_data: on}).then(function(j){ ME.data.use_data = j.use_data; ME.data.opt_out_at = j.opt_out_at; drawSettings(); toast(on ? "Thanks: your data helps improve BookHomes AI" : "Done: we no longer use your data" + (j.withdrawn ? " and removed " + j.withdrawn + " item" + (j.withdrawn === 1 ? "" : "s") : "")); },
    function(err){ t.disabled = false; t.checked = !on; toast(niceErr(err)); });
});
document.addEventListener("submit", function(e){
  if (e.target.id !== "chatF") return;
  e.preventDefault();
  var i = $("#chatIn"), m = i.value.trim(); if (!m || BUSY.chat) return;
  var c = $("#chat"); c.insertAdjacentHTML("beforeend", '<div class="bub user">' + esc(m) + '</div><div class="bub assistant" id="typing">...</div>'); c.scrollTop = c.scrollHeight; i.value = ""; BUSY.chat = 1;
  ai({action: "chat", id: CUR, message: m}).then(function(j){ BUSY.chat = 0; $("#typing").outerHTML = '<div class="bub assistant">' + esc(j.reply) + "</div>"; c.scrollTop = c.scrollHeight; },
    function(err){ BUSY.chat = 0; $("#typing").outerHTML = '<div class="bub assistant">' + esc(niceErr(err)) + "</div>"; });
});
function reMe(){ return ai({action: "me"}).then(function(j){ ME = fixIds(j); draw(); }); }

/* ---------------- add / edit listing ---------------- */
var TYPES = ["house", "flat", "apartment", "cottage", "bungalow", "cabin", "lodge", "studio", "room", "villa", "other"];
function addForm(inSheet, l){
  l = l || {details: {}}; var dd = l.details || {}, lk = dd.links || {}, edit = !!l.id;
  var bh = !edit && (ME.bookhomes_listings || []).length ? '<h3>Your Book Homes listings</h3><div class="quick">' + ME.bookhomes_listings.map(function(x){ return '<button type="button" data-bh="' + x.id + '"><span>' + esc(x.title) + ' <small class="muted">' + esc(x.area || "") + "</small></span><b>Add</b></button>"; }).join("") + '</div><div class="or">or add another listing</div>' : "";
  var near = (dd.nearby || []).concat([{}, {}, {}]).slice(0, Math.max(3, (dd.nearby || []).length));
  var aud = ME.config.audiences;
  var h = (inSheet ? "" : '<section class="ai-card">') + '<h2 id="shH">' + (edit ? "Edit details" : "Add your listing") + '</h2><p class="muted" style="font-size:14px;margin-bottom:12px">' + (edit ? "Real facts only: AI tools and guests rely on them." : "Any short-let listing: Airbnb, Booking.com, Vrbo or your own website. Paste the link, then check the details.") + "</p>" + bh +
    '<div id="adMsg"></div><form id="adForm" novalidate>' +
    '<div class="import"><label class="f">Listing link<input type="url" name="url" inputmode="url" placeholder="https://www.airbnb.co.uk/rooms/..." value="' + esc(l.url || "") + '"></label>' + (edit ? "" : '<button type="button" class="btn ghost sm" id="adRead">Read link</button>') + "</div>" +
    '<label class="f">Name of your home<input name="name" required maxlength="120" value="' + esc(l.name || "") + '" placeholder="e.g. Seaview Cottage"></label>' +
    '<div class="grid2"><label class="f">Town or area<input name="area" maxlength="120" value="' + esc(l.area || "") + '" placeholder="e.g. Whitby"></label><label class="f">Type<select name="type"><option value="">Choose</option>' + TYPES.map(function(t){ return "<option" + (l.type === t ? " selected" : "") + ">" + t + "</option>"; }).join("") + "</select></label></div>" +
    '<div class="grid2"><label class="f">Bedrooms<input name="bedrooms" type="number" min="0" max="50" inputmode="numeric" value="' + esc(l.bedrooms == null ? "" : l.bedrooms) + '"></label><label class="f">Sleeps<input name="max_guests" type="number" min="1" max="60" inputmode="numeric" value="' + esc(dd.max_guests || "") + '"></label></div>' +
    '<label class="f">Description<textarea name="description" maxlength="5000" placeholder="Rooms, beds, the best bits, what is nearby">' + esc(dd.description || "") + "</textarea></label>" +
    '<label class="f">Amenities<input name="amenities" maxlength="1500" value="' + esc((dd.amenities || []).join(", ")) + '" placeholder="wifi, parking, washing machine, garden"><small>Separate with commas.</small></label>' +
    '<label class="f">House rules<textarea name="house_rules" maxlength="2000" style="min-height:70px">' + esc(dd.house_rules || "") + "</textarea></label>" +
    '<div class="grid2"><label class="f">Check-in from<input name="check_in" maxlength="40" value="' + esc(dd.check_in || "") + '" placeholder="15:00"></label><label class="f">Check-out by<input name="check_out" maxlength="40" value="' + esc(dd.check_out || "") + '" placeholder="10:00"></label></div>' +
    '<p style="font-weight:600;font-size:14px">Who is it good for?</p><div class="who-chips">' + Object.keys(aud).map(function(k){ return '<label><input type="checkbox" name="best_for" value="' + k + '"' + ((dd.best_for || []).indexOf(k) >= 0 ? " checked" : "") + "> " + esc(aud[k].replace(/^./, function(c){ return c.toUpperCase(); })) + "</label>"; }).join("") + "</div>" +
    '<p style="font-weight:600;font-size:14px;margin-bottom:6px">Nearby places you know <small class="muted" style="font-weight:400">(name, and how to get there)</small></p>' + near.map(function(n){ return '<div class="near"><input name="nb_name" maxlength="100" placeholder="e.g. Whitby Abbey" value="' + esc(n.name || "") + '" aria-label="Nearby place"><input name="nb_how" maxlength="200" placeholder="e.g. 10 minute walk" value="' + esc(n.how || "") + '" aria-label="How to get there"></div>'; }).join("") +
    '<label class="f">What makes it special? <small>Optional</small><textarea name="special" maxlength="1200" style="min-height:70px">' + esc(dd.special || "") + "</textarea></label>" +
    '<p style="font-weight:600;font-size:14px;margin-bottom:6px">Where else is it listed?</p>' +
    '<label class="f">Airbnb<input name="lk_airbnb" type="url" inputmode="url" value="' + esc(lk.airbnb || "") + '"></label><label class="f">Booking.com<input name="lk_booking" type="url" inputmode="url" value="' + esc(lk.booking || "") + '"></label>' +
    '<label class="f">Vrbo<input name="lk_vrbo" type="url" inputmode="url" value="' + esc(lk.vrbo || "") + '"></label><label class="f">Your own website<input name="lk_own_site" type="url" inputmode="url" value="' + esc(lk.own_site || "") + '"></label>' +
    '<button class="btn block" type="submit" id="adBtn">' + (edit ? "Save and rescore" : "Get my free score") + "</button></form>" + (inSheet ? "" : "</section>");
  return h;
}
function formData(f){
  var v = function(n){ var x = f.elements[n]; return x ? x.value.trim() : ""; };
  var nb = $$('[name="nb_name"]', f).map(function(x, i){ return {name: x.value.trim(), how: ($$('[name="nb_how"]', f)[i] || {}).value || ""}; }).filter(function(x){ return x.name; });
  return {url: v("url"), name: v("name"), area: v("area"), type: v("type"), bedrooms: v("bedrooms"),
    details: {max_guests: v("max_guests"), description: v("description"), amenities: v("amenities"), house_rules: v("house_rules"), check_in: v("check_in"), check_out: v("check_out"),
      best_for: $$('[name="best_for"]:checked', f).map(function(x){ return x.value; }), nearby: nb, special: v("special"),
      links: {airbnb: v("lk_airbnb"), booking: v("lk_booking"), vrbo: v("lk_vrbo"), own_site: v("lk_own_site")}}};
}
function wireAdd(l){
  var f = $("#adForm"); if (!f) return;
  var rd = $("#adRead");
  if (rd) rd.addEventListener("click", function(){
    var u = f.elements.url.value.trim(); if (!u) return msg("#adMsg", "Paste your listing link first.");
    rd.disabled = true; rd.textContent = "Reading...";
    ai({action: "import_link", url: u}).then(function(j){
      rd.disabled = false; rd.textContent = "Read link";
      if (!j.ok) return msg("#adMsg", j.error, "info");
      var x = j.listing, set = function(n, val){ if (f.elements[n] && val != null && val !== "" && !f.elements[n].value) f.elements[n].value = val; };
      set("name", x.name); set("area", x.area); set("bedrooms", x.bedrooms); set("max_guests", x.details.max_guests); set("description", x.details.description);
      set("amenities", (x.details.amenities || []).join(", ")); set("house_rules", x.details.house_rules); set("check_in", x.details.check_in); set("check_out", x.details.check_out); set("lk_airbnb", x.url);
      if (x.type && TYPES.indexOf(x.type) >= 0 && !f.elements.type.value) f.elements.type.value = x.type;
      msg("#adMsg", "We filled in what we could read. Please check it and add anything missing.", "ok");
    }, function(e){ rd.disabled = false; rd.textContent = "Read link"; msg("#adMsg", niceErr(e)); });
  });
  f.addEventListener("submit", function(e){ e.preventDefault(); var data = formData(f); if (data.name.length < 2) return msg("#adMsg", "Give your home a name."); addSave(data, l); });
}
function addSave(data, l){
  var b = $("#adBtn"); if (b) b.disabled = true;
  var p = l && l.id ? ai({action: "update_listing", id: l.id, listing: data}) : ai(Object.assign({action: "add_listing"}, data));
  p.then(function(j){ closeSheet(); toast(l && l.id ? "Saved. New score: " + j.score.score : "Your AI Visibility Score is " + j.score.score + "/100"); CUR = +j.listing.id; history.replaceState(null, "", "#l=" + CUR); reMe(); },
    function(err){ if (b) b.disabled = false; if (err.code === "NEED_PRO" || err.code === "NEED_SEAT"){ closeSheet(); return upsell(err.code === "NEED_SEAT" ? "seat" : "pro"); } if ($("#adMsg")) msg("#adMsg", niceErr(err)); else toast(niceErr(err)); });
}

/* ---------------- billing ---------------- */
function plansHtml(){
  var a = ME.account, P = ME.config.plans, n = Math.max(1, (ME.listings || []).length);
  var pro = a.plan === "pro";
  return '<div class="plans"><div class="plan"><b>Pro</b><div class="pr">' + money(P.pro.price_pence) + " <small>a month per listing</small></div><ul><li>Weekly AI visibility check</li><li>Optimised listing copy and AI answer pack (30 Q&As)</li><li>Public AI profile page</li><li>" + P.pro.monthly_credits + " credits a month per listing</li><li>Chat assistant</li></ul>" +
    (pro ? '<p class="msg ok" style="margin:0">You have Pro for ' + a.pro_quantity + " listing" + (a.pro_quantity === 1 ? "" : "s") + '.</p><div class="acts"><label class="f" style="margin:0;flex:1">Listings covered<input id="qty2" type="number" min="1" max="50" value="' + a.pro_quantity + '"></label><button type="button" class="btn ghost sm" data-setq style="align-self:flex-end">Change</button></div>'
      : '<label class="f" style="margin:0">Listings<input id="qty" type="number" min="1" max="50" value="' + n + '"></label><button type="button" class="btn" data-buy="pro">Start Pro</button>') +
    '</div><div class="plan"><b>Agent Autopilot</b><div class="pr">' + money(P.autopilot.price_pence) + ' <small>a month add-on</small></div><ul><li>Every week drafts posts, a guide, an ad set and a visibility report</li><li>Everything waits for your approval</li><li>Nothing is posted for you</li></ul>' +
    (a.autopilot ? '<p class="msg ok" style="margin:0">Autopilot is on.</p>' : '<button type="button" class="btn' + (pro ? "" : " ghost") + '" data-buy="autopilot"' + (pro ? "" : " disabled title=\"Start Pro first\"") + ">" + (pro ? "Add Autopilot" : "Needs Pro") + "</button>") + "</div></div>";
}
function drawBilling(){
  var a = ME.account, packs = ME.config.packs;
  var h = '<h2 id="billH">Billing</h2><p style="font-size:14.5px">Plan: <b>' + (a.plan === "pro" ? "Pro" : "Free") + "</b> · Credits: <b>" + a.credits + "</b></p>" + plansHtml() +
    '<h3>Credit packs</h3><p class="muted" style="font-size:13.5px;margin-bottom:8px">Social post 1 credit, Google Business post 1, Meta ad set 3, guide page 5. Credits never expire.</p><div class="packs">' +
    Object.keys(packs).map(function(k){ return '<button type="button" class="btn ghost sm" data-buy="' + k + '">' + esc(packs[k].label) + " · " + money(packs[k].price_pence) + "</button>"; }).join("") + "</div>" +
    (a.has_customer ? '<div class="acts" style="margin-top:12px"><button type="button" class="btn ghost sm" data-portal>Manage subscription and invoices</button></div>' : "") +
    ((ME.ledger || []).length ? '<h3>Credit history</h3><ul class="ledger">' + ME.ledger.map(function(x){ return "<li><span>" + d(x.created_at) + " · " + esc(x.reason.replace(/^spend:/, "Used: ").replace(/^refund:/, "Refund: ").replace("pro_monthly", "Pro monthly credits").replace(/^pack$/, "Credit pack")) + "</span><b>" + (x.delta > 0 ? "+" : "") + x.delta + "</b></li>"; }).join("") + "</ul>" : "") +
    '<p class="fine">Prices include any VAT due. Cancel any time from "Manage subscription". BookHomes AI helps your listing get found; search engines and AI assistants decide what they show, so we never guarantee rankings. Questions: <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a></p>';
  $("#billing").innerHTML = h;
}
function upsell(kind){
  var t = kind === "credits" ? "You need more credits" : kind === "seat" ? "Add another listing to Pro" : "This is part of Pro";
  var p = kind === "credits" ? "Buy a credit pack to keep creating." : kind === "seat" ? "Pro is " + money(ME.config.plans.pro.price_pence) + " a month per listing. Change how many listings it covers below." : "Weekly AI checks, listing copy, a 30 Q&A answer pack, your AI profile page and " + ME.config.plans.pro.monthly_credits + " credits a month.";
  sheet('<h2 id="shH">' + t + '</h2><p class="muted" style="margin-bottom:6px">' + p + "</p>" + (kind === "credits" ? '<div class="packs">' + Object.keys(ME.config.packs).map(function(k){ var x = ME.config.packs[k]; return '<button type="button" class="btn ghost sm" data-buy="' + k + '">' + esc(x.label) + " · " + money(x.price_pence) + "</button>"; }).join("") + "</div>" : plansHtml()));
}
function sheet(html){ $("#shBody").innerHTML = html; show("#sheet", true); document.documentElement.classList.add("locked"); }
function closeSheet(){ show("#sheet", false); document.documentElement.classList.remove("locked"); $("#shBody").innerHTML = ""; }
$("#shX").addEventListener("click", closeSheet);
$("#sheet").addEventListener("click", function(e){ if (e.target.id === "sheet") closeSheet(); });
document.addEventListener("keydown", function(e){ if (e.key === "Escape" && !$("#sheet").classList.contains("hidden")) closeSheet(); });
})();
