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
var CODE = "";
var MORE = false, JUST_PAID = false;  // "More options" open in the Tool tab; just back from checkout  // promo code typed in "Have a code?" (e.g. FREEAI), applied at checkout

var EXAMPLES = [
  "Focus on families visiting for a long weekend, and mention parking and what is close by.",
  "Write for contractors and work crews: weekly stays, parking, washing machine and fast wifi.",
  "Aim at groups coming for concerts and matches, and how to get to the venues.",
  "Help families visiting relatives in hospital nearby: quiet, self check-in and space to cook."
];

var EXI = '<svg class="ip" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><svg class="ik" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function exSync(){ var ta = $("#bbPrompt"); if (!ta) return; Array.prototype.forEach.call(document.querySelectorAll("[data-ex]"), function(b){ b.setAttribute("aria-pressed", String(ta.value.indexOf(EXAMPLES[+b.getAttribute("data-ex")]) >= 0)); }); }

var CSS = "#boostToday{margin:0 0 18px}" +
  ".bb-td{display:flex;gap:16px;align-items:center;border:1px solid var(--line-2,#ebebeb);border-radius:18px;padding:18px 20px;background:linear-gradient(180deg,#fff,#fafcfb)}" +
  ".bb-tdi{flex:0 0 48px;width:48px;height:48px;border-radius:14px;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);display:grid;place-items:center;align-self:flex-start}.bb-tdi .ic{width:24px;height:24px}" +
  ".bb-tdt{flex:1 1 auto;min-width:0}.bb-tdk{display:block;font-size:12.5px;font-weight:700;letter-spacing:.02em;color:var(--brand,#1f4d3a);margin-bottom:2px}" +
  ".bb-tdt>b{display:block;font-size:17px;line-height:1.3}.bb-tdt p{margin:4px 0 0;color:var(--muted,#6a6a6a);font-size:14.5px;line-height:1.45;max-width:560px}" +
  ".bb-tdp{display:flex;align-items:center;gap:12px;margin-top:10px;font-size:14px;color:var(--muted,#6a6a6a)}.bb-tdp b{color:var(--ink,#222)}" +
  ".bb-tdb,.bb-lcb{flex:1 1 auto;max-width:260px;height:8px;border-radius:99px;background:#e7ece9;overflow:hidden;display:block}.bb-tdb i,.bb-lcb i{display:block;height:100%;border-radius:99px;background:var(--brand,#1f4d3a)}" +
  ".bb-tdpr{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.bb-tdpr span{font-size:13px;border:1px solid var(--line-2,#e3e3e3);border-radius:999px;padding:4px 10px;background:#fff;color:var(--muted,#6a6a6a)}.bb-tdpr span b{color:var(--ink,#222)}" +
  ".bb-tdpr span:last-child{border:0;background:none;padding-left:2px}" +
  ".bb-td>.btn{flex:0 0 auto;min-height:44px}.bb-td.quiet{background:#fff}" +
  ".bb-td.hold{background:#fbf3e4;border-color:#f0dfbf}.bb-td.hold .bb-tdi{background:#f5e3c2;color:#7a4e0e}.bb-td.hold .bb-tdk{color:#7a4e0e}.bb-td.hold .bb-tdb i,.bb-lc.hold .bb-lcb i{background:#b7791f}" +
  ".bb-run.v2{display:flex;align-items:center;gap:12px;padding:12px 8px 12px 16px;margin:0 0 18px;border-radius:14px;background:var(--brand-tint,#e9f1ec);color:#2b3b33}.bb-run.v2::before{display:none}" +
  ".bb-run.v2 .bb-rt{flex:1 1 auto;min-width:0}.bb-run.v2 .bb-rt>b{display:block;font-size:15px;color:var(--brand,#1f4d3a)}.bb-run.v2 .bb-rt>span{display:block;font-size:13.5px;color:#4d5c54;line-height:1.4}" +
  ".bb-run.v2 .bb-rb{display:flex;align-items:center;gap:10px;margin-top:8px}.bb-rbar{flex:1 1 auto;max-width:240px;height:6px;border-radius:99px;background:rgba(31,77,58,.14);overflow:hidden}.bb-rbar i{display:block;height:100%;border-radius:99px;background:var(--brand,#1f4d3a)}" +
  ".bb-run.v2 .bb-rb small{font-size:12.5px;font-weight:700;color:var(--brand,#1f4d3a);white-space:nowrap}" +
  ".bb-rl{flex:0 0 auto;display:inline-flex;align-items:center;gap:2px;min-height:44px;padding:0 10px 0 14px;border:0;border-radius:999px;background:#fff;color:var(--brand,#1f4d3a);font:inherit;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.06)}" +
  ".bb-rl:hover{background:#f4f8f6}.bb-rl:focus-visible{outline:2px solid var(--brand,#1f4d3a);outline-offset:2px}" +
  ".bb-run.v2.hold{background:#fbf3e4;color:#5c3d0c}.bb-run.v2.hold .bb-rt>b,.bb-run.v2.hold .bb-rb small,.bb-run.v2.hold .bb-rl{color:#7a4e0e}.bb-run.v2.hold .bb-rt>span{color:#7a5a2a}.bb-run.v2.hold .bb-rbar{background:rgba(122,78,14,.15)}.bb-run.v2.hold .bb-rbar i{background:#b7791f}" +
  /* design pass (AGENT 3, 1 Jan 2027): on phones a paused or on-hold strip gives its sentence the full width (was squeezed to four lines beside See results); the bar runs full width and See results sits under it */
  "@media (max-width:520px){.bb-run.v2.hold{flex-wrap:wrap;gap:10px;padding:14px 14px 10px}.bb-run.v2.hold .bb-rt{flex:1 1 100%}.bb-run.v2.hold .bb-rbar{max-width:none}.bb-run.v2.hold .bb-rl{margin-left:-14px}}" +
  ".bb-tl.v2{margin:4px 0 0;padding:18px 18px 4px;background:#fff}.bb-tl.v2 li{padding:0 0 16px 34px}.bb-tl.v2 li::before{display:none}" +
  ".bb-tl.v2 .d{position:absolute;left:0;top:1px;width:20px;height:20px;border-radius:50%;border:2px solid #c9d8cf;background:#fff;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#fff;font-style:normal}" +
  ".bb-tl.v2 li.dn .d{background:var(--brand,#1f4d3a);border-color:var(--brand,#1f4d3a)}.bb-tl.v2 li.on .d{border:6px solid var(--brand,#1f4d3a);box-shadow:0 0 0 5px var(--brand-tint,#e9f1ec)}" +
  ".bb-tl.v2 li:not(:last-child)::after{left:9px;top:24px;bottom:0}.bb-tl.v2 li.dn:not(:last-child)::after{background:var(--brand,#1f4d3a)}" +
  ".bb-tl.v2 li:not(.on):not(.dn) b{color:#555}.bb-tl.v2 li:not(.on):not(.dn) span{color:#6b6b6b}" +
  ".bb-tl.v2 .bb-now,.bb-now{display:inline-block;line-height:1.5;margin-top:0;vertical-align:1px;margin-left:6px;padding:1px 8px;border-radius:999px;background:var(--brand,#1f4d3a);color:#fff;font-size:11.5px;font-weight:700;letter-spacing:.02em}" +
  ".bb-way{max-width:480px}.bb-way>p{margin-bottom:18px}.bb-way+.bb-pause{max-width:480px;margin:16px auto 0}" +
  "@media (max-width:640px){.bb-td{flex-wrap:wrap;padding:16px;position:relative}.bb-tdi{position:absolute;right:14px;top:14px;width:38px;height:38px;border-radius:11px}.bb-tdi .ic{width:20px;height:20px}" +
  ".bb-tdt{flex:1 1 100%}.bb-tdk,.bb-tdt>b{padding-right:46px}.bb-td>.btn{width:100%}.bb-tdb{max-width:none}" +
  ".lcard>.bb-lc{grid-column:1/-1;margin-top:0}}" +
  ".bb-lc{display:flex;align-items:center;gap:10px;width:100%;margin-top:12px;min-height:52px;padding:8px 10px 8px 8px;border:1px solid var(--line-2,#e3e3e3);border-radius:14px;background:#fff;font:inherit;color:inherit;text-align:left;cursor:pointer}" +
  ".bb-lc:hover{border-color:var(--brand,#1f4d3a);background:#fafcfb}.bb-lc:focus-visible{outline:2px solid var(--brand,#1f4d3a);outline-offset:2px}" +
  ".bb-lci{flex:0 0 34px;width:34px;height:34px;border-radius:10px;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);display:grid;place-items:center}.bb-lci .ic{width:18px;height:18px}" +
  ".bb-lct{flex:1 1 auto;min-width:0}.bb-lct b{display:block;font-size:14.5px}.bb-lct small{display:block;font-size:12.5px;color:var(--muted,#6a6a6a);line-height:1.35}.bb-lc .bb-lcb{max-width:none;height:5px;margin-top:5px}" +
  ".bb-lc>.ic{flex:0 0 18px;width:18px;height:18px;color:#8a8a8a}.bb-lc.hold{background:#fbf3e4;border-color:#f0dfbf}.bb-lc.hold .bb-lci{background:#f5e3c2;color:#7a4e0e}" +
  "" +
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
  ".bb-pkn{display:inline-block;margin-left:6px;padding:0 8px;border-radius:999px;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);font-size:12px;font-weight:700;line-height:20px;vertical-align:1px}.bb-pkn:empty{display:none}" +
  ".bb-ta{width:100%;min-height:130px;border:1px solid #cfcfcf;border-radius:12px;padding:12px;font:inherit;font-size:15.5px;line-height:1.5}" +
  ".bb-ex{display:flex;flex-direction:column;gap:6px;margin:8px 0}.bb-ex button{text-align:left;border:1px dashed #cfcfcf;background:#fafafa;border-radius:10px;padding:9px 12px;font:inherit;font-size:14px;cursor:pointer}" +
  ".bb-st{font-size:13px;color:var(--muted,#6a6a6a);min-height:18px}.bb-st.ok{color:var(--brand,#1f4d3a)}" +
  ".bb-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.bb-tile{border:1px solid var(--line-2,#ebebeb);border-radius:12px;padding:10px}.bb-tile b{display:block;font-size:22px}.bb-tile span{font-size:12.5px;color:var(--muted,#6a6a6a)}" +
  ".bb-chart{display:flex;align-items:flex-end;gap:2px;height:90px;border-bottom:1px solid #e5e5e5;margin:14px 0 4px}.bb-chart i{flex:1;background:var(--brand,#1f4d3a);border-radius:2px 2px 0 0;min-height:1px;opacity:.85}" +
  ".bb-posts{width:100%;border-collapse:collapse;font-size:14px;margin-top:10px}.bb-posts th,.bb-posts td{text-align:left;padding:8px 6px;border-top:1px solid #f1f1f1;vertical-align:top}.bb-posts th{font-size:12.5px;color:var(--muted,#6a6a6a);font-weight:600}" +
  ".bb-posts td.n,.bb-posts th.n{text-align:right;width:48px}.bb-posts a{color:inherit}" +
  ".bb-run{border:1px solid var(--line-2,#ebebeb);background:var(--soft,#f7f7f7);border-radius:12px;padding:10px 12px;font-size:14.5px;margin:0 0 12px}" +
  ".bb-msg .msg{margin:8px 0}" +
  /* design pass (AGENT 3, 29 Nov 2026): Results, package cards, keyword list, empty states */
  ".bb-p{padding:14px 14px 12px}.bb-p .bb-save{position:absolute;top:-11px;right:12px;margin:0;box-shadow:0 0 0 3px #fff}.bb-p .pr{font-size:26px;letter-spacing:-.01em}" +
  ".bb-p .pp{display:block;font-size:13px;font-weight:600;color:var(--brand,#1f4d3a);margin:0 0 4px}.bb-p.on::after{content:'';position:absolute;right:12px;bottom:12px;width:20px;height:20px;border-radius:50%;background:var(--brand,#1f4d3a) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Cpath d='M5 10.5l3 3 7-7' fill='none' stroke='white' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") center/14px no-repeat}" +
  ".bb-p:focus-within{outline:2px solid var(--brand,#1f4d3a);outline-offset:2px}" +
  ".bb-kw .tg{font-size:11.5px;font-weight:700;color:var(--brand,#1f4d3a);background:var(--brand-tint,#e9f1ec);border-radius:999px;padding:2px 8px;flex:0 0 auto}.bb-kw label{min-height:44px}" +
  ".bb-chip button{width:28px;height:28px;flex-basis:28px}.bb-ft .bb-code{margin:8px 0 0}.bb-ft .bb-code .bb-add{margin-top:6px}" +
  ".bb-empty{text-align:center;padding:28px 12px 8px;max-width:440px;margin:0 auto}.bb-empty .ic{width:56px;height:56px;border-radius:50%;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);display:flex;align-items:center;justify-content:center;margin:0 auto 14px}" +
  ".bb-empty h3{font-size:19px;margin:0 0 6px}.bb-empty p{color:var(--muted,#6a6a6a);font-size:15px;line-height:1.5;margin:0 0 10px}" +
  ".bb-steps{list-style:none;padding:0;margin:16px 0 0;text-align:left;display:grid;gap:10px}.bb-steps li{display:flex;gap:10px;align-items:flex-start;font-size:14.5px;line-height:1.45}.bb-steps li span{flex:0 0 24px;height:24px;border-radius:50%;background:var(--brand,#1f4d3a);color:#fff;font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:center}" +
  ".bb-prog{border:1px solid var(--line-2,#ebebeb);border-radius:14px;padding:12px 14px;margin:0 0 12px}.bb-prog .bb-ph{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:2px 10px;font-size:13.5px;color:var(--muted,#6a6a6a);margin-bottom:8px}.bb-prog .bb-ph b{font-size:15.5px;color:var(--ink,#222)}#bbBd:has(.bb-prog) .bb-run{display:none}" +
  ".bb-bar{height:8px;border-radius:99px;background:#eef1ef;overflow:hidden}.bb-bar i{display:block;height:100%;background:var(--brand,#1f4d3a);border-radius:99px}" +
  ".bb-tiles2{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.bb-tiles2 div{border:1px solid var(--line-2,#ebebeb);border-radius:14px;padding:12px}.bb-tiles2 span{display:block;font-size:12.5px;color:var(--muted,#6a6a6a);font-weight:600}.bb-tiles2 b{display:block;font-size:26px;letter-spacing:-.01em;line-height:1.2;margin-top:2px}.bb-tiles2 small{display:block;font-size:12px;color:var(--muted,#6a6a6a)}.bb-tiles2 small.bb-chg{margin-top:2px}.bb-src span small{display:block;font-size:11.5px;font-weight:400;color:var(--muted,#6a6a6a)}" +
  ".bb-cc{border:1px solid var(--line-2,#ebebeb);border-radius:14px;padding:14px;margin:12px 0}.bb-cc .t{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}.bb-cc .t b{font-size:15px}" +
  ".bb-key{display:flex;gap:12px;font-size:12.5px;color:var(--muted,#6a6a6a)}.bb-key i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}" +
  ".bb-ch{position:relative;display:flex;align-items:flex-end;gap:3px;height:120px;margin:14px 0 6px;border-bottom:1px solid #dcdcdc;padding-top:14px}.bb-ch .mx{position:absolute;left:0;right:0;top:14px;border-top:1px dashed #e2e2e2;font-size:11px;color:var(--muted,#6a6a6a)}.bb-ch .mx span{position:absolute;right:0;top:-15px}" +
  ".bb-ch i{flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%;min-width:0}.bb-ch i u{display:block;background:#b9d3c4;border-radius:3px 3px 0 0;text-decoration:none}.bb-ch i s{display:block;background:var(--brand,#1f4d3a)}" +
  ".bb-ax{display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted,#6a6a6a)}" +
  ".bb-pl{list-style:none;margin:8px 0 0;padding:0}.bb-pl li{padding:12px 0;border-top:1px solid #f0f0f0}.bb-pl .tt{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}.bb-pl a,.bb-pl .nm{font-weight:600;font-size:15px;color:var(--ink,#222);text-decoration:none;line-height:1.35}.bb-pl a:hover{text-decoration:underline}" +
  ".bb-pl .mt{font-size:13px;color:var(--muted,#6a6a6a);margin:4px 0 6px}.bb-pl .bb-bar{height:6px}.bb-pl .bb-bar i{background:#7fa894}" +
  ".bb-pill{display:inline-block;font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;background:#f2f2f2;color:#555;margin-left:6px;vertical-align:1px}.bb-pill.live{background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a)}" +
  ".bb-rm{border:0;background:none;color:var(--muted,#6a6a6a);font:inherit;font-size:13px;padding:0 4px;min-height:44px;min-width:44px;margin:-12px -4px -12px 0;cursor:pointer;flex:0 0 auto}.bb-rm:hover{color:#b42318;text-decoration:underline}" +
  ".bb-src{display:grid;gap:6px;margin:6px 0}.bb-src>div{display:grid;grid-template-columns:110px 1fr 36px;gap:8px;align-items:center;font-size:13.5px}.bb-src>div b{text-align:right;font-weight:600}" +
  ".bb-qs{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.bb-qs span{background:#f5f5f5;border-radius:999px;padding:5px 10px;font-size:13.5px}" +
  ".bb-h:focus-visible,.bb-linkbtn:focus-visible,.bb-rm:focus-visible,.bb-tabs button:focus-visible{outline:2px solid var(--brand,#1f4d3a);outline-offset:2px;border-radius:6px}" +
  /* design pass 2 (AGENT 3, 30 Nov 2026): suggested keywords as tap chips (no box that scrolls inside the sheet) */
  ".bb-sug{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 4px}.bb-sg{position:relative;display:inline-flex;align-items:center;gap:8px;min-height:44px;max-width:100%;border:1px solid #d6d6d6;border-radius:999px;padding:6px 14px 6px 10px;font-size:14.5px;line-height:1.3;cursor:pointer;background:#fff;transition:background .15s,border-color .15s}" +
  ".bb-sg input{position:absolute;opacity:0;pointer-events:none}.bb-sg .bx{flex:0 0 20px;width:20px;height:20px;border-radius:50%;border:1.5px solid #bdbdbd;display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:800;line-height:1}" +
  ".bb-sg .bx::before{content:'+';color:#8a8a8a;font-size:16px;font-weight:600}.bb-sg.on{border-color:var(--brand,#1f4d3a);background:var(--brand-tint,#e9f1ec)}.bb-sg.on .bx{background:var(--brand,#1f4d3a);border-color:var(--brand,#1f4d3a)}.bb-sg.on .bx::before{content:'\\2713';color:#fff;font-size:12px}" +
  ".bb-sg:hover{border-color:#9a9a9a}.bb-sg:focus-within{outline:2px solid var(--brand,#1f4d3a);outline-offset:2px}.bb-sg .tx{min-width:0;overflow-wrap:anywhere}.bb-sg em{font-style:normal;font-size:11px;font-weight:700;color:var(--brand,#1f4d3a);background:#fff;border:1px solid #cfe0d6;border-radius:999px;padding:1px 7px;flex:0 0 auto}" +
  ".bb-more{margin:2px 0 0}.bb-more summary{list-style:none;display:inline-flex;align-items:center;min-height:44px;font-weight:600;font-size:14.5px;color:var(--brand,#1f4d3a);cursor:pointer}.bb-more summary::-webkit-details-marker{display:none}.bb-more[open] summary{display:none}" +
  ".bb-code .bb-linkbtn,.bb-linkbtn[data-csv]{min-height:44px}" +
  /* design pass 3 (AGENT 3, 30 Nov 2026 evening): Prompt tab, compact pay bar, status strip, loading skeletons */
  ".bb-lead{color:var(--muted,#6a6a6a);font-size:14.5px;line-height:1.5;margin:-2px 0 10px}" +
  ".bb-tw{border:1px solid #cfcfcf;border-radius:14px;background:#fff;transition:border-color .15s,box-shadow .15s}.bb-tw:focus-within{border-color:var(--brand,#1f4d3a);box-shadow:0 0 0 3px var(--brand-tint,#e9f1ec)}" +
  ".bb-tw .bb-ta{border:0;border-radius:14px 14px 0 0;min-height:140px;resize:vertical;display:block;outline:none;background:transparent}" +
  ".bb-tw .ft{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 12px 8px;border-top:1px solid #f0f0f0;font-size:12.5px;color:var(--muted,#6a6a6a)}.bb-tw .ft .bb-st{min-height:0;font-size:12.5px;margin:0}" +
  ".bb-ideas{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:8px}.bb-ideas button{display:flex;gap:12px;align-items:center;width:100%;min-height:48px;text-align:left;border:1px solid var(--line-2,#e3e3e3);background:#fff;border-radius:12px;padding:10px 12px;font:inherit;font-size:14.5px;line-height:1.4;color:var(--ink,#222);cursor:pointer}" +
  ".bb-ideas button:hover{border-color:#9a9a9a}.bb-ideas button:focus-visible{outline:2px solid var(--brand,#1f4d3a);outline-offset:2px}.bb-ideas .pl{flex:0 0 26px;height:26px;border-radius:50%;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px}" +
  ".bb-guard{display:flex;gap:10px;align-items:flex-start;background:var(--soft,#f7f7f5);border-radius:12px;padding:12px 14px;margin:16px 0 0;font-size:13.5px;line-height:1.5;color:#444}.bb-guard svg{flex:0 0 18px;margin-top:1px;color:var(--brand,#1f4d3a)}" +
  ".bb-opt{border:1px solid var(--line-2,#ebebeb);border-radius:14px;margin:16px 0 0;padding:0 14px}.bb-opt summary{list-style:none;display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:52px;cursor:pointer;font-weight:600;font-size:15px}.bb-opt summary::-webkit-details-marker{display:none}" +
  ".bb-opt summary small{display:block;font-weight:400;color:var(--muted,#6a6a6a);font-size:13px}.bb-opt summary::after{content:'';flex:0 0 10px;width:10px;height:10px;border-right:2px solid #777;border-bottom:2px solid #777;transform:rotate(45deg);margin:-4px 4px 0 0;transition:transform .15s}.bb-opt[open] summary::after{transform:rotate(-135deg);margin-top:4px}.bb-opt[open]{padding-bottom:14px}" +
  ".bb-buy{display:flex;align-items:center;justify-content:space-between;gap:4px 12px;margin-top:6px}.bb-ft .bb-buy small{margin:0;text-align:left;flex:1 1 auto;line-height:1.4}.bb-ft .bb-buy .bb-linkbtn{flex:0 0 auto;min-height:44px;padding:0 2px;font-size:14px}" +
  ".bb-ft .bb-code{margin:0}.bb-ft .bb-code .bb-add{margin:4px 0 2px}" +
  ".bb-run{position:relative;border:0;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);border-radius:12px;padding:11px 14px 11px 34px;font-size:14px;line-height:1.45}.bb-run b{color:var(--brand,#1f4d3a)}" +
  ".bb-run::before{content:'';position:absolute;left:14px;top:18px;width:8px;height:8px;border-radius:50%;background:var(--brand,#1f4d3a);box-shadow:0 0 0 4px rgba(31,77,58,.15)}" +
  ".bb-sk{display:grid;gap:12px;padding:4px 0}.bb-sk i{display:block;height:14px;border-radius:8px;background:linear-gradient(90deg,#f0f0ee 25%,#f7f7f5 50%,#f0f0ee 75%);background-size:200% 100%;animation:bbsk 1.2s ease-in-out infinite}" +
  ".bb-sk .b{height:64px;border-radius:14px}.bb-sk .c{height:150px;border-radius:14px}.bb-sk .s{width:55%}.bb-sk .r{display:grid;grid-template-columns:1fr 1fr;gap:10px}" +
  "@keyframes bbsk{0%{background-position:100% 0}100%{background-position:-100% 0}}@media(prefers-reduced-motion:reduce){.bb-sk i{animation:none}}" +
  ".bb-x{width:44px;height:44px;right:10px;top:10px}.bb-opt [data-air]{min-height:44px}" +
  ".bb-vh{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
  /* design pass 4 (AGENT 3, 1 Dec 2026): Tool tab in 3 numbered steps + More options, Based on source chips, keyword loading, checkout return card */
  ".bb-sec{padding:0 0 18px;margin:0 0 18px;border-bottom:1px solid #f0f0f0}.bb-sec:last-of-type{border-bottom:0}" +
  ".bb-st2{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;font-size:17px;font-weight:700;margin:0 0 12px;line-height:1.3}.bb-st2 .no{flex:0 0 26px;height:26px;border-radius:50%;background:var(--brand,#1f4d3a);color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center}" +
  ".bb-st2 small{flex:1 0 100%;padding-left:36px;font-size:13.5px;font-weight:400;color:var(--muted,#6a6a6a);margin-top:-2px}" +
  ".bb-lbl{font-size:13px;font-weight:700;letter-spacing:.02em;color:#555;margin:0 0 6px}" +
  ".bb-adv{margin:0 0 8px}.bb-adv summary small{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bb-adv summary>span{min-width:0}" +
  ".bb-based{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:10px 0 0;font-size:12.5px;color:var(--muted,#6a6a6a)}.bb-based .bbl{font-weight:600;margin-right:2px}.bb-based ul{display:contents;list-style:none}" +
  ".bb-based li{background:#f4f5f4;border-radius:999px;padding:3px 9px;line-height:1.4}.bb-based .bb-linkbtn{font-size:13px;min-height:44px;padding:0 4px;margin-left:auto}" +
  ".bb-kwl{display:flex;align-items:center;gap:10px;font-size:14px;color:#444;margin:4px 0 10px}.bb-kwl .sp{flex:0 0 18px;height:18px;border-radius:50%;border:2.5px solid #dfe8e3;border-top-color:var(--brand,#1f4d3a);animation:bbspin .9s linear infinite}" +
  "@keyframes bbspin{to{transform:rotate(360deg)}}.bb-skp{display:flex!important;flex-wrap:wrap;gap:8px}.bb-skp i{height:44px;border-radius:999px;width:46%}.bb-skp i:nth-child(2n){width:38%}.bb-skp i:nth-child(3n){width:58%}" +
  "@media(prefers-reduced-motion:reduce){.bb-kwl .sp{animation:none}}" +
  ".bb-paid{text-align:center;max-width:460px;margin:4px auto 8px;padding:8px 4px}.bb-paid .ic{width:60px;height:60px;border-radius:50%;background:var(--brand,#1f4d3a);color:#fff;display:flex;align-items:center;justify-content:center;margin:0 auto 14px;box-shadow:0 0 0 8px var(--brand-tint,#e9f1ec)}" +
  ".bb-paid h3{font-size:22px;margin:0 0 6px;letter-spacing:-.01em}.bb-paid>p{color:var(--muted,#6a6a6a);font-size:15px;line-height:1.5;margin:0 0 18px}.bb-paid .bb-fine{margin-top:14px}.bb-paid .bb-linkbtn{padding:0;min-height:0}" +
  ".bb-tl{list-style:none;margin:0;padding:0;text-align:left;border:1px solid var(--line-2,#ebebeb);border-radius:16px;padding:16px 16px 4px}.bb-tl li{position:relative;padding:0 0 14px 28px}" +
  ".bb-tl li::before{content:'';position:absolute;left:0;top:3px;width:14px;height:14px;border-radius:50%;border:2px solid #c9d8cf;background:#fff;box-sizing:border-box}.bb-tl li.on::before{background:var(--brand,#1f4d3a);border-color:var(--brand,#1f4d3a);box-shadow:0 0 0 4px var(--brand-tint,#e9f1ec)}" +
  ".bb-tl li:not(:last-child)::after{content:'';position:absolute;left:6px;top:20px;bottom:2px;width:2px;background:#e3ebe6}.bb-tl b{display:block;font-size:14.5px}.bb-tl span{display:block;font-size:14px;color:#555;line-height:1.45;margin-top:1px}" +
  "#bbBd:has(.bb-paid) .bb-run{display:none}.bb-paid.sm{display:flex;gap:12px;align-items:flex-start;text-align:left;max-width:none;margin:0 0 12px;padding:12px 14px;border-radius:14px;background:var(--brand-tint,#e9f1ec);font-size:14px;line-height:1.45;color:#2b3b33}.bb-paid.sm .ic{width:28px;height:28px;margin:0;box-shadow:none;flex:0 0 28px}.bb-paid.sm .ic svg{width:16px;height:16px}" +
  /* host approval option + post preview (AGENT 2, 1 Dec 2026; AGENT 3: restyle freely) */
  /* AGENT 3, 1 Dec 21:50: review state as one calm card (counter, post cards, Read and edit), primary Send in the footer */
  "#bbBd:has(.bb-rv) .bb-run{display:none}.bb-rv{margin:0 0 20px}.bb-rv .rvh{display:flex;gap:12px;align-items:flex-start;background:var(--brand-tint,#e9f1ec);border-radius:16px;padding:16px}.bb-rv .ic{flex:0 0 40px;height:40px;border-radius:50%;background:var(--brand,#1f4d3a);color:#fff;display:flex;align-items:center;justify-content:center}" +
  ".bb-rv h3{font-size:18px;margin:0 0 4px;letter-spacing:-.01em}.bb-rv .rvh p{margin:0;font-size:14.5px;line-height:1.5;color:#33413a}" +
  ".bb-rv .cnt{display:flex;align-items:center;gap:12px;margin:16px 2px 4px;font-size:13.5px;font-weight:600;color:#3d4a43}.bb-rv .cnt span{flex:0 0 auto}.bb-rv .cnt .bb-bar{flex:1;margin:0}" +
  ".bb-rvl{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:10px}.bb-rvl>li{background:#fff;border:1px solid var(--line-2,#ebebeb);border-radius:14px;padding:12px 14px}" +
  ".bb-rvl .tt{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}.bb-rvl .nm{font-weight:600;font-size:15px;line-height:1.35}.bb-rvl .bb-pill{flex:0 0 auto;margin:1px 0 0}" +
  ".bb-rvl .ac{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}.bb-rvl .ac .bb-rm{margin:0}" +
  ".bb-ob{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 16px;border:1px solid #cfcfcf;border-radius:999px;background:#fff;font:inherit;font-size:14px;font-weight:600;color:var(--ink,#222);cursor:pointer}" +
  ".bb-ob:hover{border-color:var(--ink,#222)}.bb-ob[aria-expanded=true]{background:var(--soft,#f7f7f7)}.bb-ob:focus-visible{outline:2px solid var(--brand,#1f4d3a);outline-offset:2px}.bb-ob.sm{font-size:13.5px;padding:0 14px}" +
  ".bb-pv{margin:12px -4px 2px;padding:10px;background:var(--soft,#f7f7f7);border-radius:12px;font-size:14.5px;line-height:1.55}.bb-pv .in{color:#444;margin:2px 4px 10px}" +
  ".bb-pv .qa{background:#fff;border:1px solid var(--line-2,#ebebeb);border-radius:12px;padding:12px 14px;margin-top:8px}.bb-pv .qa.off{background:transparent;border-style:dashed}.bb-pv .qa.off .q,.bb-pv .qa.off .a{color:#8a8a8a}.bb-pv .qa.off .a{text-decoration:line-through}" +
  ".bb-pv .q{font-weight:700;margin:0 0 4px}.bb-pv .a{margin:0;white-space:pre-line;color:#333}.bb-pv .ac{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.bb-pv .tag{display:inline-block;font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);margin-left:6px;vertical-align:1px}" +
  ".bb-pv label.bb-lbl{display:block;margin:4px 0 6px}.bb-pv textarea,.bb-pv input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 12px;min-height:44px;border:1px solid #cfcfcf;border-radius:10px;margin:0 0 10px;background:#fff}.bb-pv textarea{min-height:150px;line-height:1.5}" +
  ".bb-pv textarea:focus,.bb-pv input:focus{outline:2px solid var(--brand,#1f4d3a);outline-offset:0;border-color:transparent}.bb-pv .btn{min-height:44px}.bb-pv .msg{margin:8px 0 0}.bb-pv .bb-fine{margin:10px 4px 2px}" +
  ".bb-chk{display:flex;gap:12px;align-items:flex-start;margin:18px 0 0;padding:14px;border:1px solid var(--line-2,#ebebeb);border-radius:14px;font-size:14.5px;font-weight:600;line-height:1.45;min-height:44px;cursor:pointer}.bb-chk:has(input:checked){border-color:var(--brand,#1f4d3a);background:var(--brand-tint,#e9f1ec)}" +
  ".bb-chk input{margin-top:2px;width:20px;height:20px;flex:0 0 20px;accent-color:var(--brand,#1f4d3a)}.bb-chk small{display:block;font-weight:400;color:#555;font-size:13.5px;margin-top:2px}" +
  /* AGENT 3, 2 Dec 2026: paused card (cost_hold), post list grouped into Live and Going live soon, Read post pill */
  ".bb-run.hold{background:#fbf3e4;color:#7a4e0e}.bb-run.hold b{color:#7a4e0e}.bb-run.hold::before{background:#c08a2e;box-shadow:0 0 0 4px rgba(192,138,46,.18)}#bbBd:has(.bb-hold) .bb-run{display:none}" +
  ".bb-hold{display:flex;gap:14px;align-items:flex-start;background:#fbf3e4;border:1px solid #f0dfbf;border-radius:16px;padding:18px;margin:0 0 14px;color:#4a3a1e}.bb-hold .ic{flex:0 0 44px;height:44px;border-radius:50%;background:#c08a2e;color:#fff;display:flex;align-items:center;justify-content:center}" +
  ".bb-hold h3{font-size:18px;margin:2px 0 4px;color:#3b2c12;letter-spacing:-.01em}.bb-hold p{margin:0;font-size:14.5px;line-height:1.5}.bb-hold .bb-fine{margin-top:8px;color:#6b5634}.bb-hold a{color:#6b4a12;font-weight:600}" +
  ".bb-hold.sm{padding:14px}.bb-hold.sm .ic{flex-basis:36px;height:36px}.bb-hold.sm .ic svg{width:18px;height:18px}.bb-hold.sm h3{font-size:16px}" +
  ".bb-h .bb-n{display:inline-block;min-width:22px;text-align:center;font-size:12px;font-weight:700;background:#f1f3f2;color:#4a5550;border-radius:999px;padding:1px 7px;margin-left:4px;vertical-align:2px}.bb-h small{display:block;font-size:13px;margin-top:2px}" +
  ".bb-pls li.soon{padding:12px 0 10px}.bb-pls .nm{color:#3a3a3a}.bb-pl .ac{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}.bb-pl .ac .bb-rm{margin:0}.bb-pl .ac .bb-ob{padding:0 14px}" +
  /* AGENT 3, 2 Dec 2026 (evening): Results summary line and key tile, live posts ranked (top 5, then Show all), 44px toggles and chip remove */
  ".bb-sum{font-size:15.5px;line-height:1.5;margin:0 0 12px;color:#333}.bb-sum b{color:var(--ink,#222)}" +
  ".bb-tiles2 .key{background:var(--brand-tint,#e9f1ec);border-color:#cfe0d6}.bb-tiles2 .key b{color:var(--brand,#1f4d3a)}" +
  ".bb-plv li.lv{display:flex;gap:12px;align-items:flex-start;padding:12px 0}.bb-plv .rk{flex:0 0 26px;height:26px;border-radius:50%;background:#f1f3f2;color:#4a5550;font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:center;margin-top:1px}" +
  ".bb-plv li.lv:nth-child(-n+3) .rk{background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a)}.bb-mlv .bb-plv li.lv .rk{background:#f1f3f2;color:#4a5550}.bb-plv .w{flex:1;min-width:0}" +
  ".bb-plv .tt a{display:inline-block;padding:12px 0;margin:-12px 0}.bb-plv .mt{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:2px 0 6px}.bb-plv .mt .bb-rm{margin:-12px -4px -12px 0;font-size:12.5px}" +
  ".bb-mlv{margin:0}.bb-mlv summary{margin-left:38px}.bb-mlv .bb-plv{margin-top:0}.bb-mlv .bb-plv li:first-child{border-top:1px solid #f0f0f0}" +
  ".bb-tog label{min-height:44px;box-sizing:border-box}.bb-add input,.bb-add .btn{min-height:44px;box-sizing:border-box}" +
  ".bb-chip{padding:3px 4px 3px 12px;min-height:40px}.bb-chip button{width:32px;height:32px;flex-basis:32px;position:relative}.bb-chip button::after{content:\"\";position:absolute;inset:-6px}" +
  /* design pass (AGENT 3, 3 Dec 2026): trend chips, sources list, one-line "Going live soon" on wide screens */
  ".bb-tiles2 small.bb-chg{display:inline-block;margin-top:6px;font-size:12px;font-weight:700;border-radius:999px;padding:2px 8px;background:#f1f3f2;color:#4a5550}.bb-tiles2 small.bb-chg.up{background:#e3f0e8;color:#1f6b45}.bb-tiles2 .key small.bb-chg{background:#fff}.bb-tiles2 .key small.bb-chg.up{background:#fff;color:#1f6b45}" +
  ".bb-cmp{font-size:12.5px;color:var(--muted,#6a6a6a);margin:6px 0 0}" +
  ".bb-src2{list-style:none;margin:6px 0 4px;padding:0;display:grid;gap:14px}.bb-src2 .r{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;font-size:14px}.bb-src2 .nm{font-weight:600}.bb-src2 .fg{color:var(--muted,#6a6a6a);font-size:13px}.bb-src2 .fg b{color:var(--ink,#222);font-weight:600}" +
  ".bb-src2 .bb-bar{height:8px;margin:6px 0 2px}.bb-src2 li:first-child .bb-bar i{background:var(--brand,#1f4d3a)}.bb-src2 li .bb-bar i{background:#7fa894}.bb-src2 .pc{font-size:11.5px;color:var(--muted,#6a6a6a)}" +
  ".bb-src3{margin:8px 0 4px}.bb-shr{display:flex;gap:2px;height:12px;border-radius:999px;overflow:hidden;background:#eee}.bb-shr i{min-width:3px}" +
  ".bb-src3 ul{list-style:none;margin:10px 0 0;padding:0}.bb-src3 li{display:grid;grid-template-columns:12px 1fr auto;column-gap:10px;align-items:start;padding:10px 0;border-top:1px solid #f1f1f1;font-size:14.5px}.bb-src3 li:first-child{border-top:0}" +
  ".bb-src3 .dt{width:10px;height:10px;border-radius:3px;margin-top:5px}.bb-src3 .nm{font-weight:600;min-width:0}.bb-src3 .nm small,.bb-src3 .fg small{display:block;font-weight:400;font-size:12.5px;color:var(--muted,#6a6a6a);margin-top:1px}" +
  ".bb-src3 .fg{text-align:right;white-space:nowrap}.bb-src3 .fg b{font-weight:600}.bb-src3 .fg em{font-style:normal;color:var(--muted,#6a6a6a);font-size:13px;display:inline-block;min-width:38px;text-align:right}" +
  ".bb-fin{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:18px 0 4px;padding-top:6px;border-top:1px solid #f1f1f1}.bb-abt{flex:1 1 0;min-width:0;border:0;padding:0}.bb-abt[open]{flex-basis:100%;order:2}.bb-abt summary{display:inline-flex;align-items:center;gap:6px;min-height:44px;font-weight:600;font-size:14px;color:var(--ink,#222);cursor:pointer}.bb-abt .bb-fine{margin:0 0 8px}" +
  ".bb-dl{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 14px;border:1px solid #d6d6d6;border-radius:999px;background:#fff;font:inherit;font-weight:600;font-size:14px;color:var(--ink,#222);cursor:pointer}.bb-dl:hover{border-color:var(--brand,#1f4d3a)}" +
  ".bb-pls li.soon .tt{min-width:0}.bb-pls li.soon>.ac{gap:4px}" +
  "@media(min-width:521px){.bb-pls li.soon{display:grid;grid-template-columns:1fr auto;align-items:center;column-gap:16px}.bb-pls li.soon>.tt{grid-column:1;grid-row:1}.bb-pls li.soon>.ac{grid-column:2;grid-row:1;margin-top:0;justify-content:flex-end}.bb-pls li.soon>.bb-pvw{grid-column:1/-1}}" +
  "@media(max-width:600px){.bb-m{padding:0}.bb-box{border-radius:0;min-height:100vh}.bb-ft{border-radius:0}.bb-tiles{grid-template-columns:1fr 1fr}.bb-posts .hm{display:none}.bb-tiles2{grid-template-columns:1fr 1fr}.bb-src>div{grid-template-columns:96px 1fr 32px}}";
