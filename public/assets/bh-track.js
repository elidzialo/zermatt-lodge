/* Book Homes analytics: first-party and cookie-free. Pageviews + events go to /api/collect (our own Supabase function)
   with navigator.sendBeacon, after the page has loaded, so it never slows a page down. No cookies, no third parties.
   A random visitor id (localStorage) and session id (sessionStorage) count unique visitors; the server never stores IPs.
   Do Not Track / Global Privacy Control are honoured. Events: pageview, search, listing_view, reserve_click, checkout_start.
   Vercel Web Analytics is still wired up behind ANALYTICS_ON (off: it needs the Vercel dashboard switch). */
(function () {
  "use strict";
  var ANALYTICS_ON = false;
  var URL_ = "/api/collect";
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  if (ANALYTICS_ON) {
    var s = document.createElement("script");
    s.defer = true; s.src = "/_vercel/insights/script.js";
    document.head.appendChild(s);
  }

  var nav = navigator, loc = location;
  var off = nav.doNotTrack === "1" || window.doNotTrack === "1" || nav.globalPrivacyControl === true ||
    !/(^|\.)bookhomes\.co\.uk$/.test(loc.hostname) || /^\/(admin|host)(\/|$)/.test(loc.pathname);

  function rid() {
    var a = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var h = rid() + rid();
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-4" + h.slice(13, 16) + "-a" + h.slice(17, 20) + "-" + h.slice(20, 32);
  }
  function store(kind, key, ttl) {
    try {
      var st = window[kind], now = Date.now(), v = JSON.parse(st.getItem(key) || "null");
      if (!v || !v.id || (ttl && now - v.t > ttl)) v = { id: rid() };
      v.t = now; st.setItem(key, JSON.stringify(v));
      return v.id;
    } catch (e) { return rid(); }
  }
  var vid = off ? "" : store("localStorage", "bh_vid", 0);
  var sid = off ? "" : store("sessionStorage", "bh_sid", 30 * 60e3);  // new session after 30 min idle

  function send(o) {
    if (off) return;
    o.sid = sid; o.vid = vid;
    var body = JSON.stringify(o);
    try {
      if (nav.sendBeacon && nav.sendBeacon(URL_, body)) return;
      fetch(URL_, { method: "POST", body: body, keepalive: true, credentials: "omit" });
    } catch (e) {}
  }

  var stay = window.STAY || {};
  var slug = stay.slug || loc.pathname.replace(/^\//, "") || "home";

  function googleAi() {
    try {
      if (new URLSearchParams(loc.search).get("googsrc") !== "ai-uk") return false;
      var h = document.referrer ? new URL(document.referrer).hostname : "";
      return /(^|\.)google\.[a-z.]+$/.test(h);
    } catch (x) { return false; }
  }
  function track(name, data) {
    try { window.va("event", { name: name, data: data || {} }); } catch (e) {}
    send({ e: name, p: loc.pathname, l: (data && data.listing) || null, d: data || null });
  }
  window.bhTrack = track;

  // ---- pageview, sent once the page has loaded (never blocks rendering)
  var pv = uuid(), shown = 0, visibleSince = document.visibilityState === "visible" ? Date.now() : 0, lastSent = 0, beats = 0;
  function pageview() {
    var q = new URLSearchParams(loc.search), ref = document.referrer, lt = null;
    try {
      if (ref && new URL(ref).hostname === loc.hostname) ref = "";
      var n = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      if (n && n.loadEventEnd > 0) lt = Math.round(n.loadEventEnd);
      else if (n && n.domContentLoadedEventEnd > 0) lt = Math.round(n.domContentLoadedEventEnd);
    } catch (e) { ref = ""; }
    var u = q.get("utm_source") || q.get("utm_medium") || q.get("utm_campaign")
      ? { s: q.get("utm_source"), m: q.get("utm_medium"), c: q.get("utm_campaign") } : null;
    // Google adds googsrc=ai-uk to clicks from AI Overviews, AI Mode and Discover AI features for UK users (Search Central,
    // 1 Dec 2026). Shared links keep the tag, so it only counts when the visit came from a Google host.
    if (!u && googleAi()) u = { s: "google-ai-uk", m: "googsrc", c: null };
    send({ e: "pageview", id: pv, p: loc.pathname, r: ref || null, u: u, sw: screen.width || window.innerWidth, lg: nav.language, lt: lt });
    if (window.STAY) track("listing_view", { listing: slug });
  }
  function engagedMs() { return shown + (visibleSince ? Date.now() - visibleSince : 0); }
  function engage() {
    var ms = engagedMs();
    if (ms - lastSent < 1000) return;
    lastSent = ms;
    send({ e: "engage", id: pv, ms: ms });
  }
  if (!off) {
    var start = function () { setTimeout(pageview, 0); };
    if (document.readyState === "complete") start(); else window.addEventListener("load", start, { once: true });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") { if (visibleSince) shown += Date.now() - visibleSince; visibleSince = 0; engage(); }
      else if (!visibleSince) visibleSince = Date.now();
    });
    window.addEventListener("pagehide", engage);
    // still here: keeps "live now" accurate, every 60 s while the tab is visible, for up to 30 minutes
    var hb = setInterval(function () {
      if (++beats > 30) return clearInterval(hb);
      if (document.visibilityState === "visible") engage();
    }, 60e3);
  }

  // search: desktop search bar submit, phone search sheet "Search" button
  var lastSearch = 0;
  function searched() {
    var now = Date.now();
    if (window.BH_SEARCH_JS) return;  // stays.js sends its own search event with the result count
    if (now - lastSearch < 1500) return;  // one event per search
    lastSearch = now;
    track("search", { page: loc.pathname });
  }
  document.addEventListener("submit", function (e) {
    if (e.target && e.target.id === "sbar") searched();
  }, true);
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("#spGo, #reserveBtn, #mbookBtn") : null;
    if (!t) return;
    if (t.id === "spGo") searched();
    else {
      // dates: 1 when the button already reads "Reserve" (dates priced), 0 when it opens the date picker ("Check dates")
      var lab = (t.textContent || "").trim();
      // quick: 1 when the dates came from a "Next free" suggestion in the date picker (stay-tail.js, 31 Dec 2026)
      var rp = { listing: slug, where: t.id === "mbookBtn" ? "mobile_bar" : "booking_box", dates: /^reserve/i.test(lab) ? "1" : "0" };
      if (document.body && document.body.getAttribute("data-quick-dates") === "1") rp.quick = "1";
      track("reserve_click", rp);
      if (window.bhBoost) window.bhBoost("enquiry");
    }
  }, true);

  // ---- BookHomes Boost posts (docs/ai/BOOST.md): cookie-free counts per post with no personal data (no visitor id,
  // no IP): a view on a post page (main[data-boost-post]), a click from the post to its listing, then an enquiry
  // (reserve / viewing request) or a booking in the same tab within 2 hours. The post id is kept in sessionStorage only.
  var BOOST = "/api/boost";
  function boostSend(e, p, s) {
    if (off || !p) return;
    // Referrer host only; AI assistants often send no Referer but add utm_source (chatgpt.com, perplexity, copilot).
    var r = ""; try { r = document.referrer ? new URL(document.referrer).hostname : ""; } catch (x) {}
    if (!r) try { r = (new URLSearchParams(loc.search).get("utm_source") || "").slice(0, 60); } catch (x) {}
    if (googleAi()) r = "google-ai-uk";
    var o = { e: e, p: +p, r: r };
    // a booking carries its Stripe Checkout session id so the server can check it is a real paid booking of this
    // listing (it is only looked up, never stored); nothing else ever travels with an event
    if (e === "booking" && s && /^cs_(live|test)_[A-Za-z0-9]+$/.test(s)) o.s = s;
    var body = JSON.stringify(o);
    try { if (!(nav.sendBeacon && nav.sendBeacon(BOOST, body))) fetch(BOOST, { method: "POST", body: body, keepalive: true, credentials: "omit" }); } catch (x) {}
  }
  function boostFrom() {
    try { var v = JSON.parse(sessionStorage.getItem("bh_boost") || "null"); return v && Date.now() - v.t < 7200e3 ? v : null; } catch (x) { return null; }
  }
  window.bhBoost = function (e, s) {
    var v = boostFrom(); if (!v) return;
    var k = "bh_boost_" + e; try { if (sessionStorage.getItem(k) === String(v.p)) return; sessionStorage.setItem(k, String(v.p)); } catch (x) {}
    boostSend(e, v.p, s);
  };
  var bpost = document.querySelector && document.querySelector("main[data-boost-post]");
  if (bpost) {
    var bp = bpost.getAttribute("data-boost-post"), lurl = bpost.getAttribute("data-listing-url") || "";
    // one view per post per tab (a reload or back button does not count again)
    var bview = function () { var k = "bh_boostv_" + bp; try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch (x) {} boostSend("view", bp); };
    if (document.readyState === "complete") bview(); else window.addEventListener("load", bview, { once: true });
    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!a || !lurl || a.getAttribute("href").split(/[?#]/)[0] !== lurl) return;
      try { sessionStorage.setItem("bh_boost", JSON.stringify({ p: +bp, t: Date.now() })); sessionStorage.removeItem("bh_boost_enquiry"); sessionStorage.removeItem("bh_boost_booking"); } catch (x) {}
      boostSend("click", bp);
    }, true);
  }
  document.addEventListener("submit", function (e) { if (e.target && e.target.id === "letForm") window.bhBoost("enquiry"); }, true);
  if (/^\/booking-confirmed/.test(loc.pathname)) window.bhBoost("booking");

  // checkout start: the booking widget POSTs to a create-checkout endpoint before redirecting to Stripe
  if (window.fetch) {
    var f = window.fetch;
    window.fetch = function (input, init) {
      try {
        var u = typeof input === "string" ? input : (input && input.url) || "";
        // optimiser 22 Dec 2026: the same endpoint frees held dates when a guest comes back from Stripe
        // (release_hold), confirms a paid session and checks promo codes; only a real checkout request counts
        var bd = init && typeof init.body === "string" ? init.body : "";
        if (window.STAY && /\/api\/(bh\/)?create-checkout/.test(u) && !/"(release_hold|confirm_session|validate_promo)"/.test(bd)) track("checkout_start", { listing: slug });
      } catch (e) {}
      return f.apply(this, arguments);
    };
  }
})();
