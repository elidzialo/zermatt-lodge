#!/usr/bin/env python3
"""Build guide pages: content/pages/*.md -> guides/<slug>/index.html, guides/index.html, sitemap.xml.
Links to guides that are not written yet are turned into plain text, so nothing 404s.
Set DOMAIN below (or env SITE_DOMAIN) once the domain is chosen."""
import csv, html, json, os, re, glob, hashlib
import markdown, yaml

ROOT = os.path.dirname(os.path.abspath(__file__))
DOMAIN = os.environ.get("SITE_DOMAIN", "https://bookhomes.co.uk").rstrip("/")
TPL = open(os.path.join(ROOT, "design/guide-template.html"), encoding="utf-8").read()
TPL = re.sub(r"<!--.*?-->\s*", "", TPL, count=1, flags=re.S)  # template docs comment: not shipped to visitors
# Move shared CSS + icon sprite out of each guide page into cached files
os.makedirs(os.path.join(ROOT, "assets"), exist_ok=True)
_css = re.search(r"<style[^>]*>(.*?)</style>", TPL, re.S)
open(os.path.join(ROOT, "assets/guide.css"), "w", encoding="utf-8").write(_css.group(1).strip() + "\n")
_css_v = hashlib.md5(_css.group(1).strip().encode()).hexdigest()[:8]  # cache-busting: /assets is cached for a week
TPL = TPL.replace(_css.group(0), f'<link rel="stylesheet" href="/assets/guide.css?v={_css_v}">')
_spr = re.search(r'<svg[^>]*(?:width="0"|display:none)[^>]*>.*?</svg>', TPL, re.S)
if _spr:
    sym = _spr.group(0)
    sym = re.sub(r"^<svg[^>]*>", '<svg xmlns="http://www.w3.org/2000/svg">', sym)
    open(os.path.join(ROOT, "assets/icons.svg"), "w", encoding="utf-8").write(sym + "\n")
    TPL = TPL.replace(_spr.group(0), "")
    TPL = re.sub(r'(<use[^>]*href=")#', r'\1/assets/icons.svg#', TPL)
CDN = "https://assets.guesty.com/image/upload/w_1600,q_auto,f_auto/listing_images_s3/production/property-photos/37a2d888023082c29b1226d40db536d063d294d85294dec4/6ad9acf9b28235001aefaaed/"
PHOTOS = ["c8d1f216-a703-42-FWn85","e170d7e1-d3ef-4d-ixjYf","c08747f9-8543-49-NzG8z","2c4e59c1-658f-4a-TUyeY","16f2ba43-e66f-45-ClIDR","499d78d6-787f-42-f3HjY","31705f0b-14e0-4d-ZGX04","f191e01b-94eb-47-v15NJ","44fa5ff3-6c69-4c-4onXa","ee9c770c-7a3e-4f-uH1ZG"]

# Alt text for the hero photos (same captions as the homepage gallery)
PHOTO_ALT = {
    "c8d1f216-a703-42-FWn85": "Front of Zermatt Lodge, a 4-bedroom house in Liverpool",
    "e170d7e1-d3ef-4d-ixjYf": "Living room with 55-inch Smart TV at Zermatt Lodge, Liverpool",
    "c08747f9-8543-49-NzG8z": "Living room seating area at Zermatt Lodge holiday house",
    "2c4e59c1-658f-4a-TUyeY": "Games room with pool table at Zermatt Lodge, Liverpool",
    "16f2ba43-e66f-45-ClIDR": "Pool table and board games in the games room at Zermatt Lodge",
    "499d78d6-787f-42-f3HjY": "Big fitted kitchen at Zermatt Lodge, Liverpool",
    "31705f0b-14e0-4d-ZGX04": "Kitchen worktops and appliances at Zermatt Lodge",
    "f191e01b-94eb-47-v15NJ": "Dining room with table for group meals at Zermatt Lodge",
    "44fa5ff3-6c69-4c-4onXa": "Dining table set for seven guests at Zermatt Lodge",
    "ee9c770c-7a3e-4f-uH1ZG": "King master bedroom at Zermatt Lodge, Liverpool",
}
def hero_srcset(photo):
    return ", ".join(f"{CDN.replace('w_1600', f'w_{w}')}{photo} {w}w" for w in (480, 800, 1200, 1600))

import build_listings
from bh_icons import sprite as _sprite
SITE_HEADER = _sprite(["menu", "user"]) + build_listings.header("page")
SITE_FOOTER = build_listings.footer()
TPL = TPL.replace("</head>", f'<link rel="stylesheet" href="/assets/bh-chrome.css?v={build_listings.asset_v("bh-chrome.css")}">\n</head>', 1)
TPL = TPL.replace("</head>", f'<script src="/assets/bh-track.js?v={build_listings.asset_v("bh-track.js")}" defer></script>\n</head>', 1)
TPL = TPL.replace("{{SITE_HEADER}}", SITE_HEADER).replace("{{SITE_FOOTER}}", SITE_FOOTER)