/* design pass (AGENT 3, 4 Dec 2026): sheet header on every screen. Listing chooser as a calm card with a house tile and chevron,
   tabs as a segmented control (equal width, 44px), header and tabs share one left edge (no edge-to-edge underline). */
CSS += ".bb-hd{padding:18px 20px 14px;border-bottom:1px solid var(--line-2,#ebebeb)}.bb-hd h2{font-size:20px;letter-spacing:-.01em;margin:4px 0 12px}" +
  ".bb-pick{margin:0 0 12px;position:relative}.bb-pick select{-webkit-appearance:none;appearance:none;flex:1 1 100%;min-height:56px;padding:8px 44px 8px 60px;border:1px solid #e1e4e2;border-radius:14px;background-color:#f7f8f7;font-weight:600;font-size:15.5px;color:var(--ink,#222);cursor:pointer;text-overflow:ellipsis;" +
  "background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'%3E%3Crect width='36' height='36' rx='10' fill='%23e9f1ec'/%3E%3Cg fill='none' stroke='%231f4d3a' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M10 17.5l8-6.2 8 6.2'/%3E%3Cpath d='M12 16.5v9h12v-9'/%3E%3Cpath d='M16.5 25.5v-5h3v5'/%3E%3C/g%3E%3C/svg%3E\"),url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Cpath d='M6 8l4 4 4-4' fill='none' stroke='%23555' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\");" +
  "background-repeat:no-repeat,no-repeat;background-position:10px center,right 14px center;background-size:36px 36px,18px 18px;transition:border-color .15s,background-color .15s}" +
  ".bb-pick select:hover{border-color:#b9c4be;background-color:#fff}.bb-pick select:focus-visible{outline:2px solid var(--brand,#1f4d3a);outline-offset:2px}" +
  ".bb-tabs{margin:0;padding:4px;gap:4px;border:0;background:#f1f3f2;border-radius:14px;overflow:visible}" +
  ".bb-tabs button{flex:1 1 0;min-height:44px;padding:0 8px;border:0;border-radius:10px;font-size:14.5px;color:#4a5550;transition:background .15s,color .15s,box-shadow .15s}" +
  ".bb-tabs button:hover{color:var(--ink,#222)}.bb-tabs button[aria-selected=true]{background:#fff;color:var(--brand,#1f4d3a);box-shadow:0 1px 2px rgba(0,0,0,.08),0 0 0 1px rgba(0,0,0,.04)}" +
  ".bb-bd{padding-top:20px}.bb-pls .tt a{display:inline-block;padding:12px 0;margin:-12px 0}" +
  "@media(max-width:600px){.bb-hd{padding:14px 16px 12px}.bb-hd h2{font-size:18px;margin:6px 0 10px}.bb-bd{padding:18px 16px}.bb-ft{padding:12px 16px calc(12px + env(safe-area-inset-bottom))}.bb-tabs button{flex:1 1 auto;font-size:14px;padding:0 6px}}";
