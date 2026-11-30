/* Host portal: "Tips to get more bookings" on each live listing card (#lcards).
   Data: /assets/listing-tips.json, written at build by scripts/listing_quality.py (score out of 100 and up to 4 short tips).
   Suggestions only: nothing here edits a listing. Optimiser, 30 Nov 2026. */
(function(){
  "use strict";
  var TIPS = null, box = null;
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); }
  function day(){ var d = new Date(); return "" + d.getFullYear() + (d.getMonth() + 1) + d.getDate(); }
  function draw(){
    if (!TIPS || !box) return;
    Array.prototype.forEach.call(box.querySelectorAll(".lcard"), function(c){
      if (c.querySelector(".bh-tips")) return;
      if (!c.querySelector(".st.approved")) return;
      var b = c.querySelector("[data-edit],[data-calfor]"); if (!b) return;
      var t = TIPS[b.getAttribute("data-edit") || b.getAttribute("data-calfor")];
      if (!t || !t.tips || !t.tips.length) return;
      var bd = c.querySelector(".bd2") || c;
      bd.insertAdjacentHTML("beforeend", '<details class="bh-tips" style="margin-top:10px;border:1px solid var(--line,#e5e5e5);border-radius:10px;padding:8px 12px;font-size:13.5px">' +
        '<summary style="cursor:pointer;font-weight:600">Tips to get more bookings <span style="font-weight:400;color:var(--muted,#666)">(listing score ' + esc(t.score) + '/100)</span></summary>' +
        '<ul style="margin:8px 0 2px;padding-left:18px">' + t.tips.map(function(x){ return '<li style="margin:4px 0">' + esc(x) + "</li>"; }).join("") + "</ul></details>");
    });
  }
  function start(){
    box = document.getElementById("lcards"); if (!box) return;
    new MutationObserver(draw).observe(box, {childList: true});
    fetch("/assets/listing-tips.json?d=" + day(), {credentials: "omit"}).then(function(r){ return r.ok ? r.json() : null; })
      .then(function(j){ TIPS = j; draw(); }).catch(function(){});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