topics = {r["slug"]: r for r in csv.DictReader(open(os.path.join(ROOT, "content/topic-map.csv"), encoding="utf-8"))}
pages = {}
for f in sorted(glob.glob(os.path.join(ROOT, "content/pages/*.md"))):
    raw = open(f, encoding="utf-8").read()
    _, fm, body = raw.split("---", 2)
    meta = yaml.safe_load(fm)
    pages[meta["slug"]] = (meta, body)
published = set(pages)

def esc(s): return html.escape(str(s), quote=True)

def fix_links(h):
    def rep(m):
        slug = m.group(2).strip("/")
        return m.group(0) if slug in published else m.group(3)
    return re.sub(r'<a href="(/guides/([^"#?]+)[^"]*)">(.*?)</a>', rep, h)

def card(slug):
    meta = pages[slug][0]
    t = topics.get(slug, {})
    cat = (t.get("cluster") or "Guide").replace("-", " ").capitalize()
    summ = t.get("angle") or meta["meta_description"]
    return (f'<a class="guide" href="/guides/{slug}"><span class="art"><svg aria-hidden="true"><use href="/assets/icons.svg#i-pin"/></svg></span>'
            f'<span class="body"><span class="eyebrow">{esc(cat)}</span><h3>{esc(meta["title"])}</h3><p>{esc(summ)}</p>'
            f'<span class="more">Read guide ›</span></span></a>')

def related_for(slug, meta):
    rel = [s for s in (meta.get("related") or []) if s in published and s != slug]
    cl = topics.get(slug, {}).get("cluster")
    for s in pages:
        if len(rel) >= 3: break
        if s != slug and s not in rel and topics.get(s, {}).get("cluster") == cl: rel.append(s)
    for s in pages:
        if len(rel) >= 3: break
        if s != slug and s not in rel: rel.append(s)
    return rel[:3]

# Topic clusters, in the order shown on the hub. Several topic-map clusters can share one hub section.
CLUSTERS = [
    ("work-stays", "Contractor, business and work stays", ["work-stays"]),
    ("groups-families", "Group and family stays", ["groups-families", "comparisons"]),
    ("hospitals", "Hospital visits and medical stays", ["hospitals"]),
    ("racing", "Aintree and the Grand National", ["racing"]),
    ("football", "Football, Anfield and Everton", ["football"]),
    ("venues-events", "Events, venues, weddings and graduations", ["venues-events"]),
    ("transport", "Getting to and around Liverpool", ["transport"]),
    ("things-to-do", "Things to do and seasonal trips", ["things-to-do", "seasonal"]),
    ("practical", "Relocation, insurance and renovation stays", ["practical"]),
    ("hosting", "For hosts: listing your home", ["hosts"]),
    ("ai-search", "For hosts: AI search and visibility", ["ai-search"]),
]
def cluster_of(slug):
    c = topics.get(slug, {}).get("cluster")
    for anchor, label, members in CLUSTERS:
        if c in members:
            return anchor, label, members
    return None

def cluster_html(slug):
    cl = cluster_of(slug)
    if not cl:
        return ""
    anchor, label, members = cl
    sibs = [s for s in pages if s != slug and topics.get(s, {}).get("cluster") in members]
    if not sibs:
        return ""
    items = "".join(f'<li><a href="/guides/{s}">{esc(pages[s][0]["title"])}</a></li>' for s in sibs)
    return (f'<nav class="cluster" aria-labelledby="clH"><h3 id="clH">More guides: {esc(label)}</h3><ul>{items}</ul>'
            f'<a class="all" href="/guides#{anchor}">All guides by topic ›</a></nav>')

def hub_body():
    jump, secs = [], []
    for anchor, label, members in CLUSTERS:
        sl = [s for s in pages if topics.get(s, {}).get("cluster") in members]
        if not sl:
            continue
        jump.append(f'<li><a href="#{anchor}">{esc(label)}</a></li>')
        items = "".join(f'<li><a href="/guides/{s}">{esc(pages[s][0]["title"])}</a><span>{esc(topics.get(s, {}).get("angle") or pages[s][0]["meta_description"])}</span></li>' for s in sl)
        secs.append(f'<h2 id="{anchor}">{esc(label)}</h2><ul class="hub-list">{items}</ul>')
    rest = [s for s in pages if not cluster_of(s)]
    if rest:
        items = "".join(f'<li><a href="/guides/{s}">{esc(pages[s][0]["title"])}</a></li>' for s in rest)
        secs.append(f'<h2 id="more">More guides</h2><ul class="hub-list">{items}</ul>')
    # optimiser 4 Dec 2026: the hub used to say "our guides start with Liverpool" and list every focus area, including
    # areas with no homes yet (noindex hubs). Most homes and half the guides are now Greater Manchester, so the intro is
    # neutral, only areas with live, indexed hubs are linked, and Greater Manchester guides get their own section.
    import bh_areas
    try:
        _L = [dict(x) for x in json.load(open(os.path.join(ROOT, "data/listings.json"), encoding="utf-8"))["listings"]]
    except Exception:
        _L = []
    bh_areas.extend(_L)
    live = [(a, n) for a, n, idx in bh_areas.status(_L) if n and idx]
    areas = ", ".join(f'<a href="{bh_areas.url(a)}">{esc(a["name"])}</a> ({build_listings.plural(n, "home")})' for a, n in live)
    gm = [s for s in pages if guide_region(*pages[s]) == "manchester" and topics.get(s, {}).get("cluster") not in HOST_CLUSTERS
          and not any(re.search(t[1], f'{pages[s][0]["title"]} {pages[s][0]["h1"]}', re.I) for t in _TOWN_HUBS)]  # Halifax is not Greater Manchester
    gm_sec = ""
    if gm:
        items = "".join(f'<li><a href="/guides/{s}">{esc(pages[s][0]["title"])}</a><span>{esc(topics.get(s, {}).get("angle") or pages[s][0]["meta_description"])}</span></li>' for s in gm)
        jump.insert(0, '<li><a href="#manchester">Greater Manchester guides</a></li>')
        gm_sec = f'<h2 id="manchester">Greater Manchester guides</h2><ul class="hub-list">{items}</ul>'
    return ('<p>Local stay guides from Book Homes for Greater Manchester and Liverpool, written for families, groups, '
            'hospital visitors, work crews and hosts. Each guide links to homes you can book direct with the host.</p>'
            + (f'<p>Homes by area: {areas}.</p>' if areas else "")
            + f'<h2 id="liverpool">Guides by topic</h2><p>Pick a topic:</p>'
            f'<ul class="hub-jump">{"".join(jump)}</ul>' + gm_sec + "".join(secs))