/* design pass (AGENT 3, 4 Dec 2026 evening): event-over note on live posts, "Boost started" marker on the chart, tidy "Based on" row. */
CSS += ".bb-evt{display:flex;gap:8px;align-items:flex-start;margin:8px 0 2px;padding:8px 10px;border-radius:10px;background:#f6f4ee;color:#5a5243;font-size:13px;line-height:1.45}.bb-evt svg{flex:0 0 16px;margin-top:1px;color:#8a7a55}" +
  ".bb-mk{position:absolute;top:0;bottom:0;border-left:2px dashed #8fb3a0;pointer-events:none}.bb-mk span{position:absolute;top:-2px;left:6px;white-space:nowrap;font-size:11.5px;font-weight:600;color:var(--brand,#1f4d3a);background:#fff;padding:0 4px;border-radius:4px;line-height:1.4}" +
  ".bb-mk.rt span{left:auto;right:6px}" +
  ".bb-based{column-gap:6px;row-gap:6px}.bb-based .bb-linkbtn{min-height:32px;position:relative}.bb-based .bb-linkbtn::after{content:\"\";position:absolute;inset:-6px -4px}.bb-tw{overflow:hidden}.bb-tw .ft{border-radius:0 0 13px 13px}";
// design pass (AGENT 3, 7 Dec 2026): pause lives inside the progress card; paused = amber card with a pause icon; inline confirm (no browser dialog).
CSS += ".bb-pause{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;margin:12px -14px -12px;padding:10px 14px;border-top:1px solid var(--line-2,#ebebeb)}" +
  ".bb-pause p{margin:0;flex:1 1 220px;font-size:13.5px;line-height:1.45;color:var(--muted,#6a6a6a)}.bb-pause p b{color:var(--ink,#222);font-weight:600}.bb-pause .bb-ob{flex:0 0 auto}" +
  ".bb-pause .ac{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.bb-pause.ask{background:#fafaf7;border-radius:0 0 13px 13px}" +
  ".bb-prog.pz{background:#fbf3e4;border-color:#f0dfbf}.bb-prog.pz .bb-ph b{color:#3b2c12}.bb-prog.pz .bb-ph span{display:inline-flex;align-items:center;gap:6px;color:#6b4a12;font-weight:600}" +
  ".bb-prog.pz .bb-ph span svg{flex:0 0 auto}.bb-prog.pz .bb-bar{background:#f0e2c6}.bb-prog.pz .bb-bar i{background:#c08a2e}" +
  ".bb-pls li.soon>.bb-rmq{grid-column:1/-1}.bb-rmq{margin:10px 0 8px;padding:12px 14px;border:1px solid #f3cfca;background:#fdf5f4;border-radius:12px}.bb-rmq p{margin:0 0 10px;font-size:13.5px;line-height:1.45;color:#5b2b26}.bb-rmq p b{color:#3d1a16}.bb-rmq .ac{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}.bb-rmq .msg{margin:10px 0 0}.bb-ob.dg{background:#b42318;border-color:#b42318;color:#fff}.bb-ob.dg:hover{background:#912018;border-color:#912018}@media (max-width:640px){.bb-rmq .ac .bb-ob{flex:1 1 0}}.bb-prog.pz .bb-pause{border-top-color:#f0dfbf}.bb-prog.pz .bb-pause p{color:#4a3a1e}.bb-prog.pz .bb-pause p b{color:#3b2c12}" +
  ".bb-ob.pr{background:var(--brand,#1f4d3a);border-color:var(--brand,#1f4d3a);color:#fff}.bb-ob.pr:hover{background:#173b2c}.bb-ob[disabled]{opacity:.6;cursor:default}.bb-ob.br{border-color:var(--brand,#1f4d3a);color:var(--brand,#1f4d3a);border-width:1.5px}.bb-ob.br:hover{background:#fff8ea}";
// design pass (AGENT 3, 7 Dec 2026 evening): not-live listing tracker.
CSS += ".bb-nl{max-width:460px;margin:0 auto;padding:8px 0 4px}.bb-nlt{display:inline-block;font-size:12.5px;font-weight:600;color:#4a5550;background:#f1f3f2;border-radius:999px;padding:4px 10px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
  ".bb-nl h3{font-size:21px;letter-spacing:-.01em;line-height:1.25;margin:4px 0 6px}.bb-nl>p{color:var(--muted,#6a6a6a);font-size:15px;line-height:1.5;margin:0 0 18px}" +
  ".bb-trk{list-style:none;margin:0;padding:0;position:relative}.bb-trk li{display:flex;gap:14px;align-items:flex-start;position:relative;padding:0 0 18px}.bb-trk li:last-child{padding-bottom:0}" +
  ".bb-trk li:not(:last-child)::before{content:\"\";position:absolute;left:15px;top:32px;bottom:2px;width:2px;background:#e3e7e4;border-radius:2px}.bb-trk li.dn::before{background:var(--brand,#1f4d3a)}" +
  ".bb-trk .dot{flex:0 0 32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13.5px;font-weight:700;background:#fff;color:#7a807c;border:2px solid #dfe3e0;box-sizing:border-box}" +
  ".bb-trk li.dn .dot{background:var(--brand,#1f4d3a);border-color:var(--brand,#1f4d3a);color:#fff}.bb-trk li.now .dot{border-color:var(--brand,#1f4d3a);color:var(--brand,#1f4d3a);box-shadow:0 0 0 4px rgba(31,77,58,.12)}" +
  ".bb-trk b{display:block;font-size:15.5px;line-height:1.3;margin-top:5px;color:#5d635f;font-weight:600}.bb-trk li.dn b,.bb-trk li.now b{color:var(--ink,#222)}.bb-trk small{display:block;color:var(--muted,#6a6a6a);font-size:13.5px;line-height:1.4;margin-top:2px}" +
  ".bb-nlp{margin:22px 0 0;padding:14px 16px;border-radius:14px;background:#f7f8f7;border:1px solid #eceeed;display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;font-size:14px}.bb-nlp b{flex:0 0 100%;font-size:12.5px;text-transform:uppercase;letter-spacing:.06em;color:#6a706c}" +
  ".bb-off .bb-hold{margin-bottom:16px}.bb-offp{display:flex;flex-direction:column;gap:8px;margin:0 0 22px;padding:14px 16px;border:1px solid #eceeed;border-radius:14px;font-size:14.5px;color:var(--muted,#6a6a6a)}.bb-offp b{color:var(--ink,#222)}" +
  ".bb-offp .bb-rbar{display:block;width:100%;max-width:none;height:6px;border-radius:6px;background:#eef0ef;overflow:hidden}.bb-offp .bb-rbar i{display:block;height:100%;border-radius:6px;background:#c9ad7a}.bb-nl>.bb-offq{margin:22px 0 0;font-size:13.5px}" +
  ".bb-nlp span{font-weight:600;color:var(--ink,#222)}.bb-nlp small{flex:0 0 100%;color:var(--muted,#6a6a6a);font-size:13px}.bb-tabs[hidden]{display:none}";
// design pass (AGENT 3, 8 Dec 2026 evening): listing editor Boost box = the same row as the listing cards (no second filled button).
CSS += ".bb-ed{margin:12px 0 4px;padding:0;border:0}.bb-ed .bb-lc{margin:0;min-height:60px;padding:10px 12px 10px 10px;border-radius:16px}" +
  ".bb-lc.nl{background:#f7f8f7;border-style:dashed;border-color:#d9dedb}.bb-lc.nl .bb-lci{background:#eceeed;color:#5d635f}.bb-lc.nl:hover{background:#f2f4f3}";
// design pass (AGENT 3, 10 Dec 2026): Google Search Console line per post and card.
CSS += ".bb-gsn{display:flex;flex-wrap:wrap;gap:4px 14px;margin:6px 0 0;font-size:12.5px;line-height:1.4;color:#4a5550}.bb-gsn span{display:inline-flex;align-items:center;gap:5px}.bb-gsn svg{flex:0 0 14px;color:#6b8f7c}.bb-gsn .a svg{color:#b27a2e}" +
  ".bb-gsc{margin:22px 0 4px;border:1px solid var(--line-2,#ebebeb);border-radius:16px;padding:16px;background:#fbfcfb}.bb-gsc .gh{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}.bb-gsc .gh .bb-h{margin:0}.bb-gsc .gh span{font-size:13px;color:var(--muted,#6a6a6a)}" +
  ".bb-gsc .fg{list-style:none;margin:12px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.bb-gsc .fg li{display:grid;grid-template-columns:32px 1fr;column-gap:10px;align-items:center;min-width:0;background:#fff;border:1px solid #eef0ef;border-radius:12px;padding:12px}" +
  ".bb-gsc .fg .ic{grid-row:1/4;width:32px;height:32px;border-radius:10px;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);display:grid;place-items:center}.bb-gsc .fg li+li .ic{background:#fbf1e2;color:#9a6420}.bb-gsc .fg svg{width:16px;height:16px}" +
  ".bb-gsc .gl{font-size:13px;color:var(--muted,#6a6a6a)}.bb-gsc .fg b{font-size:22px;line-height:1.2;letter-spacing:-.01em}.bb-gsc .fg small{font-size:12.5px;color:var(--muted,#6a6a6a)}" +
  ".bb-gsc .sub{font-size:13.5px;font-weight:600;margin:14px 0 2px}.bb-gsc .bb-qs span{background:#fff;border:1px solid #e6e9e7}.bb-gsc .bb-fine{margin:10px 0 0}";
// design pass (AGENT 3, 14 Dec 2026): wider sheet on desktop; Tool and Prompt in two columns (main left, a calm side panel right).
CSS += ".bb-tga .bb-sec{border-bottom:1px solid #f0f0f0}.bb-idh{margin-top:20px!important}.bb-pgb .bb-ideas{margin-top:8px}" +
  "@media (min-width:1100px){.bb-box{max-width:980px}.bb-bd{padding:22px 28px}.bb-hd{padding-left:28px;padding-right:28px}.bb-ft{padding-left:28px;padding-right:28px}" +
  ".bb-tg{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:0 28px;align-items:start}" +
  ".bb-tga .bb-sug{display:grid;grid-template-columns:1fr 1fr;gap:8px}.bb-tga .bb-sg{border-radius:14px;width:100%;padding-right:10px}.bb-tga .bb-sg .tx{flex:1 1 auto}" +
  ".bb-tga .bb-sec{border-bottom:0;margin:0;padding-bottom:4px}" +
  ".bb-tgb{position:sticky;top:12px;background:#f8faf9;border:1px solid #e9eeeb;border-radius:18px;padding:18px 18px 4px}" +
  ".bb-tgb .bb-sec{margin-bottom:14px;padding-bottom:0}.bb-tgb .bb-st2 small{padding-left:36px}.bb-tgb .bb-adv{background:#fff;margin-bottom:14px}" +
  ".bb-pg{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:0 28px;align-items:start}" +
  ".bb-pga .bb-tw .bb-ta{min-height:236px}.bb-pga>.bb-h:first-child{margin-top:0}" +
  ".bb-pgb{background:#f8faf9;border:1px solid #e9eeeb;border-radius:18px;padding:16px}.bb-pgb .bb-idh{margin-top:0!important}" +
  ".bb-pgb .bb-ideas button{font-size:14px}.bb-pg+.bb-opt{margin-top:22px}}";
/* design pass (AGENT 3, 27 Dec 2026): Prompt ideas as toggles (plus, then a tick and "Added"); desktop box sized to its column */
CSS += ".bb-ideas .pl .ik,.bb-ideas [aria-pressed=true] .pl .ip{display:none}.bb-ideas [aria-pressed=true] .pl .ik{display:block}.bb-ideas .tx{flex:1 1 auto;min-width:0}" +
  ".bb-ideas .ad{display:none;flex:0 0 auto;font-size:12px;font-weight:700;color:var(--brand,#1f4d3a);background:#fff;border:1px solid #cfe0d6;border-radius:99px;padding:2px 8px}" +
  ".bb-ideas [aria-pressed=true]{border-color:var(--brand,#1f4d3a);background:var(--brand-tint,#e9f1ec);box-shadow:inset 0 0 0 1px var(--brand,#1f4d3a)}" +
  ".bb-ideas [aria-pressed=true] .pl{background:var(--brand,#1f4d3a);color:#fff}.bb-ideas [aria-pressed=true] .ad{display:inline-block}" +
  "@media (min-width:1100px){.bb-pga .bb-tw .bb-ta{min-height:180px}}";
/* design pass (AGENT 3, 18 Dec 2026): review screen v2 and clearer selected toggles in the Tool tab */
CSS += ".bb-airb[open] summary{border-bottom:1px solid var(--line-2,#ebebeb);margin:0 -14px 12px;padding:0 14px}.bb-airb .bb-ta{min-height:132px}.bb-airf{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px;flex-wrap:wrap}.bb-airn{font-size:13px;color:var(--muted,#6a6a6a)}.bb-airn.lo{color:#8a5a10;font-weight:600}" +
  ".bb-airsk{margin-top:14px}.bb-airb .bb-msg .bb-wo{margin:14px 0 0}.bb-air{margin-top:16px;padding-top:16px;border-top:1px solid var(--line-2,#ebebeb);display:grid;gap:12px}" +
  ".bb-airk{border:1px solid #dfe8e2;background:#f7faf8;border-radius:14px;padding:12px 14px;display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:start}.bb-airk .ah{grid-column:1/-1;display:flex;justify-content:space-between;gap:10px;font-size:13px}.bb-airk .ah b{color:var(--brand,#1f4d3a);font-size:13px;letter-spacing:.01em}.bb-airk .ah span{color:var(--muted,#6a6a6a)}" +
  ".bb-airk .tx{margin:0;font-size:15px;line-height:1.5;color:var(--ink,#222)}.bb-airk .bb-cp{align-self:end;background:#fff}.bb-airk .bb-cp.ok{border-color:var(--brand,#1f4d3a);color:var(--brand,#1f4d3a)}" +
  ".bb-airs{padding:4px 2px 0}.bb-airs>b{display:block;font-size:14.5px}.bb-airs>small{display:block;font-size:13px;color:var(--muted,#6a6a6a);margin-top:2px}.bb-airl{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:8px}" +
  ".bb-airl li{display:flex;gap:10px;align-items:flex-start;font-size:14.5px;line-height:1.45}.bb-airl .ic{flex:0 0 22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:12.5px;font-weight:700;margin-top:0}.bb-airl.ok .ic{background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a)}.bb-airl.q .ic{background:#f1f3f2;color:#4a5550}" +
  ".bb-airnote{margin:2px 0 0}@media(max-width:600px){.bb-airf .bb-ob{width:100%}.bb-airk{grid-template-columns:1fr}.bb-airk .bb-cp{justify-self:start}}" +
  "@media(min-width:900px){.bb-air{grid-template-columns:1fr 1fr;align-items:start}.bb-air>.bb-airk,.bb-air>.bb-airnote,.bb-air>.bb-vh{grid-column:1/-1}}";
