/* BookHomes AI Boost: design preview of every host screen with example data (/host/boost-preview).
   Owner: Boost agent 3 (design). No network calls, no payments, no real accounts.
   Engineering (agent 2) can lift the markup per screen; class names live in assets/host-boost.css. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var I = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    go: '<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="currentColor"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v10H10l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V11M12 19V5M19 19v-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v4l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v6M12 16.5v.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  };

  /* ---------- example data (made up, for the preview only) ---------- */
  var LISTINGS = [
    { id: "a", name: "Sunny 2-bed flat near the park", town: "Didsbury", live: true, boost: null },
    { id: "b", name: "Family house with parking", town: "Altrincham", live: true, boost: "Boost 30, day 12 of 30" },
    { id: "c", name: "Studio by the river", town: "Chester", live: false, boost: null }
  ];
  var PLANS = {
    b30: { name: "Boost 30", price: 90, posts: 30, days: 30, per: "£3.00 a post" },
    b90: { name: "Boost 3 months", price: 240, posts: 90, days: 90, per: "£2.67 a post" }
  };
  var S = {
    screen: "picker", plan: "b30", tab: "tool",
    target: ["family stay Didsbury", "flat with parking Manchester", "short stay south Manchester"],
    exclude: ["party house"],
    suggest: ["near the tram stop", "self check-in flat", "stay for hospital visits", "weekend with kids Manchester"],
    aud: { Families: true, Couples: false, "Work stays": true, "Hospital visits": false, Groups: false, "Moving house": false },
    tone: "warm", prompt: ""
  };
  // 30 days of example results: views and clicks per day, first 18 days happened
  var DAYS = [], seed = 7;
  function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  for (var d = 0; d < 30; d++) {
    var past = d < 18, v = past ? Math.round(18 + d * 2.1 + rnd() * 22) : 0;
    DAYS.push({ v: v, c: past ? Math.round(v * (0.06 + rnd() * 0.05)) : 0, past: past });
  }
  var POSTS = [
    { t: "A calm base for a Didsbury weekend with kids", d: "Posted 2 days ago", v: 212, c: 19, e: 2 },
    { t: "Free parking, 4 minutes from the tram", d: "Posted 4 days ago", v: 188, c: 15, e: 1 },
    { t: "Working in south Manchester this month?", d: "Posted 5 days ago", v: 140, c: 11, e: 1 },
    { t: "What is near the flat: parks, cafes, the high street", d: "Posted 7 days ago", v: 96, c: 6, e: 0 },
    { t: "Self check-in, so late arrivals are easy", d: "Posted 8 days ago", v: 74, c: 4, e: 0 }
  ];

  var main = $("#bx"), bar = $("#bxBar"), live = $("#bxLive");
  function say(t) { live.textContent = ""; setTimeout(function () { live.textContent = t; }, 30); }
  function L() { return LISTINGS[0]; }
  function head(backTo, backLabel) {
    return '<button class="bx-back" data-go="' + backTo + '">' + I.back + esc(backLabel) + '</button>';
  }
  function listingHead(sub) {
    return '<div class="bx-lh"><div class="ph" aria-hidden="true"></div><div><h1>' + esc(L().name) + '</h1><p>' + esc(sub) + '</p></div></div>';
  }
  function setBar(html) { bar.innerHTML = html ? '<div class="bx-bar"><div class="in">' + html + '</div></div>' : ""; }

  /* ---------- screens ---------- */
  var R = {};
  R.picker = function () {
    setBar("");
    return '<span class="bx-eyebrow">' + I.spark + 'BookHomes AI Boost</span>' +
      '<h1>Which listing do you want to boost?</h1>' +
      '<p class="bx-lead">BookHomes AI writes posts about your home and sends guests to your listing. Pick a home to start.</p>' +
      '<div class="bx-list">' + LISTINGS.map(function (l) {
        var dis = !l.live;
        var pill = l.boost ? '<span class="bx-pill">' + esc(l.boost) + '</span>' : (dis ? '<span class="bx-pill mu">Draft: publish it first</span>' : '<span class="bx-pill am">Ready to boost</span>');
        return '<button class="bx-item"' + (dis ? ' aria-disabled="true" tabindex="-1"' : ' data-go="' + (l.boost ? "results" : "choose") + '"') + '>' +
          '<span class="ph" aria-hidden="true"></span><span class="tx"><b>' + esc(l.name) + '</b><small>' + esc(l.town) + '</small>' + pill + '</span>' + (dis ? "" : I.go) + '</button>';
      }).join("") + '</div>' +
      '<p class="bx-note">Only live BookHomes listings can be boosted, because every post links to your listing page.</p>';
  };

  R.choose = function () {
    var p = PLANS[S.plan];
    setBar('<div class="sum"><b>' + esc(p.name) + ', £' + p.price + '</b>' + p.posts + ' posts over ' + p.days + ' days</div><button class="bx-cta" data-go="tool">Continue</button>');
    function card(k, tag) {
      var x = PLANS[k];
      return '<label class="bx-plan">' + (tag ? '<span class="bx-tag">' + tag + '</span>' : "") +
        '<input type="radio" name="plan" value="' + k + '"' + (S.plan === k ? " checked" : "") + '>' +
        '<span class="nm">' + esc(x.name) + '<span class="rd" aria-hidden="true"></span></span>' +
        '<span class="pr">£' + x.price + '</span><span class="po">' + x.posts + ' posts, ' + x.days + ' days</span><span class="per">' + x.per + '</span></label>';
    }
    return head("picker", "Your listings") + listingHead("Didsbury") +
      '<div class="bx-sec"><h2>Choose your Boost</h2><p>Same tools in both. The longer one costs less per post.</p></div>' +
      '<div class="bx-plans" role="radiogroup" aria-label="Boost length">' + card("b30") + card("b90", "Saves £30") + '</div>' +
      '<section class="bx-card bx-incl"><h2>Both include</h2><ul>' +
      '<li>' + I.tick + '<span>Posts about your home, written by BookHomes AI from your listing facts</span></li>' +
      '<li>' + I.tick + '<span>Every post links to your BookHomes listing</span></li>' +
      '<li>' + I.tick + '<span>Your keywords, guests and tone, changeable at any time</span></li>' +
      '<li>' + I.tick + '<span>Results for each post: views, clicks and enquiries</span></li>' +
      '<li>' + I.tick + '<span>One payment, no subscription</span></li></ul></section>' +
      '<ol class="bx-how" aria-label="How Boost works">' +
      '<li><span class="n">1</span><span><b>Tell BookHomes AI who to reach</b><span>Takes a minute, or keep our suggestions.</span></span></li>' +
      '<li><span class="n">2</span><span><b>Pay once by card</b><span>Posts start after payment.</span></span></li>' +
      '<li><span class="n">3</span><span><b>Watch the results</b><span>Views, clicks and enquiries for every post.</span></span></li></ol>' +
      '<p class="bx-note">We never promise rankings or bookings. Questions: <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a></p>';
  };

  function tabs() {
    var t = [["tool", I.sliders, "Tool"], ["prompt", I.chat, "Prompt"], ["results", I.chart, "Results"]];
    return '<div class="bx-tabs" role="tablist" aria-label="Boost sections">' + t.map(function (x) {
      var on = S.tab === x[0];
      return '<button role="tab" id="tab-' + x[0] + '" aria-controls="panel" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-tab="' + x[0] + '">' + x[1] + x[2] + '</button>';
    }).join("") + '</div>';
  }
  function payBar() {
    var p = PLANS[S.plan];
    setBar('<div class="sum"><b>' + esc(p.name) + ', £' + p.price + '</b><span class="bx-saved">' + I.tick + 'Settings saved</span></div><button class="bx-cta" data-go="paid">' + I.lock + 'Pay £' + p.price + '</button>');
  }
  function chip(k, i, cls) {
    return '<span class="bx-chip' + (cls ? " " + cls : "") + '">' + esc(S[k][i]) + '<button data-del="' + k + '" data-i="' + i + '" aria-label="Remove ' + esc(S[k][i]) + '">' + I.x + '</button></span>';
  }
  R.tool = function () {
    S.tab = "tool"; payBar();
    var aud = Object.keys(S.aud);
    var tones = [["warm", "Warm", "Friendly, like a good host"], ["clear", "Clear", "Short and factual"], ["lively", "Lively", "Upbeat, a bit fun"]];
    return head("choose", "Change Boost") + listingHead(PLANS[S.plan].name + ", not started") + tabs() +
      '<div id="panel" role="tabpanel" aria-labelledby="tab-tool" class="bx-sec">' +
      '<section class="bx-card"><h2>Searches to target</h2><p class="hint">What would a guest type to find a home like yours?</p>' +
      '<div class="bx-chips" id="tgt">' + (S.target.length ? S.target.map(function (_, i) { return chip("target", i); }).join("") : '<p class="bx-empty-chips">None yet. Add one or tap a suggestion.</p>') + '</div>' +
      '<form class="bx-add" data-add="target"><label class="bx-sr" for="addT">Add a search to target</label><input id="addT" placeholder="e.g. quiet flat near the park" autocomplete="off"><button class="bx-btn2">Add</button></form>' +
      (S.suggest.length ? '<p class="hint" style="margin-top:14px">Suggested from your listing</p><div class="bx-chips">' + S.suggest.map(function (s, i) { return '<button class="bx-chip sug" data-sug="' + i + '">' + I.plus + esc(s) + '</button>'; }).join("") + '</div>' : "") +
      '</section>' +
      '<section class="bx-card"><h2>Keep away from</h2><p class="hint">Posts will not use these words.</p>' +
      '<div class="bx-chips">' + S.exclude.map(function (_, i) { return chip("exclude", i, "ex"); }).join("") + '</div>' +
      '<form class="bx-add" data-add="exclude"><label class="bx-sr" for="addE">Add a word to keep away from</label><input id="addE" placeholder="e.g. parties" autocomplete="off"><button class="bx-btn2">Add</button></form></section>' +
      '<section class="bx-card"><h2>Who is it for?</h2><p class="hint">Pick the guests you want most.</p><div class="bx-toggles">' +
      aud.map(function (a) { return '<button aria-pressed="' + !!S.aud[a] + '" data-aud="' + esc(a) + '">' + I.tick + esc(a) + '</button>'; }).join("") + '</div></section>' +
      '<section class="bx-card"><h2 id="toneH">Tone</h2><div class="bx-seg" role="radiogroup" aria-labelledby="toneH">' +
      tones.map(function (t) { return '<label><input type="radio" name="tone" value="' + t[0] + '"' + (S.tone === t[0] ? " checked" : "") + '><b>' + t[1] + '</b><span>' + t[2] + '</span></label>'; }).join("") + '</div></section></div>';
  };

  R.prompt = function () {
    S.tab = "prompt"; payBar();
    var starters = ["Mention the free parking and the tram stop", "Aim at families visiting for the weekend", "Talk about the quiet garden", "Keep posts short and simple"];
    return head("choose", "Change Boost") + listingHead(PLANS[S.plan].name + ", not started") + tabs() +
      '<div id="panel" role="tabpanel" aria-labelledby="tab-prompt" class="bx-sec"><section class="bx-card">' +
      '<h2><label for="bxTa">Tell BookHomes AI what you want</label></h2><p class="hint" id="taHint">Plain words are fine. It only uses facts from your listing.</p>' +
      '<textarea class="bx-ta" id="bxTa" maxlength="600" aria-describedby="taHint taCount" placeholder="e.g. Our guests love the garden and the quiet street. Aim at families and people working nearby. Do not mention parties.">' + esc(S.prompt) + '</textarea>' +
      '<div class="bx-count"><span>Optional</span><span id="taCount">' + S.prompt.length + ' / 600</span></div>' +
      '<p class="hint" style="margin-top:14px">Need an idea? Tap to add.</p><div class="bx-starters">' + starters.map(function (s) { return '<button data-start="' + esc(s) + '">' + esc(s) + '</button>'; }).join("") + '</div></section>' +
      '<div class="bx-sample" aria-label="Example post"><span class="lbl">Example post</span><p>Visiting Didsbury with the kids this weekend? Our 2-bed flat has free parking, a quiet garden and the tram a short walk away. Self check-in, so late arrivals are easy.</p><span class="lk">View the home on BookHomes</span></div>' +
      '<p class="bx-note">This is a sample. Your real posts follow your keywords, guests, tone and the words above.</p></div>';
  };

  R.paid = function () {
    var p = PLANS[S.plan];
    setBar('<button class="bx-cta full" data-go="empty">See results</button>');
    return '<div class="bx-done"><div class="ok">' + I.tick + '</div><h1>Your Boost is on</h1><p class="bx-lead">' + esc(p.name) + ' for ' + esc(L().name) + '. We have emailed your receipt.</p></div>' +
      '<ol class="bx-steps" aria-label="What happens next">' +
      '<li class="on"><span class="dot">' + I.tick + '</span><span><b>Payment received</b><span>£' + p.price + ', paid once</span></span></li>' +
      '<li><span class="dot">' + I.clock + '</span><span><b>First posts being written</b><span>BookHomes AI uses your settings and listing facts.</span></span></li>' +
      '<li><span class="dot">' + I.chart + '</span><span><b>Results start to show</b><span>Views, clicks and enquiries appear as posts go out.</span></span></li></ol>' +
      '<p class="bx-note" style="text-align:center">You can change keywords, guests and tone at any time. Help: <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a></p>';
  };

  function spark(key) {
    var pts = DAYS.slice(0, 18).map(function (x) { return x[key]; }), mx = Math.max.apply(null, pts) || 1, w = 100, h = 28;
    var xy = pts.map(function (v, i) { return [(i / (pts.length - 1)) * w, h - 2 - (v / mx) * (h - 4)]; });
    var line = xy.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
    return '<svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path class="spa" d="' + line + 'L100 28L0 28Z"/><path class="spk" d="' + line + '"/></svg>';
  }
  function resultsTop(sub) {
    S.tab = "results";
    setBar('<div class="sum"><b>Boost 30</b>Day 18 of 30</div><button class="bx-cta" data-tab="tool">' + I.sliders + 'Adjust</button>');
    return head("picker", "Your listings") + listingHead(sub) + tabs();
  }
  R.results = function () {
    var tv = 0, tc = 0, te = 0;
    DAYS.forEach(function (x) { tv += x.v; tc += x.c; });
    POSTS.forEach(function (p) { te += p.e; });
    var mx = Math.max.apply(null, DAYS.map(function (x) { return x.v; }));
    var bars = DAYS.map(function (x, i) {
      if (!x.past) return '<span class="b fut"><i style="height:100%"></i></span>';
      return '<span class="b"><i style="height:' + ((x.v - x.c) / mx * 100).toFixed(1) + '%"></i><i class="c" style="height:' + (x.c / mx * 100).toFixed(1) + '%"></i></span>';
    }).join("");
    var pmx = POSTS[0].v;
    return resultsTop("Boost 30, day 18 of 30") +
      '<div id="panel" role="tabpanel" aria-labelledby="tab-results">' +
      '<div class="bx-status"><b>18 of 30 posts out</b><span>12 to go, ends 17 Dec</span><span class="bx-prog" role="progressbar" aria-label="Posts sent" aria-valuemin="0" aria-valuemax="30" aria-valuenow="18"><i style="width:60%"></i></span></div>' +
      '<div class="bx-kpis">' +
      '<div class="bx-kpi"><div class="k">Views</div><div class="v">' + tv.toLocaleString("en-GB") + '</div>' + spark("v") + '</div>' +
      '<div class="bx-kpi"><div class="k">Clicks to listing</div><div class="v">' + tc + '</div>' + spark("c") + '</div>' +
      '<div class="bx-kpi"><div class="k">Enquiries</div><div class="v">' + te + '</div><svg viewBox="0 0 100 28" aria-hidden="true"></svg></div></div>' +
      '<section class="bx-card bx-chart"><div class="bx-ch-top"><h2>Last 30 days</h2><div class="bx-legend" aria-hidden="true"><span><i style="background:#a8cbb6"></i>Views</span><span><i style="background:#1f4d3a"></i>Clicks</span></div></div>' +
      '<div class="bx-bars" role="img" aria-label="Views per day rose from about 20 to about 60 over 18 days. ' + tc + ' clicks in total. The last 12 days are still to come.">' + bars + '</div>' +
      '<div class="bx-axis" aria-hidden="true"><span>18 Nov</span><span>Today</span><span>17 Dec</span></div></section>' +
      '<section class="bx-card" style="margin-top:14px"><h2>Your posts</h2><p class="hint">Best first. Bar shows views.</p><div class="bx-posts">' +
      POSTS.map(function (p) {
        return '<div class="bx-post"><span class="t">' + esc(p.t) + '</span><span class="d">' + esc(p.d) + '</span>' +
          '<span class="n"><span><b>' + p.v + '</b>views</span><span><b>' + p.c + '</b>clicks</span><span><b>' + p.e + '</b>enquiries</span></span><span class="hb" aria-hidden="true"><i style="width:' + (p.v / pmx * 100).toFixed(0) + '%"></i></span></div>';
      }).join("") + '</div><button class="bx-btn2 bx-more">Show all 18 posts</button></section>' +
      '<p class="bx-honest">Views and clicks are counted by BookHomes. Enquiries are messages sent from your listing after a click on a post. We never promise rankings or bookings.</p></div>';
  };
  R.empty = function () {
    return resultsTop(PLANS[S.plan].name + ", day 1") + '<div id="panel" role="tabpanel" aria-labelledby="tab-results">' +
      '<div class="bx-state"><div class="ic">' + I.clock + '</div><h2>Your first posts are on the way</h2><p>Results show here as soon as the first post goes out. Nothing to do in the meantime.</p><button class="bx-btn2" data-tab="tool">Check your settings</button></div></div>';
  };
  R.loading = function () {
    return resultsTop("Boost 30, day 18 of 30") + '<div id="panel" role="tabpanel" aria-labelledby="tab-results" aria-busy="true"><p class="bx-sr">Loading results</p>' +
      '<div class="bx-skel" style="height:64px;margin-top:18px"></div><div class="bx-kpis">' + '<div class="bx-skel" style="height:104px"></div>'.repeat(3) + '</div>' +
      '<div class="bx-skel" style="height:220px;margin-top:14px"></div><div class="bx-skel" style="height:260px;margin-top:14px"></div></div>';
  };
  R.error = function () {
    return resultsTop("Boost 30, day 18 of 30") + '<div id="panel" role="tabpanel" aria-labelledby="tab-results">' +
      '<div class="bx-state err" role="alert"><div class="ic">' + I.alert + '</div><h2>We could not load your results</h2><p>Your Boost is still running. Check your connection and try again. If it keeps happening, email <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a>.</p><button class="bx-btn2" data-go="results">Try again</button></div></div>';
  };

  /* ---------- render + events ---------- */
  var NAV = [["picker", "1 Listing"], ["choose", "2 Choose"], ["tool", "3 Tool"], ["prompt", "4 Prompt"], ["paid", "5 Paid"], ["results", "6 Results"], ["empty", "Empty"], ["loading", "Loading"], ["error", "Error"]];
  function render(focus) {
    main.innerHTML = R[S.screen]();
    $("#bxpNav").innerHTML = '<b>Design preview, example data</b>' + NAV.map(function (n) { return '<button data-go="' + n[0] + '"' + (S.screen === n[0] ? ' aria-current="true"' : "") + '>' + n[1] + '</button>'; }).join("");
    if (focus) { main.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }
  function go(s) { S.screen = s; render(true); var h = $("h1", main); say(h ? h.textContent : s); }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-go],[data-tab],[data-del],[data-sug],[data-aud],[data-start]");
    if (!t || t.getAttribute("aria-disabled") === "true") return;
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.tab) { var tb = t.dataset.tab; go(tb === "results" ? (S.screen === "empty" || S.screen === "paid" ? "empty" : "results") : tb); var f = $('[data-tab="' + tb + '"][role="tab"]'); if (f) f.focus(); return; }
    if (t.dataset.del) { var k = t.dataset.del, v = S[k].splice(+t.dataset.i, 1)[0]; render(); say("Removed " + v); var nx = $('[data-del="' + k + '"]') || $('[data-add="' + k + '"] input'); if (nx) nx.focus(); return; }
    if (t.dataset.sug) { var sv = S.suggest.splice(+t.dataset.sug, 1)[0]; S.target.push(sv); render(); say("Added " + sv); var ns = $("[data-sug]") || $("#addT"); if (ns) ns.focus(); return; }
    if (t.dataset.aud) { var a = t.dataset.aud; S.aud[a] = !S.aud[a]; t.setAttribute("aria-pressed", S.aud[a]); return; }
    if (t.dataset.start) { var ta = $("#bxTa"); ta.value = (ta.value ? ta.value.replace(/\s*$/, "") + " " : "") + t.dataset.start + "."; ta.dispatchEvent(new Event("input")); ta.focus(); }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest("[data-add]"); if (!f) return; e.preventDefault();
    var inp = $("input", f), v = inp.value.trim().replace(/\s+/g, " ").slice(0, 60), k = f.dataset.add;
    if (!v || S[k].some(function (x) { return x.toLowerCase() === v.toLowerCase(); })) { inp.value = ""; return; }
    S[k].push(v); render(); say("Added " + v); $('[data-add="' + k + '"] input').focus();
  });
  document.addEventListener("change", function (e) {
    if (e.target.name === "plan") { S.plan = e.target.value; render(); $('input[name="plan"]:checked').focus(); }
    if (e.target.name === "tone") S.tone = e.target.value;
  });
  document.addEventListener("input", function (e) {
    if (e.target.id === "bxTa") { S.prompt = e.target.value; $("#taCount").textContent = S.prompt.length + " / 600"; }
  });
  document.addEventListener("keydown", function (e) { // arrow keys move between tabs
    var t = e.target; if (t.getAttribute("role") !== "tab" || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    var all = [].slice.call(document.querySelectorAll('[role="tab"]')), i = all.indexOf(t), n = all[(i + (e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length];
    e.preventDefault(); n.click();
  });
  var q = (location.hash || "").slice(1);
  if (R[q]) S.screen = q;
  if (q === "paid" || q === "empty") S.tab = "results";
  render();
})();