def quick_answer_html(meta, body_html):
    """Short 'Quick answer' box at the top of a guide: front-matter quick_answer, else the first paragraph."""
    qa = str(meta.get("quick_answer") or "").strip()
    if qa:
        text = esc(qa)
    else:
        m = re.search(r"<p>(.*?)</p>", body_html, re.S)
        if not m:
            return ""
        text = m.group(1).strip()
    return season_note_html(meta) + f'<div class="quick-answer" role="note" aria-label="Quick answer"><p class="qa-label">Quick answer</p><p>{text}</p></div>'

def season_note_html(meta):
    """Seasonal guides (optimiser, 26 Dec 2026): front matter `season_end: YYYY-MM-DD` and `season_note` (one line,
    markdown links allowed). From the day after season_end the note shows above the quick answer, so a reader landing
    on a Christmas guide in January sees at once that the dates are over, without the guide being rewritten or removed."""
    import datetime
    end, note = meta.get("season_end"), str(meta.get("season_note") or "").strip()
    if not end or not note:
        return ""
    if isinstance(end, str):
        end = datetime.date.fromisoformat(end)
    if datetime.date.today() <= end:
        return ""
    inner = re.sub(r"^<p>|</p>$", "", fix_links(markdown.markdown(note)).strip())
    return f'<div class="season-note" role="note"><p class="qa-label">Season update</p><p>{inner}</p></div>'

def strip_empty_faq(h):
    """Drop the FAQ section when a page has no questions (no empty heading, no empty FAQPage)."""
    return re.sub(r'\s*<section class="wrap sec" aria-labelledby="faqH">.*?</section>', "", h, count=1, flags=re.S)

# ---- Region-aware guide chrome (optimiser, 1 Dec 2026). The template is written for Liverpool (Zermatt Lodge photo,
# "Liverpool guides" labels, Liverpool CTA). Greater Manchester guides get Manchester labels, a hero photo and side card
# from a home listed in that area (rotated by slug among the top-ranked whole homes, so no one host gets every guide),
# and a link to the area hub. Guides with no place focus (host, AI search, general work-stay topics) get neutral labels,
# and host topics get a "list your home" call to action. Front matter `region: liverpool|manchester|general` overrides.
_GM = r"\b(manchester|prestwich|salford|bolton|bury|stockport|wigan|oldham|rochdale|trafford|crumpsall|whitefield|heaton park|ramsbottom|dunham|bridgewater|mediacity|altrincham|cheetham)\b"
_LV = r"\b(liverpool|anfield|aintree|merseyside|everton|wirral)\b"
def guide_region(meta, body):
    if meta.get("region") in ("liverpool", "manchester", "general"):
        return meta["region"]
    head = f'{meta["title"]} {meta["h1"]}'
    if any(re.search(t[1], head, re.I) for t in _TOWN_HUBS):
        return "manchester"  # northern town outside Merseyside (Halifax): the regional path with its own town's homes
    gh, lh = len(re.findall(_GM, head, re.I)), len(re.findall(_LV, head, re.I))
    if lh and not gh: return "liverpool"
    if gh and not lh: return "manchester"
    if gh and lh: return "general"
    g, l = len(re.findall(_GM, body, re.I)), len(re.findall(_LV, body, re.I))
    if g >= 3 and g > 2 * l: return "manchester"
    if l >= 3 and l > 2 * g: return "liverpool"
    return "general"

def _gm_homes():
    try:
        L = json.load(open(os.path.join(ROOT, "data/listings.json"), encoding="utf-8"))["listings"]
    except Exception:
        return []
    L = [dict(x) for x in L]
    build_listings.page_paths(L)
    return build_listings.ranked(L)