CSS += ".bb-wo{display:flex;gap:10px;align-items:flex-start;background:#fbf3e4;border:1px solid #f0dfbf;border-radius:12px;padding:10px 12px;margin:0 0 10px;font-size:14px;line-height:1.45;color:#4a3a1e}.bb-wo b{color:#3b2c12}" +
  ".bb-wo .ic{flex:0 0 24px;height:24px;border-radius:50%;background:#c08a2e;color:#fff;display:flex;align-items:center;justify-content:center;margin-top:-1px}" +
  ".bb-kwe{display:flex;gap:14px;align-items:center;flex-wrap:wrap;border:1px dashed #cfd8d3;border-radius:16px;padding:14px 16px;margin:8px 0 4px;background:#fafcfb}" +
  ".bb-kwe .ic{flex:0 0 40px;height:40px;border-radius:50%;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);display:flex;align-items:center;justify-content:center}" +
  ".bb-kwe .tx{flex:1 1 220px;min-width:0}.bb-kwe b{display:block;font-size:15px;color:var(--ink,#222)}.bb-kwe small{display:block;margin-top:2px;font-size:13.5px;line-height:1.45;color:#5c5c5c}" +
  ".bb-kwe .btn{flex:0 0 auto;min-height:44px;padding:0 18px}.bb-kwe.er{border-style:solid;border-color:#f0dfbf;background:#fdf8ee}.bb-kwe.er .ic{background:#f6e7c8;color:#7a4e0e}@media(max-width:600px){.bb-kwe .btn{flex:1 1 100%}}";
CSS += ".bb-rv.v2 .rvh{padding:18px}.bb-rv.v2 .rvt{flex:1;min-width:0}.bb-rv.v2 .cnt{margin:14px 0 0;gap:10px;color:var(--brand,#1f4d3a)}.bb-rv.v2 .cnt .bb-bar{background:#fff;height:8px}" +
  ".bb-rv.v2 .bb-rvl{gap:0;margin:14px 0 0;border:1px solid var(--line-2,#ebebeb);border-radius:16px;overflow:hidden;background:#fff}" +
  ".bb-rv.v2 .bb-rvl>li{display:grid;grid-template-columns:32px minmax(0,1fr) auto;column-gap:12px;align-items:center;border:0;border-radius:0;border-top:1px solid var(--line-2,#ebebeb);padding:12px 14px;position:relative}.bb-rv.v2 .bb-rvl>li:first-child{border-top:0}" +
  ".bb-rv.v2 .bb-rvl>li>.no{grid-column:1;grid-row:1;width:28px;height:28px;border-radius:50%;background:#f2f2f2;color:#555;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center}" +
  ".bb-rv.v2 .bb-rvl>li.rd>.no{background:var(--brand,#1f4d3a);color:transparent;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E\");background-size:14px;background-repeat:no-repeat;background-position:center}" +
  ".bb-rv.v2 .bb-rvl>li>.tt{grid-column:2;grid-row:1;display:block}.bb-rv.v2 .bb-rvl>li>.tt .bb-pill{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;margin:0;padding:0}" +
  ".bb-rv.v2 .bb-rvl>li>.ac{grid-column:3;grid-row:1;margin:0;justify-content:flex-end;gap:4px}.bb-rv.v2 .bb-rvl>li>.bb-pvw,.bb-rv.v2 .bb-rvl>li>.bb-rmq{grid-column:1/-1}" +
  ".bb-rv.v2 .bb-rvl .bb-pv .ac{justify-content:flex-start}.bb-rv.v2 .bb-pv{margin:12px 0 2px}" +
  "@media(max-width:599px){.bb-rv.v2 .bb-rvl>li{grid-template-columns:28px minmax(0,1fr);row-gap:8px}.bb-rv.v2 .bb-rvl>li>.no{width:26px;height:26px;align-self:start}.bb-rv.v2 .bb-rvl>li>.ac{grid-column:2;grid-row:2;justify-content:space-between}}" +
  ".bb-solo>.bb-pause{margin:0 0 4px;border:1px solid var(--line-2,#ebebeb);border-radius:14px;padding:12px 14px}.bb-solo>.bb-pause.ask{border-radius:14px}" +
  ".bb-tog label{gap:8px;padding:7px 14px 7px 10px;background:#fff;transition:border-color .15s,background .15s}.bb-tog label::before{content:'';flex:0 0 18px;width:18px;height:18px;box-sizing:border-box;border-radius:50%;border:1.5px solid #bdbdbd;background:#fff}" +
  ".bb-tog label.on{box-shadow:inset 0 0 0 1px var(--brand,#1f4d3a);color:var(--brand,#1f4d3a);font-weight:600}" +
  ".bb-tog label.on::before{border-color:var(--brand,#1f4d3a);background:var(--brand,#1f4d3a) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E\") center/12px no-repeat}" +
  ".bb-tog label:hover{border-color:#9a9a9a}.bb-tog label.on:hover{border-color:var(--brand,#1f4d3a)}.bb-tog label:focus-within{outline:2px solid var(--brand,#1f4d3a);outline-offset:2px}" +
  /* design pass (AGENT 3, 20 Dec 2026): Results overview (chart + sources) and a shorter Buy footer on phones */
  ".bb-ov{margin:12px 0 4px}.bb-ov .bb-cc{margin:0}.bb-ovs{border:1px solid var(--line-2,#ebebeb);border-radius:14px;padding:14px;margin:12px 0 0}.bb-ovs .bb-h{margin:0;font-size:15px}.bb-ovs .bb-src3{margin-bottom:0}.bb-ovs .bb-src3 li:last-child{padding-bottom:2px}" +
  "@media(min-width:1100px){.bb-ov.two{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:16px;align-items:stretch}.bb-ov.two .bb-ova{min-width:0;display:flex}.bb-ov.two .bb-cc{flex:1 1 auto;display:flex;flex-direction:column}" +
  ".bb-ov.two .bb-ch{height:auto;flex:1 1 180px;min-height:180px}.bb-ov.two .bb-ovs{margin:0}.bb-ov.two .bb-src3 li{padding:8px 0;font-size:14px}}" +
  ".bb-ov+.bb-h{margin-top:22px}" +
  /* design pass (AGENT 3, 21 Dec 2026): Results before a first Boost (what you will see), a readable day chart */
  ".bb-wys{max-width:640px;margin:4px auto 0;padding:4px 0 8px}.bb-wys .k{margin:0 0 2px;font-size:12.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--brand,#1f4d3a)}" +
  ".bb-wys h3{font-size:21px;line-height:1.25;margin:0 0 6px}.bb-wys .ld{margin:0 0 16px;color:var(--muted,#6a6a6a);font-size:15px;line-height:1.5}" +
  ".bb-wys .ms{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:10px}" +
  ".bb-wys .ms li{border:1px solid var(--line-2,#ebebeb);border-radius:14px;padding:12px 14px;display:grid;grid-template-columns:36px minmax(0,1fr);column-gap:10px;row-gap:2px;align-items:start;align-content:start;background:#fff}" +
  ".bb-wys .ms .ic{grid-row:span 2;width:36px;height:36px;border-radius:10px;background:var(--brand-tint,#e9f1ec);color:var(--brand,#1f4d3a);display:grid;place-items:center}" +
  ".bb-wys .ms b{font-size:15px;line-height:1.3}.bb-wys .ms small{font-size:13.5px;line-height:1.4;color:var(--muted,#6a6a6a)}" +
  ".bb-wys .gh{position:relative;margin:12px 0 0;border:1px dashed #cfd8d3;border-radius:14px;padding:16px 14px 12px;background:#fafbfa}" +
  ".bb-wys .bars{display:flex;align-items:flex-end;gap:6px;height:72px;border-bottom:1px solid #dcdcdc}.bb-wys .bars i{flex:1;background:#e6ebe8;border-radius:3px 3px 0 0}" +
  ".bb-wys .gh span{position:absolute;left:50%;top:50%;transform:translate(-50%,-60%);background:#fff;border:1px solid #e3e8e5;border-radius:999px;padding:5px 12px;font-size:13px;font-weight:600;color:#4a5550;white-space:nowrap}" +
  ".bb-wys .also{margin:12px 0 0;font-size:14px;line-height:1.5;color:var(--muted,#6a6a6a)}" +
  ".bb-wys .pr{margin:16px 0 0;padding:12px 14px;border-radius:14px;background:#f6f8f7;display:flex;flex-wrap:wrap;gap:4px 18px;font-size:14.5px}.bb-wys .pr small{flex-basis:100%;font-size:13px;color:var(--muted,#6a6a6a)}" +
  "@media(max-width:599px){.bb-wys .ms{grid-template-columns:1fr;gap:8px}.bb-wys .ms li{padding:10px 12px}.bb-wys h3{font-size:19px}}" +
  ".bb-ch .md{position:absolute;left:0;right:0;top:calc(14px + (100% - 14px) / 2);border-top:1px dashed #ececec;font-size:11px;color:var(--muted,#6a6a6a);pointer-events:none}.bb-ch .md span{position:absolute;left:0;top:-15px}" +
  ".bb-ch{isolation:isolate}.bb-ch i.lo u{min-height:3px}.bb-ch i u,.bb-ch i s{position:relative;z-index:1}" +
  "@media(max-width:600px){.bb-ch{height:140px}.bb-ax{font-size:12px}}" +
  "@media(max-width:600px){.bb-ft .bb-bl{display:none}.bb-wo{padding:8px 10px;gap:8px;font-size:13px;line-height:1.4;margin-bottom:8px;align-items:center}.bb-wo .ic{flex-basis:20px;width:20px;height:20px;margin:0}.bb-wo .ic svg{width:13px;height:13px}.bb-ft .bb-buy{margin-top:4px}.bb-ft .bb-buy small{font-size:12px}}";
/* design pass (AGENT 3, 22 Dec 2026): more room for the screen itself. Phones: the listing picker is the header (beside Close;
   the dialog keeps its "Boost with AI" label), about 60px shorter. Desktop: the footer is one row, the reason on the left and a
   normal-width button on the right, instead of a 900px bar under two lines of text. */
CSS += "@media(max-width:600px){.bb-hd{padding:10px 16px 10px}.bb-hd h2{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;margin:0;padding:0}" +
  ".bb-pick{margin:0 52px 10px 0}.bb-pick select{min-height:48px;padding:6px 36px 6px 46px;font-size:15px;border-radius:12px;background-position:8px center,right 10px center;background-size:30px 30px,16px 16px}" +
  ".bb-x{top:12px;right:12px}.bb-tabs{border-radius:12px}}" +
  "@media(min-width:601px){.bb-ft{bottom:-16px;z-index:2}}" +  /* the sheet scrolls inside 16px of padding: no posts showing under the footer */
  "@media(min-width:900px){.bb-ft{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:24px;row-gap:2px;padding-top:14px;padding-bottom:14px}" +
  ".bb-ft>.btn{grid-column:2;grid-row:1/span 2;width:auto;min-width:240px;min-height:48px;padding-left:28px;padding-right:28px}" +
  ".bb-ft>small{grid-column:1;grid-row:1;text-align:left;margin:0;font-size:13.5px;line-height:1.45}" +
  ".bb-ft>.bb-wo{grid-column:1;grid-row:1;margin:0;align-items:center;padding:8px 12px}.bb-ft>.bb-buy{grid-column:1;margin:0}.bb-ft>.bb-buy small{font-size:13px}" +
  ".bb-ft>.bb-buy .bb-linkbtn{min-height:36px;position:relative}.bb-ft>.bb-buy .bb-linkbtn::after{content:\"\";position:absolute;inset:-4px -6px}" +
  ".bb-ft>.bb-code{grid-column:1/-1}.bb-ft>.bb-code .bb-add{max-width:360px}}";
// design pass (AGENT 3, 25 Dec 2026): on wide screens each live post is one aligned row: title and figures on the left,
// a views bar in its own column, Remove at the end, instead of a bar stretched under the whole row with Remove floating above it.
CSS += "@media (min-width:900px){.bb-plv li.lv{align-items:center}.bb-plv li.lv .w{display:grid;grid-template-columns:minmax(0,1fr) 200px 76px;column-gap:20px;align-items:center}" +
  ".bb-plv li.lv .tt{grid-column:1;grid-row:1}.bb-plv li.lv .mt{display:contents}.bb-plv li.lv .mt>span{grid-column:1;grid-row:2;margin-top:2px;font-size:13px;color:var(--muted,#6a6a6a)}" +
  ".bb-plv li.lv .bb-bar{grid-column:2;grid-row:1/span 2;height:8px;margin:0;border-radius:99px}.bb-plv li.lv .bb-bar i{border-radius:99px}" +
  ".bb-plv li.lv .mt .bb-rm{grid-column:3;grid-row:1/span 2;justify-self:end;margin:0;min-height:44px}" +
  ".bb-plv li.lv .w>.bb-gsn,.bb-plv li.lv .w>.bb-evt,.bb-plv li.lv .w>.bb-pvw{grid-column:1/-1}.bb-plv li.lv .bb-pvw:empty{display:none}}";
var styl = document.createElement("style"); styl.textContent = CSS; document.head.appendChild(styl);

var STATUS = {
  checkout: "Waiting for payment", paid: "Paid: starting", needs_setup: "Paid: starting soon", researching: "Researching keywords", planning: "Planning posts",
  writing: "Writing posts", host_review: "Ready to check", admin_review: "Book Homes is checking the posts", publishing: "Live: about one new post a day",
  published: "All posts are live", failed: "Paused: Book Homes has been told", cost_hold: "Paused: Book Homes is checking", cancelled: "Cancelled", refunded: "Refunded"
};

var OFFLINE = "On hold while this listing is not live";
function stLabel(o){ return o ? (o.offline_at ? OFFLINE : o.paused_at ? "New posts paused by you" : STATUS[o.status] || o.status || "") : ""; }
function load(force){
  if (!force && ST && Date.now() - LAST < 60000) return Promise.resolve(ST);
  if (LOADING) return LOADING;
  LOADING = api({action: "boost_status", all: ALL}).then(function(j){
    (j.listings || []).forEach(function(l){ l.id = +l.id; });
    ST = j; LAST = Date.now(); LOADING = null; drawToday(); drawCards(); drawEd(); return j;
  }, function(e){ LOADING = null; throw e; });
  return LOADING;
}
// Funnel count for Book Homes (listing id only, once per listing per page load, never blocks the screen).
var SEEN = {};
function seen(l){ if (!l || !l.own || SEEN[l.id]) return; SEEN[l.id] = 1; api({action: "boost_seen", listing_id: l.id}).catch(function(){}); }
function L(id){ return ((ST && ST.listings) || []).filter(function(l){ return l.id === +id; })[0]; }
function running(l){ return (l.orders || []).filter(function(o){ return ["paid", "needs_setup", "researching", "planning", "writing", "host_review", "admin_review", "publishing", "cost_hold"].indexOf(o.status) >= 0 && /^boost/.test(o.package); })[0]; }
// A paid Boost the worker marked failed (AGENT 2's newBoostRefusal blocks a second payment): no Buy, a calm paused note.
function stuck(l){ if (running(l)) return null; var o = lastBoost(l); return o && o.status === "failed" ? o : null; }
function lastBoost(l){ return (l.orders || []).filter(function(o){ return /^boost/.test(o.package) && o.status !== "cancelled" && o.status !== "refunded"; })[0]; }

