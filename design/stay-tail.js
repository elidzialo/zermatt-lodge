function reload(){ loadAvailability().then(function(j){ ingest(j); B.co = null; afterChange(); }).catch(function(){}); }

/* Promo code (Zermatt Lodge checkout only): checked on the server, applied to the nights only */
function cleanCode(v){ return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 30); }
function promoMsg(t, ok){ var o = $("#promoMsg"); if (!o) return; o.textContent = t || ""; o.hidden = !t; o.className = "promo-msg " + (ok ? "ok" : "err"); }
function setPromo(p){ B.promo = p; summary(); }
function applyPromo(code){
  var pin = $("#bkPromo"), pb = $("#promoBtn");
  code = cleanCode(code);
  if (!pin || !code){ setPromo(null); promoMsg("", true); return Promise.resolve(false); }
  pin.value = code; pb.disabled = true;
  var det = pin.closest("details"); if (det) det.open = true;
  return fetch(CHECKOUT_API, {method: "POST", headers: {"Content-Type": "application/json", "Accept": "application/json"}, body: JSON.stringify({validate_promo: code})})
    .then(function(r){ return r.json(); })
    .then(function(j){
      pb.disabled = false;
      if (j && j.valid && +j.percent_off > 0){ setPromo({code: j.code, pct: +j.percent_off}); promoMsg(j.percent_off + "% off the nightly rate applied.", true); return true; }
      setPromo(null); promoMsg((j && j.error) || "Sorry, that promo code is not valid.", false); return false;
    })
    .catch(function(){ pb.disabled = false; setPromo(null); promoMsg("We couldn't check that code just now. You can still book, and we'll check it at checkout.", false); return false; });
}
(function(){
  var pin = $("#bkPromo"), pb = $("#promoBtn");
  if (!pin || !LEGACY) return;
  pb.addEventListener("click", function(){ applyPromo(pin.value); });
  pin.addEventListener("keydown", function(e){ if (e.key === "Enter"){ e.preventDefault(); applyPromo(pin.value); } });
  pin.addEventListener("input", function(){ if (B.promo && cleanCode(pin.value) !== B.promo.code){ setPromo(null); promoMsg("", true); } });
})();
window.BH_applyPromo = function(code){ showDetails(false); return applyPromo(code); };
window.BH_goToBooking = function(){ var c = $("#bookcard"); if (c) c.scrollIntoView({behavior: reduceMotion ? "auto" : "smooth", block: "center"}); };

/* "Email me if these dates free up" */
var af = $("#alertForm");
if (af) af.addEventListener("submit", function(e){
  e.preventDefault();
  var em = $("#alertEmail").value.trim(), out = $("#alertMsg");
  var ci = $("#alertCi").value || B.ci, co = $("#alertCo").value || B.co;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){ out.textContent = "Please enter a valid email."; return; }
  if (!ci || !co || co <= ci){ out.textContent = "Choose the dates you want first."; return; }
  out.textContent = "Saving...";
  fetch("/api/bh/listings", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({action: "alert", email: em, slug: S.slug, check_in: ci, check_out: co, guests: +B.guests, consent: false})})
    .then(function(r){ return r.json().then(function(j){ return {ok: r.ok, j: j}; }); })
    .then(function(r){ out.textContent = r.ok ? "Done. We'll email you once if " + fmtShort.format(parse(ci)) + " to " + fmtShort.format(parse(co)) + " can be booked." : (r.j.error || "Please try again."); })
    .catch(function(){ out.textContent = "Please try again."; });
});
var aci = $("#alertCi"), aco = $("#alertCo");
if (aci){ aci.min = todayIso; aco.min = todayIso; aci.addEventListener("change", function(){ aco.min = aci.value; }); }

var rt = $("#bkReceipt");
if (rt) rt.addEventListener("change", function(){ $("#bkCompanyWrap").hidden = !rt.checked; if (rt.checked) $("#bkCompany").focus(); });