ALL_HOMES = _gm_homes()
GM_HOMES = [x for x in ALL_HOMES if "city-manchester" in build_listings.listing_tags(x)]
try:
    _SCORES = {k: v.get("score", 0) for k, v in json.load(open(os.path.join(ROOT, "data/listing-tips.json"), encoding="utf-8"))["listings"].items()}
except Exception:
    _SCORES = {}
# towns outside Greater Manchester whose guides read as "manchester" (their bodies mention Manchester trains):
# a guide naming the town shows that town's homes and hub, not Manchester's (19 Dec 2026)
_TOWN_HUBS = [("halifax", r"\b(halifax|calderdale|piece hall|shibden)\b", "Halifax"),
              # London (24 Dec 2026): its guides showed Zermatt Lodge in Liverpool; with no London home live they get a
              # "taking hosts in London" card instead of a home (gm_pick returns home None)
              ("london", r"\b(london|canary wharf|isle of dogs|golders green|stamford hill)\b", "London")]
_HUBS = [("prestwich", r"\b(prestwich|whitefield|heaton park)\b", "Prestwich"), ("salford", r"\b(salford|mediacity|ordsall)\b", "Salford")]

def gm_pick(slug, head):
    """(home, hub_url, hub_name, hub_count) for a Greater Manchester guide, or None. The area hub is the one the guide's
    slug or title names (Prestwich, Salford), else Manchester as a whole. A guide naming a town in _TOWN_HUBS
    (Halifax) gets that town's homes and hub instead."""
    for t in _TOWN_HUBS:
        if re.search(t[1], slug.replace("-", " ") + " " + head, re.I):
            pool = [x for x in ALL_HOMES if f"city-{t[0]}" in build_listings.listing_tags(x) and x.get("photos")]
            return (pool[0] if pool else None), f"/stays-in/{t[0]}", t[2], len(pool)
    if not GM_HOMES:
        return None
    hub, name, pool = "manchester", "Manchester", GM_HOMES
    for h in _HUBS:
        if re.search(h[1], slug.replace("-", " ") + " " + head, re.I):
            sub = [x for x in GM_HOMES if f"city-{h[0]}" in build_listings.listing_tags(x)]
            if len(sub) >= 2:
                hub, name, pool = h[0], h[2], sub
            break
    cands = [x for x in pool if x.get("property_type") in ("house", "flat") and len(x.get("photos") or []) >= 5
             and _SCORES.get(str(x["id"]), 0) >= 60]  # listing quality score (scripts/listing_quality.py)
    if re.search(r"kosher|shabbat|chanukah|pesach|simcha|jewish", slug):
        kos = lambda xs: [x for x in xs if {"kosher-kitchen", "shabbat-friendly"} & set(build_listings.listing_tags(x)) and x.get("photos") and _SCORES.get(str(x["id"]), 0) >= 60]
        cands = kos(cands) or kos(GM_HOMES) or cands
    cands = cands[:6] or pool[:6]
    home = cands[int(hashlib.md5(slug.encode()).hexdigest(), 16) % len(cands)]
    return home, f"/stays-in/{hub}", name, len(pool)

HOST_CLUSTERS = ("hosts", "ai-search")
_HOST_CTA = ('<aside class="cta-band" aria-label="List your home on Book Homes">\n          <div>\n            <h2 class="serif">Host a home in the UK?</h2>\n'
             '            <p>List it on Book Homes and take bookings direct, with your own prices and calendar.</p>\n          </div>\n'
             '          <div class="cta-acts"><a class="btn amber" href="/become-a-host">List your home</a><a class="btn ghost" href="/hosts">How hosting works</a></div>\n        </aside>')

def _mbar(out, title, sub, href, btn):
    """Phone booking bar at the foot of a guide."""
    bar = (f'<div class="mbar">\n  <div><b>{title}</b><span>{sub}</span></div>\n  <div class="r">\n'
           f'    <a class="btn" href="{href}">{btn}</a>\n  </div>\n</div>')
    return re.sub(r'<div class="mbar">.*?\n</div>', lambda m: bar, out, count=1, flags=re.S)

_HOST_CARD = ('<aside class="aside" aria-labelledby="stayH">\n        <div class="card">\n          <div class="in">\n'
              '            <span class="badge">For hosts</span>\n'
              '            <h2 class="serif" id="stayH">List your home on Book Homes</h2>\n'
              '            <p class="sub">Paste your Airbnb link and we copy your listing into a draft, photos included.</p>\n'
              '            <p class="sub">No sign-up or monthly fee. 15% commission only when a guest books (3% for kosher hosts).</p>\n'
              '            <p class="sub">Keep your Airbnb listing: calendar sync closes booked dates on both sites.</p>\n'
              '            <a class="btn block" href="/become-a-host" style="margin-top:16px">List your home</a>\n'
              '            <p class="note"><a href="/hosts">How hosting works</a></p>\n'
              '            <p class="note">Questions? Email <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a></p>\n          </div>\n        </div>\n      </aside>')

