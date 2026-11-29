/* BookHomes AI marketing pages: checkout buttons and the example score ring. No libraries.
   A button with data-plan="pro|autopilot" or data-pack="200|600|1500" asks the billing function for a checkout URL.
   If that fails (not deployed yet, needs sign-in, offline), the link's own href (/ai/app?start=...) is used. */
(function () {
  var API = "https://kddhkuwnkkjcnbjegsmc.supabase.co/functions/v1/bookhomes-ai-billing";
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-plan],a[data-pack]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    var body = a.dataset.plan ? { plan: a.dataset.plan } : { pack: a.dataset.pack };
    var done = false, fallback = function () { if (!done) { done = true; location.href = a.href; } };
    a.setAttribute("aria-busy", "true");
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); fallback(); }, 8000);
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        clearTimeout(t);
        if (!done && j && typeof j.url === "string" && /^https:\/\//.test(j.url)) { done = true; location.href = j.url; }
        else fallback();
      })
      .catch(function () { clearTimeout(t); fallback(); });
    setTimeout(function () { a.removeAttribute("aria-busy"); }, 9000);
  });
  // Example score ring: animate from empty when it scrolls into view
  var v = document.querySelectorAll(".ai-ring .v");
  if (!v.length || !("IntersectionObserver" in window)) return;
  v.forEach(function (c) {
    var target = c.getAttribute("stroke-dashoffset"), full = c.getAttribute("stroke-dasharray");
    c.style.strokeDashoffset = full;
    new IntersectionObserver(function (es, o) {
      if (es[0].isIntersecting) { requestAnimationFrame(function () { c.style.strokeDashoffset = target; }); o.disconnect(); }
    }).observe(c);
  });
})();