/* ---------------- host portal entry points ---------------- */
function ico(n){
  if (n === "spark") return '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11 2.5c.5 3.9 2.6 6 6.5 6.5-3.9.5-6 2.6-6.5 6.5-.5-3.9-2.6-6-6.5-6.5 3.9-.5 6-2.6 6.5-6.5z"/><path d="M18 13.5c.3 2.1 1.4 3.2 3.5 3.5-2.1.3-3.2 1.4-3.5 3.5-.3-2.1-1.4-3.2-3.5-3.5 2.1-.3 3.2-1.4 3.5-3.5z" opacity=".55"/></svg>';
  return '<svg class="ic" aria-hidden="true"><use href="/assets/bh-icons.svg#i-' + n + '"/></svg>';
}
function pkgLabel(o){ var p = ((ST && ST.packages) || []).filter(function(x){ return x.key === o.package; })[0]; return p ? p.label : "Boost"; }
function liveOf(o){ var n = Math.min(+o.live || 0, +o.posts || 0); return {n: n, of: +o.posts || 0, pct: o.posts ? Math.round(100 * n / o.posts) : 0}; }
function fromPrice(){ var p = (ST && ST.packages) || []; return p.length ? money(p[0].price_pence) : ""; }
function bar(o, cls){ var v = liveOf(o); return '<span class="' + cls + '" role="img" aria-label="' + v.n + " of " + v.of + ' posts live"><i style="width:' + Math.max(v.pct, v.n ? 3 : 0) + '%"></i></span>'; }
/* One quiet Boost row (listing cards and the listing editor). Edit stays the card's one filled button. */
var NLROW = {pending: "Once Book Homes approves it", paused: "Unpause this listing first", rejected: "Make the changes first", draft: "Submit this listing first"};
function lcRow(l){
  var r = running(l), o = r || lastBoost(l), fz = stuck(l), hold = (r && (r.offline_at || r.paused_at || r.status === "cost_hold")) || fz, t, sub;
  if (r && r.offline_at){ t = "Boost on hold"; sub = (NLROW[l.status] || "Your listing is not live") + " · it carries on by itself"; }
  else if (!l.boostable){ t = "Boost with AI"; sub = (NLROW[l.status] || NLROW.draft) + " · from " + fromPrice(); }
  else if (r){ t = r.paused_at ? "Boost paused by you" : r.status === "cost_hold" ? "Boost paused: Book Homes is checking" : "Boost running"; sub = pkgLabel(r) + " · " + liveOf(r).n + " of " + liveOf(r).of + " posts live"; }
  else if (fz){ t = "Boost paused"; sub = "Book Homes is sorting it out · " + liveOf(fz).n + " of " + liveOf(fz).of + " posts live"; }
  else if (o && o.status === "published"){ t = "Boost results"; sub = pkgLabel(o) + " finished · " + liveOf(o).n + " posts live"; }
  else { t = "Boost with AI"; sub = "Posts that link to this home · from " + fromPrice(); }
  return '<button type="button" class="bb-lc' + (r ? " on" : "") + (hold ? " hold" : "") + (l.boostable ? "" : " nl") + '" data-boost="' + l.id + '">' +
    '<span class="bb-lci">' + ico("spark") + '</span><span class="bb-lct"><b>' + esc(t) + "</b><small>" + esc(sub) + "</small>" +
    (r ? bar(r, "bb-lcb") : "") + "</span>" + ico("chev_r") + "</button>";
}
function drawCards(){
  var box = $("#lcards"); if (!box || !ST) return;
  $$(".lcard", box).forEach(function(c){
    if ($("[data-boost]", c)) return;
    var b = $("[data-edit],[data-calfor]", c); if (!b) return;
    var id = +(b.getAttribute("data-edit") || b.getAttribute("data-calfor")), l = L(id);
    if (!l || !l.boostable) return;
    var bd = $(".bd2", c);
    if (bd) bd.insertAdjacentHTML("afterend", lcRow(l));
  });
}
/* Today: one Boost card (replaces the static .ai-promo once Boost data is in) */
function drawToday(){
  var host = $("#payBanner"); if (!host || !ST) return;
  var box = $("#boostToday");
  if (!box){ box = document.createElement("div"); box.id = "boostToday"; host.parentNode.insertBefore(box, host.nextSibling); }
  $$("#panel-today > .ai-promo").forEach(function(a){ a.style.display = "none"; });
  var all = ST.listings.filter(function(l){ return l.own !== false; }), live = all.filter(function(l){ return l.boostable; });
  var on = live.filter(running), done = live.filter(function(l){ var o = lastBoost(l); return !running(l) && o && o.status === "published"; });
  var pk = ST.packages || [];
  var prices = pk.map(function(p){ return "<span><b>" + esc(p.label) + "</b> " + money(p.price_pence) + " for " + (+p.posts) + " posts</span>"; }).join("");
  var h;
  if (on.length){
    var l = on[0], r = running(l), v = liveOf(r), paused = !!r.paused_at;
    h = '<div class="bb-td' + (paused ? " hold" : "") + '"><span class="bb-tdi">' + ico("spark") + '</span><div class="bb-tdt"><span class="bb-tdk">' + esc(pkgLabel(r)) + (on.length > 1 ? " · " + on.length + " listings boosting" : "") + "</span><b>" + esc(l.title) + "</b>" +
      '<div class="bb-tdp">' + bar(r, "bb-tdb") + "<span><b>" + v.n + " of " + v.of + "</b> posts live</span></div><p>" + esc(stLabel(r)) + "</p></div>" +
      '<button type="button" class="btn" data-boost="' + l.id + '">See results</button></div>';
  } else if (live.length){
    var l2 = done[0] || live[0];
    h = '<div class="bb-td"><span class="bb-tdi">' + ico("spark") + '</span><div class="bb-tdt"><span class="bb-tdk">BookHomes AI</span><b>' + (done.length ? "Boost again, or see what worked" : "Boost a listing with AI") + "</b>" +
      "<p>Guide and Q&amp;A posts about your home and area on bookhomes.co.uk, each linking to your listing.</p>" + (prices ? '<div class="bb-tdpr">' + prices + "<span>One-off, no subscription</span></div>" : "") + "</div>" +
      '<button type="button" class="btn" data-boost="' + l2.id + '">' + (done.length ? "Open Boost" : "Boost a listing") + "</button></div>";
  } else if (all.length){
    h = '<div class="bb-td quiet"><span class="bb-tdi">' + ico("spark") + '</span><div class="bb-tdt"><span class="bb-tdk">BookHomes AI</span><b>Boost with AI once a listing is live</b>' +
      "<p>When Book Homes has approved your listing, AI can write guide and Q&amp;A posts that link to it. From " + fromPrice() + ", one-off.</p></div>" +
      '<button type="button" class="btn ghost" data-boost="' + all[0].id + '">How it works</button></div>';
  } else h = "";
  box.innerHTML = h;
}
function edListing(){ var m = /edit=(\d+)/.exec(location.hash); return m ? +m[1] : null; }
function drawEd(){
  var side = $("#edStatus"), ed = $("#ed");
  if (!side || !ed || ed.classList.contains("hidden") || !ST) return;
  var id = edListing(), l = id && L(id), box = $("#boostEd");
  if (!l){ if (box) box.remove(); return; }
  if (!box){ box = document.createElement("div"); box.id = "boostEd"; box.className = "bb-ed"; }
  if (side.nextSibling !== box) side.parentNode.insertBefore(box, side.nextSibling);
  box.innerHTML = lcRow(l);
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
  flush(); JUST_PAID = false;
  var m = $("#bbM"); if (m) m.remove();
  if (!$("#ed") || $("#ed").classList.contains("hidden")) document.body.style.overflow = "";
  if (/^#boost/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  if (m) document.dispatchEvent(new CustomEvent("bh:boost-closed"));  // /ai/app redraws its listing rows
}
function open(id, tab){
  modal(); $("#bbBd").innerHTML = skel("tool"); $("#bbFt").innerHTML = ""; $("#bbHd").innerHTML = "<h2>Boost with AI</h2>";
  return load(!ST).then(function(){
    var ls = ST.listings;
    var l = (id && L(id)) || ls.filter(function(x){ return x.boostable && x.own; })[0] || ls[0];
    if (!l){ CUR = null; return drawEmpty(); }
    CUR = l.id; TAB = tab || (running(l) || lastBoost(l) ? "results" : "tool"); PKG = PKG || "boost30";
    draw();
  }).catch(function(e){ $("#bbBd").innerHTML = '<div class="msg err">' + esc(e.message) + "</div>"; });
}
// Loading placeholder shaped like the screen that is coming (no layout jump), announced once to screen readers.
function skel(kind){
  var r = kind === "results";
  return '<div class="bb-sk" aria-busy="true"><span class="bb-vh" role="status">' + (r ? "Loading results" : "Loading") + "</span>" +
    (r ? '<i class="b"></i><div class="r"><i class="b"></i><i class="b"></i></div><i class="c"></i><i></i><i class="s"></i>'
       : '<i class="s"></i><div class="r"><i class="b"></i><i class="b"></i></div><i class="s"></i><i></i><i class="s"></i><i></i>') + "</div>";
}
var IC = {
  home: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
  clock: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  chart: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 20h16"/><path d="M7 16v-4M12 16V8M17 16v-7"/></svg>'
};
function emptyBox(ic, title, text, steps){
  return '<div class="bb-empty"><div class="ic">' + IC[ic] + "</div><h3>" + esc(title) + "</h3><p>" + esc(text) + "</p>" +
    (steps ? '<ol class="bb-steps">' + steps.map(function(s, i){ return "<li><span>" + (i + 1) + "</span>" + esc(s) + "</li>"; }).join("") + "</ol>" : "") + "</div>";
}
function drawEmpty(){
  $("#bbHd").innerHTML = "<h2>Boost with AI</h2>";
  $("#bbBd").innerHTML = emptyBox("home", "List your home first", "Boost writes guide and Q&A posts about your home and its area on bookhomes.co.uk, each linking to your listing.",
    ["Add the basics of your home (about 2 minutes).", "Book Homes checks it, usually within one working day.", "Come back here and choose a Boost."]);
  $("#bbFt").innerHTML = '<a class="btn" href="/host/#wizard=new" data-newlisting>List your home first (2 minutes)</a>';
}
function head(l){
  var opts = ST.listings.map(function(x){
    return '<option value="' + x.id + '"' + (x.id === l.id ? " selected" : "") + ">" + esc(x.title) + (x.rental_type === "long" ? " (long-term let)" : "") + (x.boostable ? "" : x.status === "paused" ? " (paused)" : " (not live yet)") + (ST.all && !x.own ? " - " + esc(x.owner_email || "") : "") + "</option>";
  }).join("");
  return "<h2>Boost with AI</h2>" +
    '<div class="bb-pick"><select id="bbL" aria-label="Choose a listing">' + opts + "</select>" +
    (ST.is_admin ? '<label><input type="checkbox" id="bbAll"' + (ST.all ? " checked" : "") + "> All listings (admin)</label>" : "") + "</div>" +
    (l.boostable ? '<div class="bb-tabs" role="tablist">' : '<div class="bb-tabs" role="tablist" hidden>') + [["tool", "Tool"], ["prompt", "Prompt"], ["results", "Results (30 days)"]].map(function(t){
      return '<button type="button" role="tab" data-bbtab="' + t[0] + '" aria-selected="' + (TAB === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>";
}
// design pass (AGENT 3, 17 Dec 2026): running Boost strip on Tool and Prompt. Name and state in plain words, a thin
// progress bar once posts are planned, and one quiet way to Results. Amber when paused.
function runStrip(r){
  var nm = r.package === "boost90" ? "Boost 3 months" : "Boost 30", hold = r.offline_at || r.paused_at || r.status === "cost_hold", v = liveOf(r);
  var sub = r.offline_at ? OFFLINE + ". Posts are hidden for now; when it is live again you still get every post at the same pace."
    : r.status === "cost_hold" ? "Book Homes is checking it. Posts already live stay live."
    : r.paused_at ? "New posts paused by you" + (r.pause_ends_at ? " until " + shortDate(r.pause_ends_at) : "") + "."
    : r.status === "publishing" ? "About one new post a day." : stLabel(r) + ".";
  return '<div class="bb-run v2' + (hold ? " hold" : "") + '"><div class="bb-rt"><b>' + esc(nm) + (r.offline_at ? " is on hold" : hold ? " is paused" : " is running") + "</b><span>" + esc(sub) + "</span>" +
    (v.of ? '<div class="bb-rb"><span class="bb-rbar" aria-hidden="true"><i style="width:' + Math.max(v.pct, v.n ? 3 : 0) + '%"></i></span><small>' + v.n + " of " + v.of + " live</small></div>" : "") +
    '</div><button type="button" class="bb-rl" data-bbtab="results">See results<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>';
}
// design pass (AGENT 3, 30 Dec 2026): a failed Boost on Tool and Prompt. Same amber strip as a pause, plain words, no Buy.
function failStrip(o){
  var nm = o.package === "boost90" ? "Boost 3 months" : "Boost 30", v = liveOf(o);
  return '<div class="bb-run v2 hold bb-fz" role="status"><div class="bb-rt"><b>' + esc(nm) + " is paused</b><span>Book Homes has been told and is sorting it out. Posts already live stay live. No need to pay again.</span>" +
    (v.of ? '<div class="bb-rb"><span class="bb-rbar" aria-hidden="true"><i style="width:' + Math.max(v.pct, v.n ? 3 : 0) + '%"></i></span><small>' + v.n + " of " + v.of + " live</small></div>" : "") +
    '</div><button type="button" class="bb-rl" data-bbtab="results">See results<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>';
}
function failBox(o, sm){
  var ic = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>', v = liveOf(o);
  return '<div class="bb-hold' + (sm ? " sm" : "") + '" role="status"><span class="ic">' + ic + "</span><div><h3>Your " + (o.package === "boost90" ? "Boost 3 months" : "Boost 30") + " is paused</h3>" +
    "<p>Something stopped it on our side. Book Homes has been told and is sorting it out. " + (v.n ? "Your " + v.n + " live post" + (v.n === 1 ? " stays" : "s stay") + " live, and y" : "Y") + "ou still get every post you paid for. No need to pay again.</p>" +
    '<p class="bb-fine">Questions? Email <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a>.</p></div></div>';
}
// Where a new Boost is, step by step (paid confirmation and "first posts on the way"), from the order status.
var STAGES = [["Keywords and plan", "BookHomes AI researches what guests search for and plans the posts."],
  ["Writing and checking", "Posts are written from your listing and area facts. Book Homes checks every one."],
  ["Going live", "About one post a day. Views, clicks and enquiries show up here."]];
function stageAt(r){ var s = r && r.status; return /^(writing|host_review|admin_review)$/.test(s) ? 1 : s === "publishing" ? 2 : 0; }
function stages(r){
  var at = stageAt(r), tick = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  return '<ol class="bb-tl v2" aria-label="Your Boost, step by step">' + STAGES.map(function(x, i){
    return '<li class="' + (i < at ? "dn" : i === at ? "on" : "") + '"' + (i === at ? ' aria-current="step"' : "") + '><i class="d">' + (i < at ? tick : "") + "</i><b>" + esc(x[0]) +
      (i === at ? ' <span class="bb-now">Now</span>' : i < at ? '<span class="bb-vh"> (done)</span>' : "") + "</b><span>" + esc(x[1]) + "</span></li>"; }).join("") + "</ol>";
}
function draw(){
  var l = L(CUR); if (!l) return drawEmpty();
  $("#bbHd").innerHTML = head(l);
  if (!l.boostable){ var rr = running(l); if (rr) offHold(l, rr); else notLive(l); return; }
  seen(l);
  var r = running(l), fz = stuck(l);
  var top = TAB === "results" ? "" : r ? runStrip(r) : fz ? failStrip(fz) : "";
  if (TAB === "tool") $("#bbBd").innerHTML = top + toolHtml(l, !!(r || fz));
  else if (TAB === "prompt") $("#bbBd").innerHTML = top + promptHtml(l);
  else { $("#bbBd").innerHTML = top + '<div id="bbRes">' + skel("results") + "</div>"; loadResults(l); }
  foot(l, r);
  if (TAB === "tool" && !RES[l.id]) research(l, false);
}
// design pass (AGENT 3, 7 Dec 2026 evening): a listing that is not live yet. No tabs (nothing to set yet), a 3-step tracker
// that shows where this listing is (draft, being checked, changes asked, paused), what Boost costs once it is live, one button.
var NL = {
  draft: ["Finish your listing", "Add the last details and submit it. Then you can boost it.", 0, "Finish this listing"],
  rejected: ["Book Homes asked for a few changes", "Make the changes and submit it again. Then you can boost it.", 0, "Make the changes"],
  pending: ["Book Homes is checking your listing", "Usually within one working day. You do not need to do anything.", 1, "See your listing"],
  paused: ["This listing is paused", "Unpause it in your listing and you can boost it straight away.", 1, "Open your listing"]
};
function notLive(l){
  var k = NL[l.status] ? l.status : "draft", c = NL[k], at = c[2];
  var tick = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var steps = [["Add your home", "Details, photos and prices."], ["Book Homes checks it", "Usually within one working day."], ["Choose a Boost", "Posts start once it is paid."]];
  if (k === "paused") steps[1] = ["Listing live", "Paused by you for now."];
  var ps = ST.packages || [];
  $("#bbBd").innerHTML = '<div class="bb-nl"><h3>' + esc(c[0]) + "</h3><p>" + esc(c[1]) + "</p>" +
    '<ol class="bb-trk" aria-label="Before you can boost">' + steps.map(function(x, i){
      var st = i < at ? "dn" : i === at ? "now" : "";
      return '<li class="' + st + '"' + (i === at ? ' aria-current="step"' : "") + '><span class="dot">' + (i < at ? tick : i + 1) + '</span><div><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + "</small></div>" +
        (i < at ? '<span class="bb-vh">Done</span>' : "") + "</li>"; }).join("") + "</ol>" +
    (ps.length ? '<div class="bb-nlp"><b>Then</b>' + ps.map(function(p){ return "<span>" + esc(p.label) + ": " + money(p.price_pence) + " for " + p.posts + " posts</span>"; }).join("") + "<small>One-off, no subscription.</small></div>" : "") + "</div>";
  $("#bbFt").innerHTML = l.own ? '<a class="btn" href="/host/#edit=' + l.id + '" data-bbclose data-editl="' + l.id + '">' + esc(c[3]) + "</a>"
    : '<button type="button" class="btn" data-bbclose>Done</button><small>Only the listing owner can change it.</small>';
}
// design pass (AGENT 3, 24 Dec 2026): a paid Boost whose listing is not live (AGENT 2's offline hold). Before, the host saw the
// "you can boost it straight away" sheet with prices again. Now: amber "on hold" card, what is kept, two steps, one button.
var OFFWHY = {paused: ["Your listing is paused", "Unpause it in your listing."], pending: ["Book Homes is checking your listing", "Usually within one working day. Nothing to do."],
  rejected: ["Book Homes asked for a few changes", "Make the changes and send it again."], draft: ["Your listing is not live", "Finish it and send it to Book Homes."]};
function offHold(l, r){
  var w = OFFWHY[l.status] || OFFWHY.draft, v = liveOf(r), nm = r.package === "boost90" ? "Boost 3 months" : "Boost 30";
  var ic = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
  $("#bbBd").innerHTML = '<div class="bb-nl bb-off"><div class="bb-hold"><span class="ic">' + ic + "</span><div><h3>Your " + esc(nm) + " is on hold</h3>" +
    "<p>" + esc(w[0]) + ", so its Boost posts are hidden for now. Nothing is lost.</p></div></div>" +
    (v.of ? '<div class="bb-offp"><div><b>' + v.n + " of " + v.of + '</b> posts were live</div><span class="bb-rbar" aria-hidden="true"><i style="width:' + Math.max(v.pct, v.n ? 3 : 0) + '%"></i></span></div>' : "") +
    '<ol class="bb-trk" aria-label="What happens next"><li class="now" aria-current="step"><span class="dot">1</span><div><b>Make your listing live again</b><small>' + esc(w[1]) + "</small></div></li>" +
    '<li><span class="dot">2</span><div><b>Your Boost carries on by itself</b><small>Hidden posts come back and the rest go live at the same pace. You still get every post you paid for.</small></div></li></ol>' +
    '<p class="bb-fine bb-offq">Questions? Email <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a>.</p></div>';
  $("#bbFt").innerHTML = l.own ? '<a class="btn" href="/host/#edit=' + l.id + '" data-bbclose data-editl="' + l.id + '">' + (l.status === "pending" ? "See your listing" : "Open your listing") + "</a>"
    : '<button type="button" class="btn" data-bbclose>Done</button><small>Only the listing owner can change it.</small>';
}
function foot(l, r){
  var f = $("#bbFt");
  if (TAB === "results" && inReview(l, r)){
    f.innerHTML = '<button type="button" class="btn" data-hsubmit="' + esc(r.id) + '">Send to Book Homes</button><small>Or leave them: after 3 days they go to Book Homes by themselves.</small>'; return;
  }
  if (TAB === "results"){
    f.innerHTML = r || lastBoost(l) ? '<button type="button" class="btn" data-bbclose>Done</button>' : '<button type="button" class="btn" data-bbtab="tool">Choose a Boost</button>';
    return;
  }
  if (r){ f.innerHTML = '<button type="button" class="btn" data-bbclose>Done</button><small>Changes save by themselves and shape the next posts.</small>'; return; }
  if (stuck(l)){ f.innerHTML = '<button type="button" class="btn" data-bbclose>Done</button><small>Changes save by themselves. Nothing to pay while Book Homes sorts out this Boost.</small>'; return; }
  if (!l.own){ f.innerHTML = '<button type="button" class="btn" data-bbclose>Done</button><small>Only the listing owner can buy a Boost. Settings you change are saved.</small>'; return; }
  var p = pkg(PKG);
  // design pass (AGENT 3, 19 Dec 2026): while the post writer is off, say so calmly before the click (codes still work).
  var wo = ST.writer_ready === false && !CODE;
  f.innerHTML = (wo ? '<div class="bb-wo" id="bbWo" role="status"><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><span><b>Payments open again soon.</b> Set everything up now: it saves by itself.</span></div>' : "") +
    '<button type="button" class="btn" id="bbBuy">' + (CODE ? "Boost with code" : "Boost for " + money(p.price_pence)) + "</button>" +
    '<div class="bb-buy"><small>' + (p.blurb ? '<span class="bb-bl">' + esc(p.blurb) + ". </span>" : "") + "One-off, no subscription. No ranking promises.</small>" + (CODE ? "" : '<button type="button" class="bb-linkbtn" data-code>Have a code?</button>') + "</div>" +
    '<div class="bb-code"><div class="bb-add"' + (CODE ? "" : " hidden") + '><input type="text" id="bbCode" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code" aria-label="Promo code" value="' + esc(CODE) + '"></div></div>';
}
function pkg(k){ return (ST.packages || []).filter(function(p){ return p.key === k; })[0] || ST.packages[0]; }
function chips(name, list){
  return '<div class="bb-chips" data-chips="' + name + '">' + (list.length ? list.map(function(k, i){
    return '<span class="bb-chip"><span>' + esc(k) + '</span><button type="button" data-rm="' + name + ":" + i + '" aria-label="Remove ' + esc(k) + '">&times;</button></span>'; }).join("") : '<span class="bb-fine">None yet.</span>') + "</div>" +
    '<div class="bb-add"><input type="text" maxlength="80" id="bbIn_' + name + '" placeholder="' + (name === "targets" ? "e.g. family house liverpool" : "e.g. hotel, student") + '" aria-label="Add a keyword"><button type="button" class="btn ghost sm" data-addkw="' + name + '">Add</button></div>';
}
function toolHtml(l, isRunning){
  var s = l.settings, aud = ST.audiences || {}, tones = ST.tones || {};
  var h = "", n = 0;
  var sec = function(title, hint, body){ n++; return '<section class="bb-sec" aria-labelledby="bbS' + n + '"><h3 class="bb-st2" id="bbS' + n + '"><span class="no" aria-hidden="true">' + n + "</span>" + title + (hint ? "<small>" + hint + "</small>" : "") + "</h3>" + body + "</section>"; };
  if (!isRunning) h += sec("Choose your Boost", "", '<div class="bb-pk" role="radiogroup" aria-label="Boost package">' + ST.packages.map(function(p){
    return '<label class="bb-p' + (PKG === p.key ? " on" : "") + '"><input type="radio" name="bbPkg" value="' + p.key + '"' + (PKG === p.key ? " checked" : "") + "><b>" + esc(p.label) +
      (p.save_pence ? '<span class="bb-save">Save ' + money(p.save_pence) + "</span>" : "") + '</b><div class="pr">' + money(p.price_pence) + "</div>" + (p.posts ? '<span class="pp">' + money(Math.round(p.price_pence / p.posts)) + " a post</span>" : "") + "<small>" + esc(p.blurb) + "</small><small>One-off</small></label>"; }).join("") + "</div>");
  // design pass (AGENT 3, 14 Dec 2026): on wide screens keywords sit on the left, guests and More options on the right.
  h += '<div class="bb-tg"><div class="bb-tga">' + sec("What should guests find you for?", "Your keywords, then tap any suggestions you like.",
    '<p class="bb-lbl">Your keywords</p>' + chips("targets", s.targets) +
    '<p class="bb-lbl" style="margin-top:16px">Suggested for this home <span class="bb-pkn" id="bbPkn" aria-live="polite">' + pkn(l) + '</span></p><div id="bbKw">' + kwHtml(l) + "</div>") + '</div><div class="bb-tgb">';
  h += sec("Who is it for?", "Posts are written for these guests.", '<div class="bb-tog">' + Object.keys(aud).map(function(k){ var on = s.audiences.indexOf(k) >= 0;
    return '<label class="' + (on ? "on" : "") + '"><input type="checkbox" data-aud="' + k + '"' + (on ? " checked" : "") + ">" + esc(aud[k]) + "</label>"; }).join("") + "</div>");
  var sum = advSum(s);
  h += '<details class="bb-opt bb-adv" id="bbMore"' + (MORE ? " open" : "") + '><summary><span>More options<small id="bbAdvSum">' + esc(sum) + "</small></span></summary>" +
    '<p class="bb-lbl">Tone</p><div class="bb-tog">' + Object.keys(tones).map(function(k){ var on = s.tone === k;
    return '<label class="' + (on ? "on" : "") + '" title="' + esc(tones[k]) + '"><input type="radio" name="bbTone" value="' + k + '"' + (on ? " checked" : "") + ">" + esc(tones[k].split(",")[0]) + "</label>"; }).join("") + "</div>" +
    '<p class="bb-lbl" style="margin-top:16px">Never write about</p>' + chips("excludes", s.excludes) +
    '<label class="bb-chk"><input type="checkbox" id="bbRevFirst"' + (s.review_first ? " checked" : "") + '><span>Let me check new posts first<small>Each new batch waits for you to read, change or remove posts before Book Homes checks them. If you do nothing for 3 days they go ahead.</small></span></label>' + "</details></div></div>";
  h += '<p class="bb-st" id="bbSaved" aria-live="polite"></p>';
  return h;
}
function pkn(l){ var n = (l.settings.picked || []).length; return n ? n + " ticked" : ""; }
function advSum(s){
  var tones = ST.tones || {}, tn = tones[s.tone] ? tones[s.tone].split(",")[0] : "";
  return [tn ? "Tone: " + tn : "", s.excludes.length ? "Avoid: " + s.excludes.slice(0, 3).join(", ") + (s.excludes.length > 3 ? " +" + (s.excludes.length - 3) : "") : "Nothing excluded", s.review_first ? "You check posts first" : ""].filter(Boolean).join(" · ");
}
function kwHtml(l){
  var r = RES[l.id];
  if (r === "loading") return '<div class="bb-kwl" role="status"><span class="sp" aria-hidden="true"></span>Finding what guests search for. This takes about 30 seconds.</div><div class="bb-sk bb-skp" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>';
  if (!r || r.error){ var ke = r && r.error;
  return '<div class="bb-kwe' + (ke ? " er" : "") + '"' + (ke ? ' role="alert"' : "") + '><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></span>' +
    '<div class="tx"><b>' + (ke ? "No suggestions this time" : "See what guests search for") + "</b><small>" + (ke ? esc(r.error) : "We look at real searches near your home and at your listing, then suggest keywords you can tick. About 30 seconds.") + "</small></div>" +
    '<button type="button" class="btn ghost" data-research>' + (ke ? "Try again" : "Find keywords") + "</button></div>"; }
  var picked = l.settings.picked;
  var mine = (l.settings.targets || []).map(function(k){ return String(k).toLowerCase().trim(); });
  var list = (r.keywords || []).filter(function(k){ return mine.indexOf(String(k.q).toLowerCase().trim()) < 0; }).slice(0, 40);
  var used = (r.sources || []).filter(function(x){ return x.used; }).map(function(x){ return SRCK[x.id] || x.label; });
  var chip = function(k){ var on = picked.indexOf(k.q) >= 0;
    return '<label class="bb-sg' + (on ? " on" : "") + '"><input type="checkbox" data-pick="' + esc(k.q) + '"' + (on ? " checked" : "") + '><span class="bx" aria-hidden="true"></span><span class="tx">' + esc(k.q) + "</span>" + (k.kind === "question" ? '<em>Q&amp;A</em>' : "") + "</label>"; };
  var cut = window.innerWidth < 600 ? 8 : 12; if (list.length - cut < 3) cut = list.length; var first = list.slice(0, cut), rest = list.slice(cut);
  return (list.length ? '<div class="bb-sug">' + first.map(chip).join("") + "</div>" +
      (rest.length ? '<details class="bb-more"><summary>Show ' + rest.length + ' more</summary><div class="bb-sug">' + rest.map(chip).join("") + "</div></details>" : "")
    : '<p class="bb-fine">No suggestions yet.</p>') +
    '<div class="bb-based"><span class="bbl">Based on</span><ul>' + (used.length ? used.map(function(u){ return "<li>" + esc(u) + "</li>"; }).join("") : "<li>Your listing</li>") + '</ul><button type="button" class="bb-linkbtn" data-research="1">Refresh</button></div>';
}
// Short names for the research sources (ids from bh_keywords.ts); unknown ids fall back to the server label.
var SRCK = {autocomplete: "Google suggestions", provider: "Search volumes", trends: "Google Trends", bing: "Bing", search_console: "Your Search Console",
  ai: "AI assistants", site: "Your listing and area", host: "Your keywords", events: "Local events", results: "Your Boost results"};
function promptHtml(l){
  var n = (l.settings.prompt || "").length;
  return '<div class="bb-pg"><div class="bb-pga"><p class="bb-h"><label for="bbPrompt">Tell BookHomes AI what you want</label></p>' +
    '<p class="bb-lead" id="bbPromptHelp">In your own words: who you want to reach and what to mention. Every post follows it where your listing facts back it up.</p>' +
    '<div class="bb-tw"><textarea class="bb-ta" id="bbPrompt" maxlength="1500" aria-describedby="bbPromptHelp" placeholder="e.g. focus on family weekends and mention free parking">' + esc(l.settings.prompt) + "</textarea>" +
    '<div class="ft"><p class="bb-st' + (l.saved_at ? " ok" : "") + '" id="bbSaved" aria-live="polite">' + (l.saved_at ? "Saved." : "Saves by itself.") + '</p><span id="bbCount" aria-hidden="true">' + n + " / 1500</span></div></div>" + '<div class="bb-guard"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>' +
    "<span>BookHomes AI never makes things up and never promises rankings. If something you ask for is not in your listing, it is left out.</span></div>" +
    '</div><div class="bb-pgb"><p class="bb-h bb-idh">Ideas to start from <small>(tap to add, tap again to take out)</small></p><ul class="bb-ideas">' + EXAMPLES.map(function(x, i){
      var on = (l.settings.prompt || "").indexOf(x) >= 0;
      return '<li><button type="button" data-ex="' + i + '" aria-pressed="' + on + '"><span class="pl" aria-hidden="true">' + EXI + '</span><span class="tx">' + esc(x) + '</span><span class="ad" aria-hidden="true">Added</span></button></li>'; }).join("") + "</ul></div></div>" +
    '<details class="bb-opt bb-airb"><summary><span>Improve your Airbnb text<small>Optional. We never log in to or change your Airbnb listing.</small></span></summary>' +
    '<p class="bb-fine" id="bbAirHelp" style="margin-top:0">Paste your Airbnb title and description. BookHomes AI suggests a clearer title and opening, plus what guests often ask, for you to copy. Up to 5 tries a day.</p>' +
    '<textarea class="bb-ta" id="bbAir" maxlength="6000" aria-label="Your Airbnb title and description" aria-describedby="bbAirHelp bbAirN" placeholder="Paste your Airbnb title and description"></textarea>' +
    '<div class="bb-airf"><span id="bbAirN" class="bb-airn">Paste a few sentences or more.</span><button type="button" class="bb-ob br" data-air>Get suggestions</button></div><div id="bbAirOut" class="bb-msg" aria-live="polite"></div></details>';
}

// design pass (AGENT 3, 26 Dec 2026): Airbnb suggestions as copyable cards (title, opening), checklists, calm amber note when off.
var AIRJ = null, AIR_MIN = 80;
var ICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function airCount(){ var t = $("#bbAir"), n = $("#bbAirN"); if (!t || !n) return; var c = t.value.trim().length;
  n.classList.remove("lo"); n.textContent = c ? c + " characters" + (c < AIR_MIN ? ": add a little more" : "") : "Paste a few sentences or more."; }
function airCard(k, label, txt, extra){
  return '<div class="bb-airk"><div class="ah"><b id="bbAirL_' + k + '">' + label + "</b>" + (extra ? "<span>" + extra + "</span>" : "") + "</div>" +
    '<p class="tx" id="bbAirT_' + k + '">' + esc(txt) + '</p><button type="button" class="bb-ob sm bb-cp" data-aircopy="' + k + '" aria-describedby="bbAirL_' + k + '">' +
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg><span>Copy</span></button></div>';
}
function airHtml(j){
  if (j.needs_setup) return '<div class="bb-wo" role="status"><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><span><b>Not open yet.</b> ' + esc(j.message || "") + " Your text stays here, so you can try again later.</span></div>";
  var li = function(a, ic){ return a.map(function(x){ return '<li><span class="ic" aria-hidden="true">' + ic + "</span><span>" + esc(x) + "</span></li>"; }).join(""); };
  return '<div class="bb-air"><p class="bb-vh" role="status">Suggestions ready.</p>' +
    (j.title ? airCard("title", "Suggested title", j.title, String(j.title).length + " characters") : "") +
    (j.summary ? airCard("summary", "Suggested opening", j.summary, "") : "") +
    ((j.tips || []).length ? '<div class="bb-airs"><b>Quick fixes</b><ul class="bb-airl ok">' + li(j.tips, ICK) + "</ul></div>" : "") +
    ((j.missing || []).length ? '<div class="bb-airs"><b>Guests often ask about</b><small>Answer these in your description if they apply.</small><ul class="bb-airl q">' + li(j.missing, "?") + "</ul></div>" : "") +
    '<p class="bb-fine bb-airnote">' + esc(j.note || "Suggestions only: copy what you like into Airbnb yourself.") + "</p></div>";
}
function airCopy(b, k){
  var t = AIRJ && AIRJ[k]; if (!t) return;
  var done = function(ok){ var sp = $("span", b); sp.textContent = ok ? "Copied" : "Select and copy"; b.classList.toggle("ok", ok); setTimeout(function(){ sp.textContent = "Copy"; b.classList.remove("ok"); }, 2200);
    if (!ok){ var p = $("#bbAirT_" + k), r = document.createRange(); if (p){ r.selectNodeContents(p); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function(){ done(true); }, function(){ done(false); }); else done(false);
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
var SRCSUB = {ai: "ChatGPT, Google AI and others"};
var SRC = {google: "Google", bing: "Bing", ai: "AI answers", social: "Social media", bookhomes: "BookHomes", other: "Other sites", direct: "Direct"};
function shortDay(d){ var t = new Date(d + "T12:00:00Z"); return isNaN(t) ? esc(d) : t.getUTCDate() + " " + ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][t.getUTCMonth()]; }
function plural(n, w){ return (+n || 0).toLocaleString("en-GB") + " " + w + (+n === 1 ? "" : "s"); }
// Just back from checkout: a calm confirmation with what happens next (full card when there are no results yet, a slim strip otherwise).
function paidBox(r, full){
  var name = r ? (r.package === "boost90" ? "Boost 3 months" : "Boost 30") : "Boost";
  var tick = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  if (!full) return '<div class="bb-paid sm" role="status"><span class="ic">' + tick + "</span><div><b>Thank you, your " + esc(name) + " is on.</b> New posts go live about one a day after Book Homes checks them.</div></div>";
  return '<div class="bb-paid" role="status"><span class="ic">' + tick + '</span><h3>Your ' + esc(name) + ' is on</h3><p>Thank you, it is confirmed. You can close this screen: everything below happens by itself.</p>' +
    stages(r) +
    '<p class="bb-fine">Want to steer the posts? Add notes in the <button type="button" class="bb-linkbtn" data-bbtab="prompt">Prompt</button> tab at any time.</p></div>';
}
// Boost paused while Book Homes checks it (cost_hold): calm amber card, nothing for the host to do.
function holdBox(sm){
  var ic = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
  return '<div class="bb-hold' + (sm ? " sm" : "") + '" role="status"><span class="ic">' + ic + "</span><div><h3>Your Boost is paused for now</h3>" +
    "<p>Book Homes is checking it before more posts are written. You do not need to do anything" + (sm ? ": posts that are already live stay live." : ".") + "</p>" +
    '<p class="bb-fine">Questions? Email <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a>.</p></div></div>';
}
// Live post about an event that has ended (server: event_ended answers hidden, hidden_from_search). One quiet line, nothing to do.
var CAL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>';
function evtNote(p){
  var n = +p.event_ended || 0; if (!n) return "";
  return '<p class="bb-evt">' + CAL + "<span>" + (p.hidden_from_search ? "The event is over, so this post is out of search results. It stays online for anyone with the link."
    : "The event is over, so " + (n === 1 ? "1 answer about it is" : n + " answers about it are") + " hidden. The rest of the post stays live.") + "</span></p>";
}
// Google Search Console (AGENT 2, 10 Dec 2026: posts[].search, queries, search_range; only once connected).
// design pass (AGENT 3, 10 Dec 2026): one quiet line per live post, one "In Google search" card. "Shown" = impressions, never a ranking.
var GIC = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
var AIC = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11 2.5c.5 3.9 2.6 6 6.5 6.5-3.9.5-6 2.6-6.5 6.5-.5-3.9-2.6-6-6.5-6.5 3.9-.5 6-2.6 6.5-6.5z"/><path d="M18 13.5c.3 2.1 1.4 3.2 3.5 3.5-2.1.3-3.2 1.4-3.5 3.5-.3-2.1-1.4-3.2-3.5-3.5 2.1-.3 3.2-1.4 3.5-3.5z" opacity=".55"/></svg>';
function times(n){ n = +n || 0; return n === 1 ? "once" : n === 2 ? "twice" : n.toLocaleString("en-GB") + " times"; }
function gscNote(p){
  var g = p.search; if (!g) return "";
  var gi = +g.google_impressions || 0, ai = +g.ai_impressions || 0, out = [];
  if (gi) out.push('<span class="g">' + GIC + "Shown in Google " + times(gi) + (+g.google_clicks ? " · " + plural(g.google_clicks, "click") : "") + "</span>");
  if (ai) out.push('<span class="a">' + AIC + "In Google AI answers " + times(ai) + "</span>");
  return out.length ? '<p class="bb-gsn">' + out.join("") + "</p>" : "";
}
function gscCard(j){
  var qs = j.queries || [], rg = j.search_range;
  if (!rg) return qs.length ? '<p class="bb-h">Searches that found your posts</p><div class="bb-qs">' + qs.map(function(q){ return "<span>" + esc(q) + "</span>"; }).join("") + "</div>" : "";
  var lv = (j.posts || []).filter(function(p){ return p.search; }), sum = function(k){ return lv.reduce(function(a, p){ return a + (+p.search[k] || 0); }, 0); };
  var gi = sum("google_impressions"), gc = sum("google_clicks"), ai = sum("ai_impressions"), ac = sum("ai_clicks"), hasAi = lv.some(function(p){ return "ai_impressions" in p.search; });
  var fig = function(ic, lab, n, c){ return '<li><span class="ic">' + ic + '</span><span class="gl">' + lab + "</span><b>" + (+n || 0).toLocaleString("en-GB") + '</b><small>' + (n ? "times shown" + (c ? " · " + plural(c, "click") : "") : "Not shown yet") + "</small></li>"; };
  return '<section class="bb-gsc" aria-labelledby="bbGscT"><div class="gh"><p class="bb-h" id="bbGscT">In Google search</p><span>' + esc(shortDay(rg.start) + " to " + shortDay(rg.end)) + "</span></div>" +
    '<ul class="fg">' + fig(GIC, "Search results", gi, gc) + (hasAi ? fig(AIC, "AI Overviews and AI Mode", ai, ac) : "") + "</ul>" +
    (qs.length ? '<p class="sub">Searches that showed your posts</p><div class="bb-qs">' + qs.map(function(q){ return "<span>" + esc(q) + "</span>"; }).join("") + "</div>" : "") +
    '<p class="bb-fine">From Google Search Console, a few days behind. Shown means your post appeared on a Google page, not that someone opened it.</p></section>';
}
// Host pause of new posts (drip control, AGENT 2, 7 Dec 2026; AGENT 3: restyle freely, classes .bb-pause).
function shortDate(iso){ var t = new Date(iso); return isNaN(t) ? "" : t.getUTCDate() + " " + ["January","February","March","April","May","June","July","August","September","October","November","December"][t.getUTCMonth()]; }
var PASK = "";  // order id whose "Pause new posts?" question is open (inline, replaces a browser confirm)
var PICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
function pauseBox(r){
  if (!r.drip_start && !r.paused_at) return "";
  if (r.paused_at) return '<div class="bb-pause" role="status"><p>Posts already live stay live. When you resume, you still get all ' + (+r.posts || 0) + " at the same pace." +
    (r.pause_ends_at ? " If you do nothing, new posts start again on <b>" + esc(shortDate(r.pause_ends_at)) + "</b>." : "") + '</p><button type="button" class="bb-ob sm br" data-bbpause="' + esc(r.id) + '" data-on="0">Resume new posts</button></div>';
  if (!(+r.pause_days_left > 0)) return "";
  if (PASK === r.id) return '<div class="bb-pause ask" role="group" aria-labelledby="bbPzQ"><p id="bbPzQ"><b>Pause new posts?</b> Posts already live stay live. You can resume at any time, for up to ' + plural(r.pause_days_left, "day") + ".</p>" +
    '<div class="ac"><button type="button" class="bb-ob sm" data-bbpask="">Keep going</button><button type="button" class="bb-ob sm pr" data-bbpause="' + esc(r.id) + '" data-on="1">Pause</button></div></div>';
  return '<div class="bb-pause"><p>Fully booked or having work done? Pause new posts and pick up where you left off.</p><button type="button" class="bb-ob sm" data-bbpask="' + esc(r.id) + '">' + PICON + "Pause new posts</button></div>";
}
// design pass (AGENT 3, 21 Dec 2026): Results before a first Boost. Instead of a lone "No results yet", show what this tab will
// track (four plain-English measures, an empty chart frame) and the two prices. No numbers, nothing promised.
function whatYouSee(){
  var sv = function(d){ return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var M = [["Views", "How often guests open your posts.", sv('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')],
    ["Clicks to listing", "Taps from a post through to your listing.", sv('<path d="M9 4v11l3-3 2.5 5 2-1-2.5-5H18z"/>')],
    ["Enquiries", "Messages that started on a post.", sv('<path d="M4 5h16v11H9l-5 4z"/>')],
    ["Bookings", "Stays booked after reading a post.", sv('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M8.5 13.5l2.5 2.5 4.5-4.5"/>')]];
  var ps = (ST && ST.packages) || [], hs = [40, 55, 35, 60, 45, 50, 38, 58, 42, 52, 36, 48];
  return '<div class="bb-wys"><p class="k">Results</p><h3>What you will see here</h3><p class="ld">Once your posts go live, this tab shows how guests find your home, day by day and post by post, for the last 30 days.</p>' +
    '<ul class="ms">' + M.map(function(m){ return '<li><span class="ic">' + m[2] + "</span><b>" + m[0] + "</b><small>" + m[1] + "</small></li>"; }).join("") + "</ul>" +
    '<div class="gh" aria-hidden="true"><div class="bars">' + hs.map(function(h){ return '<i style="height:' + h + '%"></i>'; }).join("") + "</div><span>Your views per day appear here</span></div>" +
    '<p class="also">Also: which sites sent the views (Google, AI answers and others) and the searches that showed your posts.</p>' +
    (ps.length ? '<p class="pr">' + ps.map(function(p){ return "<span><b>" + esc(p.label) + "</b> " + money(p.price_pence) + " for " + (+p.posts) + " posts</span>"; }).join("") + "<small>One-off, no subscription. Rankings are not guaranteed.</small></p>" : "") + "</div>";
}
function resultsHtml(l, j){
  var t = j.totals || {}, days = j.days || [], ps = j.posts || [], r = running(l), fz = stuck(l);
  var h = "";
  if (!ps.length && !(+t.views > 0)){
    if (JUST_PAID) return paidBox(r, true);
    if (r && r.status === "cost_hold") return holdBox();
    if (fz) return failBox(fz);
    return r ? '<div class="bb-empty bb-way"><div class="ic">' + IC.clock + "</div><h3>Your first posts are on the way</h3><p>" + esc(r.paused_at ? "New posts are paused by you. Resume them below when you are ready." : "Nothing to do for now. Results show here once posts are live.") + "</p>" + stages(r) + "</div>" + (l.own !== false ? pauseBox(r) : "")
      : lastBoost(l) ? emptyBox("chart", "No results yet", "Once your Boost posts are live you will see views, clicks to your listing and enquiries here, post by post.") : whatYouSee();
  }
  if (JUST_PAID) h += paidBox(r, false);
  if (r && r.status === "cost_hold") h += holdBox(true);
  if (fz) h += failBox(fz, true);
  var inRv = inReview(l, r), drafts = inRv ? ps.filter(function(p){ return p.status === "draft"; }) : [];
  if (inRv) ps = ps.filter(function(p){ return p.status !== "draft"; });
  // While new posts wait for the host and nothing is live yet, show only the review card (no rows of zeros).
  var stats = !inRv || +t.views > 0 || ps.some(function(p){ return p.status === "published"; });
  if (r && r.posts && (!inRv || +r.live > 0)){
    var live = Math.min(+r.live || 0, r.posts);
    h += '<div class="bb-prog' + (r.paused_at ? " pz" : "") + '"><div class="bb-ph"><b>' + live + " of " + r.posts + " posts live" + "</b><span>" + (r.paused_at ? PICON : "") + esc(stLabel(r)) + '</span></div><div class="bb-bar" role="progressbar" aria-label="Posts live" aria-valuemin="0" aria-valuemax="' + r.posts + '" aria-valuenow="' + live + '"><i style="width:' + Math.round(100 * live / r.posts) + '%"></i></div>' +
      (l.own !== false ? pauseBox(r) : "") + "</div>";
  } else if (r && l.own !== false && !inRv) h += pauseBox(r);
  if (inRv) h += reviewHtml(drafts);
  // design pass (AGENT 3, 18 Dec 2026): while new posts wait for the host, pausing is a side option, so it sits under the list in its own quiet card.
  if (inRv && r && l.own !== false && !(r.posts && +r.live > 0)){ var pz = pauseBox(r); if (pz) h += '<div class="bb-solo">' + pz + "</div>"; }
  if (!stats) return h;
  var v = +t.views || 0, c = +t.clicks || 0;
  var tiles = [["Views", v, ""], ["Clicks to listing", c, v && c ? Math.round(100 * c / v) + "% of views" : ""], ["Enquiries", +t.enquiries || 0, ""], ["Bookings", +t.bookings || 0, ""]];
  // Against the 30 days before (server label, plain words; absent when both periods are 0).
  var chg = j.change || {}, ck = ["views", "clicks", "enquiries", "bookings"];
  tiles.forEach(function(x, i){ var o = chg[ck[i]]; if (o && o.label) x[3] = o; });
  var trend = function(o){  // short chip for the eye, full server label for screen readers
    var p = typeof o.pct === "number" ? o.pct : null, cls = p == null ? "" : p > 0 ? " up" : p < 0 ? " dn" : "";
    var t = p == null ? (+o.prev || 0 ? (+o.prev) + " before" : "Up from 0") : p === 0 ? "Same" : (p > 0 ? "\u2191 " : "\u2193 ") + Math.abs(p) + "%";
    return '<small class="bb-chg' + cls + '" title="' + esc(o.label) + '"><span aria-hidden="true">' + esc(t) + '</span><span class="bb-vh">' + esc(o.label) + "</span></small>"; };
  var anyChg = tiles.some(function(x){ return x[3]; });
  h += '<p class="bb-sum">' + (v ? "In the last " + (days.length || 30) + " days your posts were seen <b>" + plural(v, "time") + "</b> and sent <b>" + plural(c, "click") + "</b> to your listing." : "No views yet. Live posts usually take a few days to be found.") + "</p>";
  h += '<div class="bb-tiles2">' + tiles.map(function(x, i){ return "<div" + (i === 1 ? ' class="key"' : "") + "><span>" + x[0] + "</span><b>" + x[1].toLocaleString("en-GB") + "</b>" + (x[2] ? "<small>" + x[2] + "</small>" : "") + (x[3] ? trend(x[3]) : "") + "</div>"; }).join("") + "</div>" + (anyChg ? '<p class="bb-cmp">Compared with the 30 days before.</p>' : "");
  var max = Math.max(1, Math.max.apply(null, days.map(function(d){ return +d.views || 0; }).concat([0])));
  max = max < 10 ? 10 : max;  // small numbers stay small bars (1 view is not a full-height bar)
  // Mark the day the Boost started (paid) when it falls inside the chart, so hosts see before and after.
  var lb = r || lastBoost(l), sd = lb && lb.paid_at ? String(lb.paid_at).slice(0, 10) : "", si = -1;
  days.forEach(function(d, i){ if (d.day === sd) si = i; });
  var mark = si > 0 ? '<div class="bb-mk' + (si > days.length * 0.6 ? " rt" : "") + '" aria-hidden="true" style="left:' + (100 * (si + 0.5) / days.length).toFixed(2) + '%"><span>Boost started</span></div>' : "";
  var best = days.reduce(function(a, d){ return (+d.views || 0) > (+a.views || 0) ? d : a; }, days[0] || {});
  var chH = '<div class="bb-cc"><div class="t"><b>Views per day</b><div class="bb-key"><span><i style="background:#b9d3c4"></i>Views</span><span><i style="background:var(--brand,#1f4d3a)"></i>Clicks to listing</span></div></div>' +
    '<div class="bb-ch" role="img" aria-label="' + esc("Last " + days.length + " days: " + v + " views and " + c + " clicks to your listing." + (best.day && best.views ? " Best day " + shortDay(best.day) + " with " + best.views + " views." : "") + (si > 0 ? " Boost started " + shortDay(sd) + "." : "")) + '">' +
    '<div class="mx" aria-hidden="true"><span>' + max + "</span></div>" + (max >= 4 ? '<div class="md" aria-hidden="true"><span>' + Math.round(max / 2) + "</span></div>" : "") + mark +
    days.map(function(d){ var vv = +d.views || 0, cc = Math.min(+d.clicks || 0, vv);
      return '<i' + (vv && 100 * vv / max < 3 ? ' class="lo"' : "") + ' title="' + esc(shortDay(d.day) + ": " + vv + " views, " + cc + " clicks") + '"><u style="height:' + (100 * (vv - cc) / max).toFixed(1) + '%"></u><s style="height:' + (100 * cc / max).toFixed(1) + '%"></s></i>'; }).join("") +
    "</div>" + (days.length ? '<div class="bb-ax" aria-hidden="true"><span>' + shortDay(days[0].day) + "</span>" + (days.length > 6 ? "<span>" + shortDay(days[Math.floor((days.length - 1) / 2)].day) + "</span>" : "") + "<span>" + shortDay(days[days.length - 1].day) + "</span></div>" : "") + "</div>";
  var srcH = "";
  var srcs = j.sources || [], stot = srcs.reduce(function(a, s){ return a + (+s.n || 0); }, 0);
  if (srcs.length && stot){
    // design pass (AGENT 3, 5 Dec 2026): one share bar plus a legend with figures, instead of a bar per source.
    var SC = ["var(--brand,#1f4d3a)", "#5f9a7f", "#a9cbb8", "#e3a35a", "#c9c9c9"], ss = srcs.slice().sort(function(a, b){ return b.n - a.n; });
    var col = function(i){ return SC[Math.min(i, SC.length - 1)]; };
    var pcs = ss.map(function(s){ return Math.round(100 * (+s.n || 0) / stot); });
    srcH = '<p class="bb-h">Where views came from</p><div class="bb-src3"><div class="bb-shr" role="img" aria-label="' + esc(ss.map(function(s, i){ return (SRC[s.source] || s.source) + " " + pcs[i] + "%"; }).join(", ")) + '">' +
      ss.map(function(s, i){ return '<i style="flex:' + (+s.n || 0) + " 1 0;background:" + col(i) + '"></i>'; }).join("") + '</div><ul>' + ss.map(function(s, i){
      var n = +s.n || 0, sc = +s.clicks || 0, se = +s.enquiries || 0, sub = [sc ? plural(sc, "click") : "", se ? plural(se, "enquiry").replace("enquirys", "enquiries") : ""].filter(Boolean).join(" · ");
      return '<li><i class="dt" style="background:' + col(i) + '" aria-hidden="true"></i><span class="nm">' + esc(SRC[s.source] || s.source) + (SRCSUB[s.source] ? "<small>" + SRCSUB[s.source] + "</small>" : "") + '</span><span class="fg"><b>' + plural(n, "view") + '</b><em>' + pcs[i] + "%</em>" + (sub ? "<small>" + sub + "</small>" : "") + "</span></li>"; }).join("") + "</ul></div>";
  }
  // design pass (AGENT 3, 20 Dec 2026): the day chart and where views came from sit side by side on wide screens (one overview),
  // stacked on phones, before the post list. Same figures as before.
  h += '<div class="bb-ov' + (srcH ? " two" : "") + '"><div class="bb-ova">' + chH + '</div>' + (srcH ? '<div class="bb-ovs">' + srcH + "</div>" : "") + "</div>";
  if (ps.length){
    var pmax = Math.max(1, Math.max.apply(null, ps.map(function(p){ return +p.views || 0; })));
    var row = function(p, i){
      var on = p.status === "published", st = on || p.status === "queued" ? "" : p.status === "unpublished" ? "Taken down" : "Being checked";
      var meta = [plural(+p.views || 0, "view"), plural(+p.clicks || 0, "click"), plural(+p.enquiries || 0, "enquiry").replace("enquirys", "enquiries")];
      if (+p.bookings) meta.push(plural(+p.bookings, "booking"));
      var rm = on || p.status === "queued" || p.status === "draft" ? '<button type="button" class="bb-rm" data-rmpost="' + p.id + '" aria-label="' + esc("Remove post: " + p.title) + '">Remove</button>' : "";
      if (on) return '<li class="lv"><span class="rk" aria-hidden="true">' + (i + 1) + '</span><div class="w"><div class="tt">' + (p.url ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">' + esc(p.title) + "</a>" : '<span class="nm">' + esc(p.title) + "</span>") +
        (st ? '<span class="bb-pill">' + st + "</span>" : "") + '</div><div class="mt"><span>' + meta.join(" · ") + "</span>" + rm + "</div>" +
        '<div class="bb-bar" aria-hidden="true"><i style="width:' + Math.round(100 * (+p.views || 0) / pmax) + '%"></i></div>' + gscNote(p) + evtNote(p) + '<div class="bb-pvw" id="bbPv_' + p.id + '"></div></div></li>';
      return '<li' + (on ? "" : ' class="soon"') + '><div class="tt"><div>' + (p.url ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">' + esc(p.title) + "</a>" : '<span class="nm">' + esc(p.title) + "</span>") +
        (st ? '<span class="bb-pill">' + st + "</span>" : "") + "</div>" + (on ? rm : "") + "</div>" +
        (on ? '<div class="mt">' + meta.join(" · ") + "</div>"
            : '<div class="ac"><button type="button" class="bb-ob sm" data-pvpost="' + p.id + '" data-lbl="Read post" aria-expanded="false" aria-label="' + esc("Read post: " + p.title) + '">Read post</button>' + rm + "</div>") +
        '<div class="bb-pvw" id="bbPv_' + p.id + '"></div>' + (on ? '<div class="bb-bar" aria-hidden="true"><i style="width:' + Math.round(100 * (+p.views || 0) / pmax) + '%"></i></div>' : "") + "</li>"; };
    var lv = ps.filter(function(p){ return p.status === "published"; }).sort(function(a, b){ return (+b.views || 0) - (+a.views || 0); }), sn = ps.filter(function(p){ return p.status !== "published"; });
    if (lv.length) h += '<p class="bb-h">' + (inRv ? "Already live" : "Live posts") + ' <span class="bb-n">' + lv.length + '</span>' + (lv.length > 1 ? "<small>Most viewed first.</small>" : "") + '</p><ul class="bb-pl bb-plv">' + lv.slice(0, 5).map(row).join("") + "</ul>" +
      (lv.length > 5 ? '<details class="bb-more bb-mlv"><summary>Show all ' + lv.length + ' live posts</summary><ul class="bb-pl bb-plv">' + lv.slice(5).map(function(p, i){ return row(p, i + 5); }).join("") + "</ul></details>" : "");
    if (sn.length) h += '<p class="bb-h">Going live soon <span class="bb-n">' + sn.length + '</span><small>' + (fz ? "Waiting until Book Homes restarts this Boost." : "About one a day, after Book Homes checks them.") + '</small></p><ul class="bb-pl bb-pls">' + sn.map(row).join("") + "</ul>";
  }
  h += gscCard(j);
  var fine = [j.note || "", (j.queries || []).length || j.search_range ? "" : (j.queries_note || "")].filter(Boolean);
  h += '<div class="bb-fin">' + (fine.length ? '<details class="bb-abt"><summary>How we count</summary>' + fine.map(function(x){ return '<p class="bb-fine">' + esc(x) + "</p>"; }).join("") + "</details>" : "<span></span>") +
    '<button type="button" class="bb-dl" data-csv="1"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Download CSV</button></div>';
  return h;
}
// CSV of the Results tab: one row per post, then one row per day (no personal data: counts only).
function resultsCsv(j){
  var q = function(v){ v = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var rows = [["Post", "Status", "Live since", "URL", "Views", "Clicks to listing", "Enquiries", "Bookings"]];
  (j.posts || []).forEach(function(p){ rows.push([p.title, p.status, p.published_at ? String(p.published_at).slice(0, 10) : "", p.url ? location.origin + p.url : "", p.views, p.clicks, p.enquiries, p.bookings]); });
  rows.push([]); rows.push(["Day", "", "", "", "Views", "Clicks to listing", "Enquiries", "Bookings"]);
  (j.days || []).forEach(function(d){ rows.push([d.day, "", "", "", d.views, d.clicks, d.enquiries || 0, d.bookings || 0]); });
  if ((j.sources || []).length){ rows.push([]); rows.push(["Source", "", "", "", "Views", "Clicks to listing", "Enquiries", "Bookings"]);
    j.sources.forEach(function(s){ rows.push([SRC[s.source] || s.source, "", "", "", s.n || 0, s.clicks || 0, s.enquiries || 0, s.bookings || 0]); }); }
  var pv = j.previous; if (pv){ rows.push([]); rows.push(["The 30 days before", "", "", "", pv.views || 0, pv.clicks || 0, pv.enquiries || 0, pv.bookings || 0]); }
  return rows.map(function(r){ return r.map(q).join(","); }).join("\r\n");
}

/* ---------------- post preview (read before it goes live; edit while "check posts first" is waiting for the host) ---------------- */
var PV = {}, READ = {};  // READ: posts opened in this visit (only drives the "x of y read" counter; sending never needs it)
function inReview(l, r){ return !!(r && r.status === "host_review" && l.own !== false); }
var EYE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
function reviewHtml(ds){
  var n = ds.length, rd = ds.filter(function(p){ return READ[p.id]; }).length;
  // design pass (AGENT 3, 18 Dec 2026): one header card with the read counter inside it, numbered rows that turn into a tick once read.
  return '<section class="bb-rv v2" aria-labelledby="bbRvT"><div class="rvh"><span class="ic">' + EYE + '</span><div class="rvt"><h3 id="bbRvT">Check your new posts</h3>' +
    "<p>Read each one and change or remove anything you like. Then send them to Book Homes, who checks them before anything goes live.</p>" +
    (n ? '<div class="cnt"><div class="bb-bar" aria-hidden="true"><i id="bbRvB" style="width:' + Math.round(100 * rd / n) + '%"></i></div><span id="bbRvN">' + rd + " of " + n + " read</span></div>" : "") + "</div></div>" +
    (n ? '<ol class="bb-rvl">' + ds.map(function(p, i){
        return '<li id="bbRow_' + p.id + '"' + (READ[p.id] ? ' class="rd"' : "") + '><span class="no" aria-hidden="true">' + (i + 1) + '</span><div class="tt"><span class="nm">' + esc(p.title) + "</span>" + readPill(p.id) + "</div>" +
          '<div class="ac"><button type="button" class="bb-ob sm" data-pvpost="' + p.id + '" data-lbl="Read and edit" aria-expanded="false" aria-label="' + esc("Read and edit: " + p.title) + '">Read and edit</button>' +
          '<button type="button" class="bb-rm" data-rmpost="' + p.id + '" aria-label="' + esc("Remove post: " + p.title) + '">Remove post</button></div>' +
          '<div class="bb-pvw" id="bbPv_' + p.id + '"></div></li>'; }).join("") + "</ol>"
      : '<p class="bb-fine">No posts in this batch.</p>') + "</section>";
}
function readPill(id){ return '<span class="bb-pill' + (READ[id] ? " live" : "") + '">' + (READ[id] ? "Read" : "Not read yet") + "</span>"; }
function markRead(id){
  if (READ[id]) return; READ[id] = true;
  var row = $("#bbRow_" + id), pill = row && $(".bb-pill", row); if (pill) pill.outerHTML = readPill(id); if (row) row.classList.add("rd");
  var rows = $$(".bb-rvl>li"), rd = rows.filter(function(x){ return READ[+x.id.slice(6)]; }).length, n = $("#bbRvN"), bar = $("#bbRvB");
  if (n) n.textContent = rd + " of " + rows.length + " read"; if (bar) bar.style.width = Math.round(100 * rd / (rows.length || 1)) + "%";
}
function pvHtml(j){
  var ed = j.editable;
  return (j.post.intro ? '<p class="in">' + esc(j.post.intro) + "</p>" : "") + j.items.map(function(it){
    return '<div class="qa' + (it.removed ? " off" : "") + '" id="bbQa_' + it.id + '"><p class="q">' + esc(it.question) + (it.removed ? '<span class="tag">Removed</span>' : it.edited ? '<span class="tag">Edited by you</span>' : "") + '</p><p class="a">' + esc(it.answer) + "</p>" +
      (ed ? '<div class="ac">' + (it.removed ? "" : '<button type="button" class="bb-ob sm" data-pvact="edit:' + it.id + ":" + j.post.id + '" aria-label="' + esc("Edit answer: " + it.question) + '">Edit</button>') +
        '<button type="button" class="bb-ob sm" data-pvact="' + (it.removed ? "restore" : "remove") + ":" + it.id + ":" + j.post.id + '" aria-label="' + esc((it.removed ? "Put back: " : "Remove answer: ") + it.question) + '">' + (it.removed ? "Put back" : "Remove answer") + "</button></div>" : "") + "</div>"; }).join("") +
    '<p class="bb-fine">' + (ed ? "Only write what is true about your home and area: answers that are not backed by your listing details cannot be saved."
      : j.order_status === "host_review" ? "" : "Book Homes checks every post before it goes live.") + "</p>";
}
function togglePreview(id, btn){
  var box = $("#bbPv_" + id); if (!box) return;
  var lbl = btn.getAttribute("data-lbl") || "Read";
  if (box.innerHTML){ box.innerHTML = ""; btn.setAttribute("aria-expanded", "false"); btn.textContent = lbl; return; }
  btn.setAttribute("aria-expanded", "true"); btn.textContent = "Hide post"; markRead(id);
  box.innerHTML = '<div class="bb-pv" aria-busy="true"><p class="bb-fine" role="status">Opening the post...</p></div>';
  api({action: "boost_preview", page_id: id}).then(function(j){ PV[id] = j; box.innerHTML = '<div class="bb-pv">' + pvHtml(j) + "</div>"; },
    function(e){ box.innerHTML = '<div class="msg err">' + esc(e.message) + "</div>"; });
}
function redrawPreview(id){ var box = $("#bbPv_" + id); if (box && PV[id]) box.innerHTML = '<div class="bb-pv">' + pvHtml(PV[id]) + "</div>"; }
function previewAction(l, b, act){
  var p = act.split(":"), kind = p[0], item = +p[1], page = +p[2], j = PV[page]; if (!j) return;
  var it = j.items.filter(function(x){ return x.id === item; })[0]; if (!it) return;
  if (kind === "edit"){
    var qa = $("#bbQa_" + item); if (!qa) return;
    qa.innerHTML = '<label class="bb-lbl" for="bbEq_' + item + '">Question</label><input id="bbEq_' + item + '" maxlength="190" value="' + esc(it.question) + '">' +
      '<label class="bb-lbl" for="bbEa_' + item + '">Answer</label><textarea id="bbEa_' + item + '" maxlength="1900">' + esc(it.answer) + "</textarea>" +
      '<div class="ac"><button type="button" class="btn sm" data-pvact="save:' + item + ":" + page + '">Save answer</button><button type="button" class="bb-ob sm" data-pvact="cancel:' + item + ":" + page + '">Cancel</button></div>';
    $("#bbEa_" + item).focus(); return;
  }
  if (kind === "cancel"){ redrawPreview(page); return; }
  b.disabled = true;
  var q = kind === "save" ? {action: "host_edit_item", item_id: item, question: $("#bbEq_" + item).value, answer: $("#bbEa_" + item).value}
    : {action: "host_remove_item", item_id: item, removed: kind === "remove"};
  api(q).then(function(){
    if (kind === "save"){ it.question = q.question.trim(); it.answer = q.answer.trim(); it.edited = true; } else it.removed = kind === "remove";
    redrawPreview(page);
  }, function(e){ b.disabled = false; var qa = $("#bbQa_" + item); if (!qa) return; var old = $(".msg", qa); if (old) old.remove();
    qa.insertAdjacentHTML("beforeend", '<div class="msg err" role="alert">' + esc(e.message) + "</div>"); });
}

/* Remove a post: one inline question under the post's buttons (replaces confirm()). */
function rmAsk(b, id){
  $$(".bb-rmq").forEach(function(x){ var li = x.closest("li"), ob = li && $("[data-rmpost]", li); x.remove(); if (ob) ob.hidden = false; });
  var li = b.closest("li"), at = b.closest(".mt,.ac,.tt") || li; if (!at) return;
  var live = li && li.classList.contains("lv");
  at.insertAdjacentHTML("afterend", '<div class="bb-rmq" role="group" aria-labelledby="bbRmQ_' + esc(id) + '"><p id="bbRmQ_' + esc(id) + '"><b>Remove this post?</b> ' +
    (live ? "It comes down with the next site update." : "It will not go live.") + '</p>' +
    '<div class="ac"><button type="button" class="bb-ob sm" data-rmno="1">Keep it</button><button type="button" class="bb-ob sm dg" data-rmyes="' + esc(id) + '">Remove post</button></div></div>');
  b.hidden = true;
  var y = $('[data-rmyes="' + id + '"]', li || document); if (y) y.focus();
}

/* ---------------- events ---------------- */
function addKw(name){
  var l = L(CUR), i = $("#bbIn_" + name); if (!l || !i) return;
  var v = i.value.trim().toLowerCase().replace(/[\u2013\u2014]/g, "-"); if (!v) return;
  if (l.settings[name].indexOf(v) < 0) l.settings[name].push(v);
  i.value = ""; redrawTool(); saveSoon(); var j = $("#bbIn_" + name); if (j) j.focus();
}
function redrawTool(){ var l = L(CUR); if (!l || TAB !== "tool") return; var mo = $("#bbMore"); if (mo) MORE = mo.open; var y = $("#bbBd").scrollTop; var r = running(l) || stuck(l), rs = $("#bbBd").querySelector(".bb-run"); $("#bbBd").innerHTML = (r && rs ? rs.outerHTML : "") + toolHtml(l, !!r); $("#bbBd").scrollTop = y; }
function onKey(e){ if (e.key === "Enter" && e.target.id && /^bbIn_/.test(e.target.id)){ e.preventDefault(); addKw(e.target.id.slice(5)); } if (e.key === "Escape") close(); }
function onInput(e){
  var l = L(CUR); if (!l) return;
  if (e.target.id === "bbAir"){ airCount(); return; }
  if (e.target.id === "bbPrompt"){ l.settings.prompt = e.target.value; var bc = $("#bbCount"); if (bc) bc.textContent = e.target.value.length + " / 1500"; exSync(); saveSoon(); }
  if (e.target.id === "bbCode"){ CODE = e.target.value.trim().toUpperCase().slice(0, 40); var bb = $("#bbBuy"), pp = pkg(PKG); if (bb && !bb.disabled) bb.textContent = CODE ? "Boost with code" : "Boost for " + money(pp.price_pence); }
}
function onChange(e){
  var t = e.target, l = L(CUR);
  if (t.id === "bbL"){ flush(); JUST_PAID = false; CUR = +t.value; var n = L(CUR); TAB = n && (running(n) || lastBoost(n)) ? "results" : "tool"; history.replaceState(null, "", "#boost=" + CUR); draw(); return; }
  if (t.id === "bbAll"){ flush(); ALL = t.checked; load(true).then(function(){ if (!L(CUR)) CUR = ST.listings[0] && ST.listings[0].id; draw(); }); return; }
  if (!l) return;
  if (t.name === "bbPkg"){ PKG = t.value; $$(".bb-p").forEach(function(x){ x.classList.toggle("on", !!$("input:checked", x)); }); foot(l, running(l)); return; }
  if (t.name === "bbTone"){ l.settings.tone = t.value; $$('[name="bbTone"]').forEach(function(x){ x.parentNode.classList.toggle("on", x.checked); }); var as = $("#bbAdvSum"); if (as) as.textContent = advSum(l.settings); saveSoon(); return; }
  if (t.id === "bbRevFirst"){ l.settings.review_first = t.checked; var rs = $("#bbAdvSum"); if (rs) rs.textContent = advSum(l.settings); saveSoon(); return; }
  if (t.hasAttribute("data-aud")){ var k = t.getAttribute("data-aud"), a = l.settings.audiences, i = a.indexOf(k); if (t.checked && i < 0) a.push(k); if (!t.checked && i >= 0) a.splice(i, 1); t.parentNode.classList.toggle("on", t.checked); saveSoon(); return; }
  if (t.hasAttribute("data-pick")){ var q = t.getAttribute("data-pick"), p = l.settings.picked, j = p.indexOf(q); if (t.checked && j < 0) p.push(q); if (!t.checked && j >= 0) p.splice(j, 1); if (t.parentNode.classList.contains("bb-sg")) t.parentNode.classList.toggle("on", t.checked); var pn = $("#bbPkn"); if (pn) pn.textContent = pkn(l); saveSoon(); }
}
function onClick(e){
  var m = $("#bbM");
  var ed = e.target.closest("[data-editl]");
  if (ed && !API){ var eb = document.querySelector('#lcards [data-edit="' + ed.getAttribute("data-editl") + '"]'); close(); if (eb){ e.preventDefault(); eb.click(); } return; }
  if (e.target.closest("[data-newlisting]")){ close(); var nb = $("#newListing"); if (nb){ e.preventDefault(); nb.click(); } return; }
  if (e.target === m || e.target.closest("[data-bbclose]")){ close(); return; }  // links still navigate after closing
  var b = e.target.closest("button"); if (!b) return;
  var l = L(CUR);
  var tab = b.getAttribute("data-bbtab"); if (tab){ flush(); TAB = tab; if (tab !== "results") JUST_PAID = false; draw(); return; }
  if (!l) return;
  var add = b.getAttribute("data-addkw"); if (add) return addKw(add);
  var rm = b.getAttribute("data-rm"); if (rm){ var p = rm.split(":"); l.settings[p[0]].splice(+p[1], 1); redrawTool(); saveSoon(); return; }
  if (b.hasAttribute("data-research")){ flush(); research(l, b.getAttribute("data-research") === "1"); return; }
  // design pass (AGENT 3, 27 Dec 2026): an idea is a toggle. Tap adds it once, tap again takes it out; never past the 1500 limit.
  var ex = b.getAttribute("data-ex"); if (ex != null){ var ta = $("#bbPrompt"); var v = EXAMPLES[+ex], cur = ta.value;
    if (cur.indexOf(v) >= 0) cur = cur.split(v).join(" ").replace(/[ \t]{2,}/g, " ").replace(/^\s+|\s+$/g, "");
    else if ((cur.trim() ? cur.trim().length + 1 : 0) + v.length <= 1500) cur = cur.trim() ? cur.trim() + " " + v : v;
    else { var st0 = $("#bbSaved"); if (st0){ st0.className = "bb-st"; st0.textContent = "No room for this idea: the box holds up to 1500 characters."; } return; }
    ta.value = cur; l.settings.prompt = cur; var bc2 = $("#bbCount"); if (bc2) bc2.textContent = cur.length + " / 1500"; exSync(); saveSoon(); return; }
  if (b.hasAttribute("data-air")){
    var ta0 = $("#bbAir"), tx = (ta0 || {}).value || "", out = $("#bbAirOut");
    if (tx.trim().length < AIR_MIN){ var an = $("#bbAirN"); if (an){ an.textContent = "Paste your title and full description first (a few sentences)."; an.classList.add("lo"); } if (ta0) ta0.focus(); return; }
    b.disabled = true; b.textContent = "Reading your text..."; AIRJ = null;
    out.innerHTML = '<div class="bb-sk bb-airsk" aria-busy="true"><span class="bb-vh" role="status">Reading your text</span><i class="s"></i><i class="b"></i><i></i><i class="s"></i></div>';
    api({action: "boost_airbnb", listing_id: l.id, text: tx}).then(function(j){
      b.disabled = false; b.textContent = j.needs_setup ? "Get suggestions" : "Try again"; if (!j.needs_setup) AIRJ = j; out.innerHTML = airHtml(j);
    }, function(e2){ b.disabled = false; b.textContent = "Get suggestions"; out.innerHTML = '<div class="msg err" role="alert">' + esc(e2.message) + "</div>"; });
    return;
  }
  var ac = b.getAttribute("data-aircopy"); if (ac){ airCopy(b, ac); return; }
  if (b.hasAttribute("data-csv")){ var rj = RESULTS[l.id]; if (!rj) return;
    var blob = new Blob(["\ufeff" + resultsCsv(rj)], {type: "text/csv;charset=utf-8"}), a2 = document.createElement("a");
    a2.href = URL.createObjectURL(blob); a2.download = "boost-results-" + (rj.listing && rj.listing.slug || l.id) + "-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a2); a2.click(); setTimeout(function(){ URL.revokeObjectURL(a2.href); a2.remove(); }, 1000); return; }
  var pv = b.getAttribute("data-pvpost"); if (pv){ togglePreview(+pv, b); return; }
  var pa = b.getAttribute("data-pvact"); if (pa){ previewAction(l, b, pa); return; }
  var hs = b.getAttribute("data-hsubmit");
  if (hs){ b.disabled = true; b.textContent = "Sending...";
    api({action: "host_submit", order_id: hs}).then(function(){ load(true).then(function(){ draw(); }); },
      function(e5){ b.disabled = false; b.textContent = "Send to Book Homes"; var o5 = $("#bbFt .msg.err"); if (o5) o5.remove();
        $("#bbFt").insertAdjacentHTML("afterbegin", '<div class="msg err" role="alert" style="margin-bottom:8px">' + esc(e5.message) + "</div>"); }); return; }
  var bp = b.getAttribute("data-bbpause");
  if (b.hasAttribute("data-bbpask")){ PASK = b.getAttribute("data-bbpask"); var rj = RESULTS[l.id], rb = $("#bbRes");
    if (rj && rb){ rb.innerHTML = resultsHtml(l, rj); var f = $(PASK ? ".bb-pause.ask [data-on='1']" : "[data-bbpask]", rb); if (f) f.focus(); } return; }
  if (bp){ var on = b.getAttribute("data-on") === "1";
    PASK = ""; b.disabled = true; b.textContent = on ? "Pausing..." : "Resuming...";
    api({action: "boost_pause", order_id: bp, paused: on}).then(function(){ load(true).then(function(){ draw(); }); },
      function(e6){ b.disabled = false; b.textContent = on ? "Pause" : "Resume new posts"; var pz = b.closest(".bb-pause"), o6 = pz && $(".msg.err", pz); if (o6) o6.remove();
        if (pz) pz.insertAdjacentHTML("beforeend", '<div class="msg err" role="alert" style="flex-basis:100%;margin:0">' + esc(e6.message) + "</div>"); }); return; }
  var rp = b.getAttribute("data-rmpost");
  // design pass (AGENT 3, 11 Dec 2026): ask in the post row itself, not with a browser confirm(); errors inline, not alert().
  if (rp){ rmAsk(b, rp); return; }
  if (b.hasAttribute("data-rmno")){ var q0 = b.closest(".bb-rmq"), li0 = q0 && q0.closest("li"), ob = li0 && $("[data-rmpost]", li0); if (q0) q0.remove(); if (ob){ ob.hidden = false; ob.focus(); } return; }
  var ry = b.getAttribute("data-rmyes");
  if (ry){ var qb = b.closest(".bb-rmq"); $$("button", qb).forEach(function(x){ x.disabled = true; }); b.textContent = "Removing...";
    api({action: "host_remove_page", page_id: +ry, removed: true}).then(function(){ loadResults(l); },
      function(e3){ $$("button", qb).forEach(function(x){ x.disabled = false; }); b.textContent = "Remove post"; var o3 = $(".msg.err", qb); if (o3) o3.remove();
        qb.insertAdjacentHTML("beforeend", '<div class="msg err" role="alert">' + esc(e3.message) + "</div>"); }); return; }
  if (b.hasAttribute("data-code")){ var cw = $("#bbFt .bb-add"); cw.hidden = false; b.remove(); $("#bbCode").focus(); return; }
  if (b.id === "bbBuy"){
    if (AS) { var oa = $("#bbFt .msg.err"); if (oa) oa.remove(); $("#bbFt").insertAdjacentHTML("afterbegin", '<div class="msg err" role="alert" style="margin-bottom:8px">You are viewing as admin: the host has to buy this.</div>'); return; }
    var p2 = pkg(PKG); b.disabled = true; b.textContent = "Opening secure payment...";
    clearTimeout(SAVE_T); SAVE_T = 0;
    var q2 = {action: "boost_checkout", listing_id: l.id, package: p2.key, settings: l.settings, return_to: RETURN_TO}; if (CODE) q2.code = CODE;
    api(q2).then(function(j){ location.href = j.url; },
      function(e4){ b.disabled = false; b.textContent = CODE ? "Boost with code" : "Boost for " + money(p2.price_pence); var old = $("#bbFt .msg.err"); if (old) old.remove(); var f = $("#bbFt"), wo4 = $("#bbWo");
        if (wo4){ wo4.setAttribute("role", "alert"); wo4.lastChild.textContent = e4.message; return; }
        f.insertAdjacentHTML("afterbegin", '<div class="msg err" role="alert" style="margin-bottom:8px">' + esc(e4.message) + "</div>"); });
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
    JUST_PAID = true;
    return api({action: "boost_confirm", order_id: id}).catch(function(){}).then(function(){ return load(true); }).then(function(){ return open(h && +h[1], "results"); });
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
