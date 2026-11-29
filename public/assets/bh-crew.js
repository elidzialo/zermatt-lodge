/* Book Homes crew / company enquiry form on /contractors and /contractors/<area> (#crewForm).
   Sends action "crew_enquiry" to the bookhomes-messages function. A chosen home gets it in the host's messages
   (with a copy to cs@zugati.co.uk); "Any home" goes to cs@zugati.co.uk only. ?home=<id> preselects a home
   (the "Send a crew enquiry" button on listing pages). Host emails and the enquirer's phone are never shown. */
(function(){
"use strict";
var FN = "https://kddhkuwnkkjcnbjegsmc.supabase.co/functions/v1/bookhomes-messages";
var KEY = "sb_publishable_zASd1ua4ZuknbOatR4MnTA_nVwqRZlR";
var f = document.getElementById("crewForm");
if (!f) return;
var msg = f.querySelector(".ct-msg"), btn = f.querySelector('button[type="submit"]');
function iso(d){ return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
var today = iso(new Date());
f.check_in.min = today; f.check_out.min = today;
f.check_in.addEventListener("change", function(){
  if (!f.check_in.value) return;
  var d = new Date(f.check_in.value + "T12:00:00"); d.setDate(d.getDate() + 1);
  f.check_out.min = iso(d);
  if (f.check_out.value && f.check_out.value <= f.check_in.value) f.check_out.value = "";
});
try {
  var home = new URLSearchParams(location.search).get("home");
  if (home && /^\d+$/.test(home) && f.listing_id.querySelector('option[value="' + home + '"]')) f.listing_id.value = home;
} catch (e) {}
function show(text, ok){ msg.textContent = text; msg.className = "ct-msg " + (ok ? "ok" : "err"); }
f.addEventListener("submit", function(e){
  e.preventDefault();
  var v = function(n){ return (f[n].value || "").trim(); };
  if (!v("name")) return show("Please add your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v("email"))) return show("Please add a valid email so we can reply.");
  var n = +v("crew_size");
  if (!n || n < 1) return show("How many people are in the crew?");
  if (n > 50) return show("For more than 50 people, please email cs@zugati.co.uk.");
  if (!v("check_in") || !v("check_out")) return show("Please add check-in and check-out dates.");
  if (v("check_out") <= v("check_in")) return show("Check-out must be after check-in.");
  if (!f.consent.checked) return show("Please tick the box so we can pass your enquiry on.");
  var sel = f.listing_id.options[f.listing_id.selectedIndex];
  var body = {action: "crew_enquiry", name: v("name"), company: v("company"), email: v("email"), phone: v("phone"), crew_size: n,
    check_in: v("check_in"), check_out: v("check_out"), listing_id: v("listing_id"), message: v("message"), consent: true,
    website: f.website.value, page: f.getAttribute("data-page") || location.pathname};
  btn.disabled = true; btn.textContent = "Sending...";
  fetch(FN, {method: "POST", headers: {"Content-Type": "application/json", "apikey": KEY}, body: JSON.stringify(body)})
    .then(function(res){ return res.json().catch(function(){ return {}; }).then(function(j){ if (!res.ok) throw new Error(j.error || "Something went wrong. Please try again, or email cs@zugati.co.uk."); return j; }); })
    .then(function(j){
      var who = body.listing_id ? "the host of " + sel.textContent + " and the Book Homes team" : "the Book Homes team";
      f.innerHTML = '<div class="ct-done" tabindex="-1"><h3>Thanks, your enquiry is sent</h3><p>It has gone to ' + who.replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }) +
        '. We have emailed you a copy. ' + (j.link ? 'The host will reply in your messages.</p><p><a class="btn" href="' + j.link + '">Open your messages</a>' : "We will reply by email.") + "</p></div>";
      var d = f.querySelector(".ct-done"); if (d) d.focus();
      if (window.bhTrack) try { window.bhTrack("crew_enquiry", {to_host: !!j.to_host}); } catch (e) {}
    })
    .catch(function(err){ btn.disabled = false; btn.textContent = "Send enquiry"; show(err.message); });
});
})();