def regionalise(out, region, slug, head):
    if topics.get(slug, {}).get("cluster") in HOST_CLUSTERS:
        # host and AI-search guides are read by hosts: a "list your home" card, banner and phone bar, not a guest booking card
        out = re.sub(r'<aside class="aside" aria-labelledby="stayH">.*?</aside>', lambda m: _HOST_CARD, out, count=1, flags=re.S)
        out = re.sub(r'<aside class="cta-band".*?</aside>', lambda m: _HOST_CTA, out, count=1, flags=re.S)
        out = _mbar(out, "Host on Book Homes", "Your prices, your calendar", "/become-a-host", "List your home")
        if region == "liverpool":
            return out
        out = (out.replace('<li><a href="/guides">Liverpool guides</a></li>', '<li><a href="/guides">Guides</a></li>', 1)
                  .replace("By <b>Book Homes</b>, Liverpool guides", "By <b>Book Homes</b>, stay and hosting guides", 1)
                  .replace(">Related Liverpool guides<", ">Related guides<", 1))
        return out
    if region == "liverpool":
        return out
    out = (out.replace('<li><a href="/guides">Liverpool guides</a></li>', '<li><a href="/guides">Guides</a></li>', 1)
              .replace("By <b>Book Homes</b>, Liverpool guides", "By <b>Book Homes</b>, " + ("Manchester guides" if region == "manchester" else "stay and hosting guides"), 1)
              .replace(">Related Liverpool guides<", ">Related guides<", 1))
    if topics.get(slug, {}).get("cluster") in HOST_CLUSTERS:
        out = re.sub(r'<aside class="cta-band".*?</aside>', lambda m: _HOST_CTA, out, count=1, flags=re.S)
        out = _mbar(out, "Host on Book Homes", "Your prices, your calendar", "/become-a-host", "List your home")
    if region != "manchester":
        return out
    pick = gm_pick(slug, head)
    if not pick:
        return out
    h, hub, hub_name, n = pick
    if any(hub == f"/stays-in/{t[0]}" for t in _TOWN_HUBS):
        out = out.replace("By <b>Book Homes</b>, Manchester guides", "By <b>Book Homes</b>, stay and hosting guides", 1)
    if h is None:  # a town we cover with no home live yet: say so, point to all homes and to hosting there
        nm = esc(hub_name)
        card = (f'<aside class="aside" aria-labelledby="stayH">\n        <div class="card">\n          <div class="in">\n'
                f'            <span class="badge">Coming to {nm}</span>\n'
                f'            <h2 class="serif" id="stayH">No homes in {nm} listed yet</h2>\n'
                f'            <p class="sub">We are taking hosts in {nm} now. Homes elsewhere in the UK are booked direct with the host, with total prices and no booking fees.</p>\n'
                f'            <a class="btn block" href="/" style="margin-top:16px">Browse all homes</a>\n'
                f'            <p class="note"><a href="/become-a-host">Host in {nm}? List your home</a></p>\n'
                f'            <p class="note">Questions? Email <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a></p>\n          </div>\n        </div>\n      </aside>')
        out = re.sub(r'<aside class="aside" aria-labelledby="stayH">.*?</aside>', lambda m: card, out, count=1, flags=re.S)
        if topics.get(slug, {}).get("cluster") not in HOST_CLUSTERS:
            out = _mbar(out, f"Hosting in {nm}?", "List your home, no monthly fee", "/become-a-host", "List your home")
            cta = (f'<aside class="cta-band" aria-label="Host a home in {nm}">\n          <div>\n            <h2 class="serif">Own a home in {nm}?</h2>\n'
                   f'            <p>Book Homes is taking hosts in {nm}. List it and take bookings direct, with your own prices and calendar.</p>\n          </div>\n'
                   f'          <div class="cta-acts"><a class="btn amber" href="/become-a-host">List your home</a><a class="btn ghost" href="/">Browse all homes</a></div>\n        </aside>')
            out = re.sub(r'<aside class="cta-band".*?</aside>', lambda m: cta, out, count=1, flags=re.S)
        return out
    title, url = esc(h["title"]), build_listings.listing_url(h)
    where = esc(build_listings.area_name(h) or h.get("city") or hub_name)
    ph = h["photos"][0]["url"]
    small = esc(build_listings.img(ph, 720))
    facts = [f'Sleeps {h["max_guests"]}' if h.get("max_guests") else "",
             build_listings.plural(h["bedrooms"], "bedroom") if h.get("bedrooms") else "",
             build_listings.plural(h["baths"], "bathroom") if h.get("baths") else ""]
    facts = " · ".join(f for f in facts if f)
    price = f'<p class="sub">From {build_listings.money(h["from_price"])} a night, total price shown before you book</p>' if h.get("from_price") else ""
    card = (f'<aside class="aside" aria-labelledby="stayH">\n        <div class="card">\n'
            f'          <div class="thumb"><img src="{small}" alt="{title}, a home on Book Homes in {where}" width="720" height="405" loading="lazy" decoding="async"></div>\n'
            f'          <div class="in">\n            <span class="badge">Book direct with the host</span>\n'
            f'            <h2 class="serif" id="stayH">{title}</h2>\n            <p class="sub">{where}{" · " + facts if facts else ""}</p>\n            {price}\n'
            f'            <a class="btn block" href="{url}" style="margin-top:16px">See this home</a>\n'
            f'            <p class="note"><a href="{hub}">{"See all " + build_listings.plural(n, "home") if n > 1 else "More about staying"} in {esc(hub_name)}</a></p>\n'
            f'            <p class="note">Questions? Email <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a></p>\n          </div>\n        </div>\n      </aside>')
    out = re.sub(r'<aside class="aside" aria-labelledby="stayH">.*?</aside>', lambda m: card, out, count=1, flags=re.S)
    if topics.get(slug, {}).get("cluster") not in HOST_CLUSTERS:
        out = _mbar(out, f"Homes in {esc(hub_name)}", f"{build_listings.plural(n, 'home')} · book direct", hub, "See homes")
    if topics.get(slug, {}).get("cluster") not in HOST_CLUSTERS:
        cta = (f'<aside class="cta-band" aria-label="Homes in {esc(hub_name)}">\n          <div>\n            <h2 class="serif">Need a place to stay in {esc(hub_name)}?</h2>\n'
               f'            <p>{build_listings.plural(n, "home")} listed on Book Homes, booked direct with the host. Total prices, no booking fees.</p>\n          </div>\n'
               f'          <div class="cta-acts"><a class="btn amber" href="{hub}">See homes in {esc(hub_name)}</a><a class="btn ghost" href="/contractors">Work crew stays</a></div>\n        </aside>')
        out = re.sub(r'<aside class="cta-band".*?</aside>', lambda m: cta, out, count=1, flags=re.S)
    return out