/* Reserve in two steps, like the big platforms: dates first, then name, email and phone */
function showDetails(focus){
  var w = $("#detWrap"); if (!w) return;
  if (w.hidden){ w.hidden = false; }
  if (focus){ var n = $("#bkName"); setTimeout(function(){ n.focus({preventScroll: true}); n.scrollIntoView({behavior: reduceMotion ? "auto" : "smooth", block: "center"}); }, 30); }
}
document.addEventListener("submit", function(e){
  if (e.target !== rf) return;
  if (!B.ci || !B.co){ e.preventDefault(); e.stopImmediatePropagation(); hideBkErr(); openDp($("#bookcard"), B.ci ? "co" : "ci"); return; }
  var w = $("#detWrap");
  if (w && w.hidden){ e.preventDefault(); e.stopImmediatePropagation(); showDetails(true); }
}, true);

/* Price header on the card and the phone bottom bar */
var fmtD = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short"});
function rangeTxt(){ return B.ci && B.co ? fmtD.format(parse(B.ci)) + " to " + fmtD.format(parse(B.co)) : ""; }
function mbar(){
  var q = quote(), el = $("#mbookPrice"), cp = $("#cardPrice"), from = cp ? cp.getAttribute("data-from") : "";
  var has = q && q.total != null;
  /* marketplace homes: once the server has priced these dates (extra guests, pets, discounts), show its total here too */
  if (has && B.sq && B.sq.key === [B.ci, B.co, B.guests, B.pets || 0].join("|")) q.total = B.sq.total;
  if (cp) cp.innerHTML = has ? "<b>" + fmtMoney(q.total) + "</b> <span>total for " + q.nights.length + " night" + (q.nights.length === 1 ? "" : "s") + "</span>"
    : from ? '<span class="from">From</span> <b>' + from + "</b> <span>night</span>" : "<b>Add dates</b> <span>for prices</span>";
  if (el) el.innerHTML = has ? "<b>" + fmtMoney(q.total) + " total</b><small>" + rangeTxt() + ", no booking fees</small>"
    : (from ? "<b>From " + from + " night</b>" : "<b>Add dates</b>") + "<small>" + (B.ci ? "Choose your checkout date" : (el.getAttribute("data-hint") || "Add dates for the total")) + "</small>";
  var rb = $("#reserveBtn"); if (rb && !rb.disabled) rb.textContent = has ? "Reserve" : "Check availability";
  var mbb = $("#mbookBtn"); if (mbb && !mbb.disabled) mbb.textContent = has ? "Reserve" : "Check dates";
}
var mb = $("#mbookBtn");
if (mb) mb.addEventListener("click", function(){
  if (B.ci && B.co){ showDetails(true); }
  else openDp($("#bookcard"), B.ci ? "co" : "ci");
});
/* Calendar (optimiser, 29 Dec 2026): in the current month, hide whole weeks that are already past, so near the end of a
   month a phone visitor sees bookable dates at the top of the picker instead of rows of greyed-out days. The buttons
   stay in the DOM (display none), so keyboard moves onto them never break. Weeks start on Monday. */
var _draw = draw;
draw = function(inst){
  _draw(inst);
  var days = inst.el && inst.el.querySelector(".month .days"), t = parse(todayIso);
  if (!days) return;
  var fb = days.querySelector(".day");
  if (!fb || fb.getAttribute("data-date").slice(0, 7) !== todayIso.slice(0, 7)) return;
  var cut = $$(".blank", days).length + t.getDate() - (t.getDay() + 6) % 7 - 1;
  if (cut < 7) return;
  for (var k = 0, kids = days.children; k < cut && k < kids.length; k++) kids[k].style.display = "none";
};
/* Quick dates (optimiser, 31 Dec 2026): phone visitors who tap "Check dates" and see a blank calendar often leave
   (four on Zermatt Lodge between 27 and 29 Dec, all with no dates picked). When the picker opens with no dates chosen,
   offer the next free short stay and the next free weekend, worked out from the same availability rules the calendar
   uses (check-in allowed, minimum stay, checkout days). Tapping one picks those dates; the price then shows as usual.
   No prices here, so nothing can differ from the server quote. */
