/* BookHomes AI public profile pages: /ai/p/<slug> (vercel.json rewrites here). Server-rendered so search engines and
   AI crawlers read everything without JavaScript: the host's confirmed facts, Q&As, guide answers, links to where guests
   can book (sameAs) and JSON-LD (VacationRental + LodgingBusiness, FAQPage, BreadcrumbList). Only listings whose host
   confirmed the details and published the page are served (bookhomes-ai public_profile); anything else is a 404.
   No reviews or ratings are shown or marked up. No street addresses. */
"use strict";

const SITE = "https://bookhomes.co.uk";
const API = "https://kddhkuwnkkjcnbjegsmc.supabase.co/functions/v1/bookhomes-ai?action=public_profile&slug=";
const KEY = "sb_publishable_zASd1ua4ZuknbOatR4MnTA_nVwqRZlR";
const LINK_LABEL = { airbnb: "Airbnb", booking: "Booking.com", vrbo: "Vrbo", own_site: "Book direct", google: "Google", instagram: "Instagram", facebook: "Facebook" };

function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function nd(s) { return String(s || "").replace(/[\u2013\u2014]/g, "-"); }
function paras(t) { return nd(t).split(/\n{2,}|\r\n\r\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join(""); }
function safeUrl(u) { return /^https:\/\/[^\s"<>]+$/i.test(String(u || "")) ? u : null; }

function page(title, desc, canon, body, jsonld, status) {
  return `<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
${canon ? `<link rel="canonical" href="${esc(canon)}"><meta property="og:url" content="${esc(canon)}">` : ""}
<meta name="robots" content="${status === 200 ? "index, follow, max-snippet:-1" : "noindex"}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/assets/og-bookhomes.png">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/bh.css"><link rel="stylesheet" href="/assets/ai-app.css">
<style>.pf h1{font-size:clamp(26px,5vw,36px);line-height:1.15;margin:18px 0 6px}.pf .sub{color:var(--muted);margin-bottom:14px}
.pf section{background:#fff;border:1px solid var(--line-2);border-radius:16px;padding:18px;margin:0 0 14px}.pf h2{font-size:19px;margin-bottom:8px}
.pf p{margin:0 0 10px;line-height:1.6}.pf ul.am{display:flex;flex-wrap:wrap;gap:6px}.pf ul.am li{background:var(--soft);border-radius:999px;padding:4px 10px;font-size:14px}
.pf .book{display:flex;flex-wrap:wrap;gap:8px}.pf details{border-top:1px solid var(--line-2);padding:10px 0}.pf summary{font-weight:700;cursor:pointer}
.pf .facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.pf .facts div{background:var(--soft);border-radius:12px;padding:10px}.pf .facts b{display:block;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}
.pf footer{font-size:13px;color:var(--muted);padding:12px 0 40px}</style>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>` : ""}
</head><body class="ai"><header class="ai-top"><div class="ai-wrap ai-row"><a class="logo" href="/ai" style="text-decoration:none;font-weight:800;font-size:18px;color:#222">Book<b style="color:#1f4d3a">Homes</b> <i class="ai-badge">AI</i></a></div></header>
<main class="ai-wrap pf">${body}</main></body></html>`;
}

module.exports = async function handler(req, res) {
  const slug = String((req.query && req.query.slug) || "").toLowerCase();
  let data = null;
  if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length <= 80) {
    try {
      const r = await fetch(API + encodeURIComponent(slug), { headers: { apikey: KEY, Accept: "application/json" } });
      if (r.ok) data = await r.json();
    } catch (e) { data = null; }
  }
  if (!data || !data.profile) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=60");
    res.end(page("Page not found | BookHomes AI", "This AI profile page is not available.", "", '<section style="margin-top:24px"><h1>Page not found</h1><p>This profile is not published. <a href="/ai">About BookHomes AI</a></p></section>', null, 404));
    return;
  }
  const p = data.profile, canon = `${SITE}/ai/p/${p.slug}`;
  const kind = [p.bedrooms != null ? (p.bedrooms === 0 ? "Studio" : `${p.bedrooms}-bedroom`) : "", p.type || "short-let home"].filter(Boolean).join(" ");
  const title = nd(`${p.name}${p.area ? ", " + p.area : ""} | ${kind}`);
  const desc = nd((p.description || p.special || `${p.name}, a ${kind}${p.area ? " in " + p.area : ""}.`).replace(/\s+/g, " ").slice(0, 155));
  const links = Object.entries(p.links || {}).map(([k, u]) => [k, safeUrl(u)]).filter(([k, u]) => u && LINK_LABEL[k]);
  const book = links.filter(([k]) => ["own_site", "airbnb", "booking", "vrbo"].includes(k));
  let b = `<h1>${esc(nd(p.name))}</h1><p class="sub">${esc(kind)}${p.area ? " in " + esc(p.area) : ""}${p.max_guests ? ` · sleeps ${esc(p.max_guests)}` : ""}</p>`;
  if (book.length) b += `<section><h2>Where to book</h2><div class="book">${book.map(([k, u]) => `<a class="btn${k === "own_site" ? "" : " ghost"}" href="${esc(u)}" rel="noopener">${esc(LINK_LABEL[k])}</a>`).join("")}</div></section>`;
  b += `<section><h2>About this home</h2>${paras(p.description) || `<p>${esc(desc)}</p>`}${p.special ? paras(p.special) : ""}</section>`;
  const facts = [["Type", kind], ["Area", p.area], ["Sleeps", p.max_guests], ["Check-in", p.check_in], ["Check-out", p.check_out]].filter(([, v]) => v != null && v !== "");
  if (facts.length) b += `<section><h2>Key facts</h2><div class="facts">${facts.map(([k, v]) => `<div><b>${esc(k)}</b>${esc(nd(v))}</div>`).join("")}</div></section>`;
  if ((p.best_for || []).length) b += `<section><h2>Good for</h2><p>${esc(nd(p.best_for.join(", ")).replace(/^./, (c) => c.toUpperCase()))}.</p></section>`;
  if ((p.amenities || []).length) b += `<section><h2>Amenities</h2><ul class="am">${p.amenities.map((a) => `<li>${esc(nd(a))}</li>`).join("")}</ul></section>`;
  if ((p.nearby || []).length || p.transport || p.parking) b += `<section><h2>Nearby and getting around</h2>${(p.nearby || []).length ? `<ul style="list-style:disc;padding-left:18px">${p.nearby.map((n) => `<li><b>${esc(nd(n.name))}</b>${n.how ? ": " + esc(nd(n.how)) : ""}</li>`).join("")}</ul>` : ""}${p.transport ? paras(p.transport) : ""}${p.parking ? `<p><b>Parking:</b> ${esc(nd(p.parking))}</p>` : ""}</section>`;
  if (p.house_rules) b += `<section><h2>House rules</h2>${paras(p.house_rules)}</section>`;
  if ((data.faqs || []).length) b += `<section><h2>Questions guests ask</h2>${data.faqs.map((f) => `<details><summary>${esc(nd(f.q))}</summary><p>${esc(nd(f.a))}</p></details>`).join("")}</section>`;
  for (const g of data.guides || []) b += `<section><h2>${esc(nd(g.title))}</h2>${g.intro ? paras(g.intro) : ""}${(g.items || []).map((it) => `<h3 style="font-size:16px;margin:10px 0 4px">${esc(nd(it.q))}</h3>${paras(it.a)}`).join("")}</section>`;
  b += `<footer>Details provided and confirmed by the host. Last updated ${esc(new Date(p.updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }))}. Profile made with <a href="/ai">BookHomes AI</a>. Report a problem: <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a></footer>`;
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600");
  res.end(page(title, desc, canon, b, data.jsonld, 200));
};