urls = [f"{DOMAIN}/", f"{DOMAIN}/guides"]
for slug, (meta, body) in pages.items():
    body = body.replace("](/#book)", "](/zermatt-lodge#book)").replace("](/stays/kosher)", "](/kosher-homes)").replace("](/stays)", "](/)")
    # a bare Airbnb URL as link text runs off the screen at 390px; give it a readable name
    body = re.sub(r"<(https://www\.airbnb\.co\.uk/rooms/1801505261909570677)>", r"[Book Zermatt Lodge on Airbnb](\1)", body)
    body_html = fix_links(markdown.markdown(body, extensions=["tables", "sane_lists"]))
    body_html = re.sub(r"<h1>.*?</h1>", "", body_html, count=1, flags=re.S)
    faqs = meta.get("faqs") or []
    faq_html = "\n".join(f"<details><summary>{esc(q['q'])}</summary><p>{esc(q['a'])}</p></details>" for q in faqs)
    canon = f"{DOMAIN}/guides/{slug}"
    photo = PHOTOS[int(hashlib.md5(slug.encode()).hexdigest(), 16) % len(PHOTOS)]
    hero = CDN + photo
    hero_ss, hero_alt = hero_srcset(photo), PHOTO_ALT.get(photo, "Zermatt Lodge, Liverpool")
    region = guide_region(meta, body)
    _gp = gm_pick(slug, meta["title"] + " " + meta["h1"]) if region == "manchester" else None
    if _gp and _gp[0] and build_listings.SUPA_IMG.match(_gp[0]["photos"][0]["url"]):
        _u = _gp[0]["photos"][0]["url"]
        hero = DOMAIN + build_listings.img(_u, 1600)
        hero_ss = build_listings.srcset(_u, (480, 720, 1080, 1600))
        hero_alt = f'{_gp[0]["title"]}, a home on Book Homes in {build_listings.area_name(_gp[0]) or _gp[0].get("city") or _gp[2]}'
    # optimiser 31 Dec 2026: a town we cover with no live home yet (London) showed a Zermatt Lodge photo, "Zermatt Lodge,
    # Liverpool", at the top of its guides; those guides now have no hero photo and use the Book Homes card for sharing
    no_home_town = bool(_gp) and _gp[0] is None
    if no_home_town:
        hero = f"{DOMAIN}/assets/og-bookhomes.png"
    schema = {"@context": "https://schema.org", "@graph": [
        {"@type": "Article", "headline": meta["h1"], "description": meta["meta_description"], "image": hero,
         "dateModified": str(meta.get("last_updated")), "mainEntityOfPage": canon,
         "author": {"@type": "Organization", "name": "Book Homes"}, "publisher": {"@type": "Organization", "name": "Book Homes"}},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{DOMAIN}/"},
            {"@type": "ListItem", "position": 2, "name": "Guides", "item": f"{DOMAIN}/guides"},
            {"@type": "ListItem", "position": 3, "name": meta["title"], "item": canon}]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q["q"], "acceptedAnswer": {"@type": "Answer", "text": q["a"]}} for q in faqs]}]}
    if not faqs:
        schema["@graph"] = schema["@graph"][:2]
    out = (TPL.replace("{{TITLE}}", esc(meta.get("seo_title") or meta["title"]))  # seo_title: optional short <title> (<= 60 chars)
              .replace("{{META_DESCRIPTION}}", esc(build_listings.meta_cut(meta["meta_description"])))  # full text stays as the intro
              .replace("{{CANONICAL}}", canon)
              .replace("{{H1}}", esc(meta["h1"]))
              .replace("{{BREADCRUMB}}", esc(meta["title"]))
              .replace("{{INTRO}}", esc(meta["meta_description"]))
              .replace("{{HERO_SRCSET}}", hero_ss)
              .replace("{{HERO_ALT}}", esc(hero_alt))
              .replace("{{HERO_IMAGE}}", hero)
              .replace("{{QUICK_ANSWER_HTML}}", quick_answer_html(meta, body_html))
              .replace("{{BODY_HTML}}", body_html)
              .replace("{{FAQ_HTML}}", faq_html)
              .replace("{{RELATED_HTML}}", "\n".join(card(s) for s in related_for(slug, meta)))
              .replace("{{CLUSTER_HTML}}", cluster_html(slug))
              .replace("{{SCHEMA_JSON}}", json.dumps(schema, ensure_ascii=False).replace("</", "<\\/")))
    if not faqs:
        out = strip_empty_faq(out)
    if no_home_town:
        out = re.sub(r'\s*<link rel="preload" as="image"[^>]*>', "", out, count=1)
        out = re.sub(r'\s*<figure class="hero-fig">.*?</figure>', "", out, count=1, flags=re.S)
    out = regionalise(out, region, slug, meta["title"] + " " + meta["h1"])
    assert "{{" not in out, slug
    d = os.path.join(ROOT, "guides", slug); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(out)
    urls.append(canon)