function nextStay(from, fridayOnly){
  for (var s = from, k = 0; k < 120; k++, s = addDays(s, 1)){
    if (fridayOnly && parse(s).getDay() !== 5) continue;
    if (!canCheckIn(s)) continue;
    var n = Math.max(2, minStay(s)), o = addDays(s, n);
    if (canCheckOut(o, s)) return [s, o];
  }
  return null;
}
var _openDp = openDp;
openDp = function(form, which){
  _openDp(form, which);
  var old = $("#dpQuick"); if (old) old.parentNode.removeChild(old);
  if (B.ci || !B.loaded) return;
  var a = nextStay(todayIso, false), b = nextStay(todayIso, true), picks = [];
  if (a) picks.push(["Next free", a]);
  if (b && (!a || b[0] !== a[0])) picks.push(["Next free weekend", b]);
  if (!picks.length) return;
  var box = document.createElement("div");
  box.id = "dpQuick"; box.className = "dp-quick"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Suggested dates");
  picks.forEach(function(p){
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "dp-qbtn";
    btn.innerHTML = "<small>" + p[0] + "</small>" + fmtShort.format(parse(p[1][0])) + " to " + fmtShort.format(parse(p[1][1]));
    btn.addEventListener("click", function(){
      B.ci = p[1][0]; B.co = p[1][1]; hideBkErr(); note(null);
      dpCal.view = firstOfMonth(B.ci); dpCal.focus = B.ci;
      try { document.body.setAttribute("data-quick-dates", "1"); } catch (e) {}
      draw(dpCal); afterChange();
      mainCal.view = firstOfMonth(B.ci); draw(mainCal);
      setTimeout(closeDp, 250);
    });
    box.appendChild(btn);
  });
  var head = dp.querySelector(".dp-head");
  if (head) head.insertAdjacentElement("afterend", box);
};
var _afterChange = afterChange;
afterChange = function(){ _afterChange(); if (B.ci){ var q = $("#dpQuick"); if (q) q.parentNode.removeChild(q); } };
var _summary = summary;
summary = function(){ _summary(); mbar(); };
var _setBusy = setBusy;
setBusy = function(on){ _setBusy(on); if (!on) mbar(); };

/* Host booking rules: checkout only on the host's checkout days (ISO weekdays, 1 = Monday). Check-in days come from
   closed_to_arrival in the availability feed. */
