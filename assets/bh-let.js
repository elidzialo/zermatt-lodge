/* Book Homes long-term lets (29 Nov 2026): the "Request a viewing / Enquire" form on long-term let listing pages (#letForm).
   Sends action "let_enquiry" to the bookhomes-messages function: it goes into the landlord's (host's) messages and the host gets
   an email, the enquirer gets an email with their private conversation link. No payment. The phone is never shown publicly.
   Also used by the fallback listing page (/stays/listing, assets/stay-dynamic.js) through BHLet.side() and BHLet.facts(),
   which mirror bh_longlet.py side_card() and facts_section(): keep them in step. */
(function(){
"use strict";
var FN = "https://kddhkuwnkkjcnbjegsmc.supabase.co/functions/v1/bookhomes-messages";
var KEY = "sb_publishable_zASd1ua4ZuknbOatR4MnTA_nVwqRZlR";
function esc(v){ return String(v == null ? "" : v).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
function icon(n){ return '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
function money(n){ n = +n || 0; return "£" + (n % 1 ? n.toFixed(2) : n.toLocaleString("en-GB")); }
function iso(d){ return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
var FURN = {furnished: "Furnished", part: "Part furnished", unfurnished: "Unfurnished"};
var BILLS = {electricity: "Electricity", gas: "Gas", water: "Water", internet: "Internet", council_tax: "Council tax", tv_licence: "TV licence"};
var fmt = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short", year: "numeric", timeZone: "UTC"});
function avail(t){ var s = t.available_from; if (!s) return "Ask the landlord"; return s.slice(0, 10) <= iso(new Date()) ? "Available now" : "Available from " + fmt.format(new Date(s.slice(0, 10) + "T00:00:00Z")); }
function letOf(l){ return l.let || (l.business && l.business.let) || {}; }
function people(n){ n = +n || 1; return n + (n === 1 ? " person" : " people"); }

function facts(l){
  var t = letOf(l), b = (t.bills || []).map(function(x){ return BILLS[x]; }).filter(Boolean);
  var rows = [["tag", "Rent", t.rent_pcm ? money(t.rent_pcm) + " per month" : "Ask the landlord"], ["lock", "Deposit", t.deposit ? money(t.deposit) : "No deposit listed"],
    ["calendar", "Move in", avail(t)], ["home", "Furnishing", FURN[t.furnished] || "Ask the landlord"], ["receipt", "Bills included", b.length ? b.join(", ") : "None (the tenant pays the bills)"],
    ["clock", "Tenancy", t.periodic === false && t.min_term_months ? "Minimum term " + t.min_term_months + " month" + (+t.min_term_months === 1 ? "" : "s") : "Periodic (rolling). The tenant can leave with 2 months' notice"],
    ["list", "Council tax band", t.council_tax_band || "Ask the landlord"], ["bolt", "EPC rating", t.epc_rating || "Ask the landlord"],
    ["pets", "Pets", t.pets_considered === false ? "Ask the landlord: every request must be considered" : "Pets considered"], ["users", "Most people", people(l.max_guests || t.max_occupants)]];
  if (t.hmo_licence) rows.push(["shield", "HMO licence", t.hmo_licence]);
  return '<section class="lp-sec" id="letfacts" aria-labelledby="lfH"><h2 id="lfH">Key facts</h2><ul class="hl letfacts">' + rows.map(function(r){ return "<li>" + icon(r[0]) + "<div><b>" + esc(r[1]) + "</b><span>" + esc(r[2]) + "</span></div></li>"; }).join("") +
    "</ul><p class=\"muted\">From the landlord's listing. The rent shown is the advertised rent: in England a landlord can't ask for or accept offers above it. You never pay rent or a deposit through Book Homes.</p></section>";
}
function side(l){
  var t = letOf(l), n = Math.max(1, +l.max_guests || 6), occ = "";
  for (var i = 1; i <= n; i++) occ += '<option value="' + i + '"' + (i === 1 ? " selected" : "") + ">" + people(i) + "</option>";
  var sub = [t.deposit ? money(t.deposit) + " deposit" : "", avail(t)].filter(Boolean).join(" · ");
  return '<div class="bookcard letcard" id="letenq"><div class="bc-price">' + (t.rent_pcm ? "<b>" + money(t.rent_pcm) + "</b> <span>pcm</span>" : "<b>Ask</b> <span>for the rent</span>") + "</div>" +
    '<p class="let-sub">' + esc(sub) + "</p>" +
    '<form class="let-enq" id="letForm" data-listing="' + esc(l.id) + '" novalidate><h2 class="let-h" id="letH" tabindex="-1">Request a viewing or ask a question</h2>' +
    '<label class="inp"><span>Your name</span><input name="name" required maxlength="120" autocomplete="name"></label>' +
    '<label class="inp"><span>Email</span><input type="email" name="email" required maxlength="254" autocomplete="email" inputmode="email"></label>' +
    '<label class="inp"><span>Phone (optional, never shown publicly)</span><input type="tel" name="phone" maxlength="25" autocomplete="tel" inputmode="tel"></label>' +
    '<div class="let-g2"><label class="inp"><span>Move-in date</span><input type="date" name="move_in" required></label><label class="inp"><span>People</span><select name="occupants">' + occ + "</select></label></div>" +
    '<label class="inp"><span>Message (optional)</span><textarea name="message" rows="4" maxlength="2000" placeholder="A little about you, and when you could view"></textarea></label>' +
    '<label class="tickrow"><input type="checkbox" name="viewing" checked><span>I\'d like to arrange a viewing</span></label>' +
    '<div class="ct-hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>' +
    '<label class="tickrow"><input type="checkbox" name="consent" required><span>Book Homes can pass these details to the landlord so they can reply. See the <a class="link" href="/privacy">privacy notice</a>.</span></label>' +
    '<button class="btn block sbtn" type="submit">Send enquiry</button><p class="let-msg" role="status" aria-live="polite"></p></form>' +
    '<ul class="trustlist"><li>' + icon("chat") + "Your enquiry goes to the landlord's messages, and they reply to you</li><li>" + icon("shield") + "Never pay rent or a deposit before you have viewed the home and signed the tenancy</li></ul></div>";
}

function bind(f){
  f = f || document.getElementById("letForm");
  if (!f || f._bound) return; f._bound = true;
  var msg = f.querySelector(".let-msg"), btn = f.querySelector('button[type="submit"]');
  f.move_in.min = iso(new Date());
  function show(text, ok){ msg.textContent = text; msg.className = "let-msg " + (ok ? "ok" : "err"); }
  f.addEventListener("submit", function(e){
    e.preventDefault();
    if (f.hasAttribute("data-preview")) return show("Preview: enquiries are switched off here.");
    var v = function(n){ return (f[n].value || "").trim(); };
    if (!v("name")) return show("Please add your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v("email"))) return show("Please add a valid email so the landlord can reply.");
    if (!v("move_in")) return show("When would you like to move in?");
    if (v("move_in") < iso(new Date())) return show("The move-in date can't be in the past.");
    if (!f.consent.checked) return show("Please tick the box so we can pass your enquiry to the landlord.");
    var body = {action: "let_enquiry", listing_id: +f.getAttribute("data-listing"), name: v("name"), email: v("email"), phone: v("phone"), move_in: v("move_in"),
      occupants: +v("occupants") || 1, message: v("message"), viewing: !!f.viewing.checked, consent: true, website: f.website.value};
    btn.disabled = true; btn.textContent = "Sending...";
    fetch(FN, {method: "POST", headers: {"Content-Type": "application/json", "apikey": KEY}, body: JSON.stringify(body)})
      .then(function(res){ return res.json().catch(function(){ return {}; }).then(function(j){ if (!res.ok) throw new Error(j.error || "Something went wrong. Please try again, or email cs@zugati.co.uk."); return j; }); })
      .then(function(j){
        f.innerHTML = '<div class="ct-done" tabindex="-1"><h3>Thanks, your enquiry is sent</h3><p>It has gone to the landlord. We have emailed you a copy, and the landlord will reply in your messages.' +
          (j.redacted ? " We hid any phone numbers or emails in your message until you are in touch through Book Homes." : "") + "</p>" +
          (j.link ? '<p><a class="btn" href="' + esc(j.link) + '">Open your messages</a></p>' : "") + "</div>";
        var d = f.querySelector(".ct-done"); if (d) d.focus();
        if (window.bhTrack) try { window.bhTrack("let_enquiry", {viewing: body.viewing}); } catch (er) {}
      })
      .catch(function(err){ btn.disabled = false; btn.textContent = "Send enquiry"; show(err.message); });
  });
}
document.addEventListener("click", function(e){
  var a = e.target.closest && e.target.closest('a[href="#letenq"]'); if (!a) return;
  var card = document.getElementById("letenq"); if (!card) return;
  e.preventDefault(); card.scrollIntoView({behavior: "smooth", block: "start"});
  var h = document.getElementById("letH"); if (h) setTimeout(function(){ h.focus({preventScroll: true}); }, 350);
});
window.BHLet = {side: side, facts: facts, bind: bind};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ bind(); }); else bind();
})();