# Guides hub page, built from the same template
hub_meta_desc = "Stay guides for Greater Manchester and Liverpool: hospital visits, family events, match days, contractor and group stays, and guides for hosts."
hub = (TPL.replace("{{TITLE}}", "Stay Guides for Groups, Families and Work Trips | Book Homes")
          .replace("{{META_DESCRIPTION}}", hub_meta_desc).replace("{{CANONICAL}}", f"{DOMAIN}/guides")
          .replace("{{H1}}", "Stay guides for groups, families and work trips")
          .replace("{{BREADCRUMB}}", "All guides").replace("{{INTRO}}", hub_meta_desc)
          .replace("{{HERO_SRCSET}}", hero_srcset(PHOTOS[0]))
          .replace("{{HERO_ALT}}", esc(PHOTO_ALT[PHOTOS[0]]))
          .replace("{{HERO_IMAGE}}", CDN + PHOTOS[0])
          .replace("{{QUICK_ANSWER_HTML}}", "")
          .replace("{{BODY_HTML}}", hub_body())
          .replace("{{FAQ_HTML}}", "")
          .replace("{{RELATED_HTML}}", "").replace("{{CLUSTER_HTML}}", "")
          .replace("{{SCHEMA_JSON}}", json.dumps({"@context": "https://schema.org", "@graph": [
              {"@type": "CollectionPage", "name": "Book Homes stay guides", "url": f"{DOMAIN}/guides", "description": hub_meta_desc,
               "mainEntity": {"@type": "ItemList", "numberOfItems": len(pages), "itemListElement": [
                   {"@type": "ListItem", "position": i, "url": f"{DOMAIN}/guides/{s}", "name": pages[s][0]["title"]} for i, s in enumerate(pages, 1)]}},
              {"@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{DOMAIN}/"},
                  {"@type": "ListItem", "position": 2, "name": "Guides", "item": f"{DOMAIN}/guides"}]}]}, ensure_ascii=False).replace("</", "<\\/")))
hub = strip_empty_faq(hub)
hub = regionalise(hub, "general", "", "")  # neutral "Guides" labels, not "Liverpool guides"
hub = _mbar(hub, "Homes to book direct", "No booking fees", "/", "See homes")
hub = re.sub(r'\s*<section class="related sec".*?</section>', "", hub, count=1, flags=re.S)  # the hub lists every guide by topic above
os.makedirs(os.path.join(ROOT, "guides"), exist_ok=True)
open(os.path.join(ROOT, "guides/index.html"), "w", encoding="utf-8").write(hub)

# llms-full.txt / llms.txt: keep the guide list in step with the published guides (AI assistants read these)
def _llms_guides():
    out = []
    for anchor, label, members in CLUSTERS:
        sl = [x for x in pages if topics.get(x, {}).get("cluster") in members]
        if sl:
            out.append(f"### {label}\n\n" + "\n".join(f"- {pages[x][0]['title']}: {DOMAIN}/guides/{x}" for x in sl))
    rest = [x for x in pages if not cluster_of(x)]
    if rest:
        out.append("### Neighbourhoods, food and more\n\n" + "\n".join(f"- {pages[x][0]['title']}: {DOMAIN}/guides/{x}" for x in rest))
    return "\n\n".join(out) + "\n\n"
_lf = os.path.join(ROOT, "llms-full.txt")
_txt = open(_lf, encoding="utf-8").read()
_m = re.search(r"(## Liverpool guides\n.*?\n)(### .*?)(## Other pages)", _txt, re.S)
if _m:
    _txt = _txt[:_m.start(2)] + _llms_guides() + _txt[_m.start(3):]
    open(_lf, "w", encoding="utf-8").write(_txt)
_l = os.path.join(ROOT, "llms.txt")
_txt = re.sub(r"\[All [0-9+]+ guides by topic\]", f"[All {len(pages)} guides by topic]", open(_l, encoding="utf-8").read())
open(_l, "w", encoding="utf-8").write(_txt)