function isoDow(s){ return (parse(s).getDay() + 6) % 7 + 1; }
if (S.checkout_days && S.checkout_days.length){
  var _cco = canCheckOut, _why = dayWhy;
  canCheckOut = function(s, ci){ return _cco(s, ci) && S.checkout_days.indexOf(isoDow(s)) >= 0; };
  dayWhy = function(s){
    if (B.ci && !B.co && s > B.ci && _cco(s) && S.checkout_days.indexOf(isoDow(s)) < 0) return "No checkout on this day";
    return _why(s);
  };
}
/* Pets: only on homes that allow them; the server quote adds the pet fee */
var petSel = $("#bkPets");
if (petSel){
  var qp = new URLSearchParams(location.search).get("pets");
  if (/^[1-3]$/.test(qp || "")){ petSel.value = qp; B.pets = +qp; }
  petSel.addEventListener("change", function(){ B.pets = +this.value || 0; summary(); });
}
/* Boot */
/* Marketplace homes: the server's quote is the price Stripe will charge (extra guests, pets, discounts, cleaning). */
var SQ = 0;
function serverQuote(){
  var my = ++SQ, key = [B.ci, B.co, B.guests, B.pets || 0].join("|");
  fetch("/api/bh/availability?listing_id=" + encodeURIComponent(S.id) + "&check_in=" + B.ci + "&check_out=" + B.co + "&guests=" + encodeURIComponent(B.guests) + "&pets=" + (B.pets || 0), {headers: {"Accept": "application/json"}})
    .then(function(r){ return r.json(); }).then(function(j){
      if (my !== SQ || key !== [B.ci, B.co, B.guests, B.pets || 0].join("|")) return;
      var bd = $("#breakdown"); if (!bd) return;
      if (!j.ok){ if (j.error) bd.innerHTML = '<p class="bd-note bd-err">' + j.error.replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }) + "</p>"; return; }
      var q = j.quote, h = "";
      B.sq = {key: key, total: q.total_pence / 100}; mbar();
      q.lines.forEach(function(l){ h += '<div class="bd-row' + (l.pence < 0 ? " bd-disc" : "") + '"><span>' + l.label.replace(/[&<>]/g, "") + "</span><span>" + (l.pence < 0 ? "-" : "") + fmtMoney(Math.abs(l.pence) / 100) + "</span></div>"; });
      h += '<details><summary>Night-by-night breakdown</summary><ul>' + q.nightly.map(function(n){ return "<li><span>" + fmtShort.format(parse(n.date)) + "</span><span>" + fmtMoney(n.price) + "</span></li>"; }).join("") + "</ul></details>";
      h += '<div class="bd-row bd-total"><span>Total, no booking fees</span><span>' + fmtMoney(q.total_pence / 100) + "</span></div>";
      h += '<p class="bd-note">No guest service fee. This is exactly what you pay at checkout.</p>';
      bd.innerHTML = h;
    }).catch(function(){});
}
// Back from Stripe without paying: free the held dates first, so they show as available again
function releaseHold(){
  var q0 = new URLSearchParams(location.search), hold = q0.get("hold");
  if (LEGACY || !q0.get("cancelled") || !hold || !/^[0-9a-f-]{36}$/i.test(hold)) return Promise.resolve();
  return fetch(CHECKOUT_API, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({release_hold: hold})}).catch(function(){});
}
releaseHold().then(loadAvailability).then(function(j){
  ingest(j);
  var q = new URLSearchParams(location.search);
  var c = q.get("check_in") || q.get("checkIn"), o = q.get("check_out") || q.get("checkOut"), g = q.get("guests");
  if (!(g && /^\d{1,2}$/.test(g) && +g >= 1 && +g <= MAX_GUESTS)) g = null;
  if (B.pending){ applyRange.apply(null, B.pending); B.pending = null; }
  else if (c && validDate.test(c) && c >= todayIso){ applyRange(c, o && validDate.test(o) ? o : null, g); }
  else { if (g) B.guests = g; render(); summary(); }
  mbar();
  var pc = cleanCode(q.get("promo")); if (pc && LEGACY) applyPromo(pc);
  if (q.get("cancelled")){
    showBkErr("Payment cancelled.", "Your dates are not booked and you have not been charged.");
    // optimiser 22 Dec 2026: a guest who stops at payment often has a question; offer the host message form
    if (!LEGACY && document.querySelector("script[src*='bh-messages.js']")) bkErr.insertAdjacentHTML("beforeend", ' Questions first? <button type="button" class="bk-askhost" data-msghost>Message the host</button>');
    // optimiser 24 Dec 2026: the hold is already released above; drop cancelled and hold from the address so a reload,
    // a shared link or a bookmark doesn't repeat the message (dates and guests stay in the URL)
    try { q.delete("cancelled"); q.delete("hold"); var qs = q.toString(); history.replaceState(history.state, "", location.pathname + (qs ? "?" + qs : "") + location.hash); } catch (e) {}
  }
}).catch(function(){
  $("#months").innerHTML = '<p class="bd-empty">Live availability could not be loaded. Please refresh the page.</p>';
});
})();