# Marketplace: "/" (all listings), /<slug> listing pages, kosher landing, host landing, legal pages (build_listings.py)
import subprocess, sys as _sys
subprocess.run([_sys.executable, os.path.join(ROOT, "scripts/listing_quality.py")], check=False)  # host portal tips (assets/listing-tips.json)
urls += build_listings.build()

# BookHomes AI: published host profiles (/ai/p/<slug>, rendered by api/ai-profile.js) go in the sitemap and llms.txt
import bh_ai_site
urls += bh_ai_site.build(build_listings.supabase_config(), DOMAIN)

# Blog: content/blog/*.md -> /blog, /blog/<slug>, categories, /blog/rss.xml (bh_blog.py, plan in docs/blog/PLAN.md)
import bh_blog
_blog = bh_blog.build(TPL, DOMAIN, ROOT, published)
urls += [u for u, _ in _blog]
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
# lastmod: each guide's own last_updated; other pages get the newest guide date (keeps the build deterministic)
_lm = {f"{DOMAIN}/guides/{sl}": str(m.get("last_updated") or "") for sl, (m, _) in pages.items()}
_lm.update({u: d for u, d in _blog})
_lm.update(_sys.modules["bh_seo"].LASTMOD if "bh_seo" in _sys.modules else {})  # Boost posts: their own published date
_newest = max([d for d in _lm.values() if d] or ["2026-11-18"])
sm += [f"  <url><loc>{u}</loc><lastmod>{_lm.get(u) or _newest}</lastmod></url>" for u in dict.fromkeys(urls)]
sm.append("</urlset>")
open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8").write("\n".join(sm) + "\n")
print(f"built {len(pages)} guides + hub, sitemap {len(urls)} urls")

# Copy only the public website into public/ (what Vercel serves). Research, content source,
# booking/supabase code stay in the repo but are NOT published.
import shutil
PUB = os.path.join(ROOT, "public")
shutil.rmtree(PUB, ignore_errors=True)
INDEXNOW_KEY = "00d622ef355b6708bc52633c7be81118"  # IndexNow (Bing, Yandex, Seznam...): key file served at /00d622ef355b6708bc52633c7be81118.txt
for rel in [f"{INDEXNOW_KEY}.txt", "googled6ee9c134120fba4.html", "googlec5a5ee698941ade7.html", "index.html", "404.html", "booking-confirmed.html", "booking-cancelled.html", "robots.txt", "llms.txt", "llms-full.txt", "sitemap.xml", "data/availability.json", "assets", "guides", "admin",
            "stays", "stays-in", "contractors", "long-term-lets", "host", "hosts", "become-a-host", "terms", "privacy", "how-we-rank", "contact", "kosher-homes", "saved", "trips", "ai", "blog"]:
    src = os.path.join(ROOT, rel); dst = os.path.join(PUB, rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    (shutil.copytree if os.path.isdir(src) else shutil.copy2)(src, dst)
# BookHomes AI app (/ai/app); the /ai marketing pages are copied with "ai" when that folder is in the list above
if os.path.isdir(os.path.join(ROOT, "ai", "app")):
    shutil.copytree(os.path.join(ROOT, "ai", "app"), os.path.join(PUB, "ai", "app"), dirs_exist_ok=True)
    _ap = os.path.join(PUB, "ai", "app", "index.html")  # content-hash ?v= so the app updates at once (assets with ?v are cached a year)
    _a = re.sub(r'/assets/((?:ai-app|host-boost)\.(?:js|css))\?v=[^"\']*', lambda m: f"/assets/{m.group(1)}?v={build_listings.asset_v(m.group(1))}", open(_ap, encoding="utf-8").read())
    open(_ap, "w", encoding="utf-8").write(_a)
# Listing pages live at the site root: listings/<slug>/index.html -> public/<slug>/index.html (/<slug>)
for d in sorted(glob.glob(os.path.join(ROOT, "listings", "*"))):
    dst = os.path.join(PUB, os.path.basename(d))
    assert not os.path.exists(dst), f"listing path clashes with a site folder: {dst}"
    shutil.copytree(d, dst)
# host-perf: /host assets get a content-hash ?v= so they can be cached for a year and still update at once
_hp = os.path.join(PUB, "host", "index.html")
if os.path.exists(_hp):
    _h = open(_hp, encoding="utf-8").read()
    _h = re.sub(r'/assets/((?:host[\w-]*|bh-ui|bh-feedback|bh-town)\.(?:js|css))\?v=[^"\']*', lambda m: f"/assets/{m.group(1)}?v={build_listings.asset_v(m.group(1))}", _h)
    open(_hp, "w", encoding="utf-8").write(_h)
_ad = os.path.join(PUB, "admin", "index.html")  # admin: bh-town.js and the admin-*.js panels get a content-hash ?v= too
if os.path.exists(_ad):
    _h = open(_ad, encoding="utf-8").read()
    open(_ad, "w", encoding="utf-8").write(re.sub(r'/assets/(bh-town\.js|admin-[\w-]+\.js)\?v=[^"\']*', lambda m: f"/assets/{m.group(1)}?v={build_listings.asset_v(m.group(1))}", _h))
print("public/ ready")
