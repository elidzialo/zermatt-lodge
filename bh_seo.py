"""SEO Boost guide pages and BookHomes Boost posts (25 / 29 Nov 2026), called by build_listings.build().
Each page carries data-boost-post (the seo_pages id) so assets/bh-track.js can count views and clicks to the listing
(cookie-free, no personal data; docs/ai/BOOST.md).

Published pages come from the bookhomes-seo Edge Function (action=public_pages: only pages an admin approved and the daily
drip has released, listings that are live, never street addresses). Last good copy: data/seo-pages.json (offline builds).

Writes listings/<listing path>/guide/<topic>/index.html  ->  /<listing>/guide/<topic>  (static, indexable, canonical,
FAQPage + BreadcrumbList JSON-LD, clear Book button), adds up to 8 of the answers to the listing page's own FAQ
(and its FAQPage JSON-LD), and a "Guides to this home and area" link list on the listing page.
"""
import html
import json
import os
import re
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, "data/seo-pages.json")
LISTING_FAQ_MAX = 8
# Sitemap lastmod per Boost post URL (the same date the page shows as "Updated" and puts in dateModified). Filled by
# write_pages; build.py reads it so a post's lastmod is its own date, not the newest guide date (research-log #270:
# Google uses lastmod only when it is consistently accurate, and AI crawlers that read sitemaps reach more new pages).
LASTMOD = {}
# Boost posts only (BookHomes admins approve every batch before it goes live). The live text comes from public_pages.
MADE_WITH_AI = "How this guide was made: written with AI from the host's details and BookHomes area data, then checked by the BookHomes team before publishing."


def esc(s):
    return html.escape("" if s is None else str(s), quote=True)


def load(cfg):
    url, key = cfg
    try:
        req = urllib.request.Request(f"{url}/functions/v1/bookhomes-seo?action=public_pages",
                                     headers={"apikey": key, "Accept": "application/json", "User-Agent": "BookHomesBuild/1.0"})
        with urllib.request.urlopen(req, timeout=20) as r:
            data = json.loads(r.read().decode("utf-8"))
        data["pages"] = sorted(data.get("pages") or [], key=lambda p: (int(p["listing_id"]), p.get("published_at") or "", p.get("position") or 0))
        json.dump(data, open(CACHE, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print(f"seo boost: {len(data['pages'])} published guide pages (live)")
    except Exception as e:
        try:
            data = json.load(open(CACHE, encoding="utf-8"))
            print(f"seo boost: live fetch failed ({e.__class__.__name__}); using data/seo-pages.json ({len(data.get('pages') or [])})")
        except FileNotFoundError:
            data = {"pages": []}
            print(f"seo boost: live fetch failed ({e.__class__.__name__}); no cache, no guide pages")
    global MADE_WITH_AI
    MADE_WITH_AI = data.get("made_with_ai") or MADE_WITH_AI
    by = {}
    for p in data.get("pages") or []:
        by.setdefault(int(p["listing_id"]), []).append(p)
    return by


def _url(l, p):
    return f"{l['url']}/guide/{p['topic_slug']}"


def merge(l, ex, seo):
    """Listing extras plus SEO Boost answers in the FAQ and links to the guide pages."""
    pages = [p for p in seo.get(int(l["id"])) or [] if not p.get("noindex")]
    if not pages:
        return ex
    ex = dict(ex)
    faqs = list(ex.get("faqs") or [])
    seen = {f["q"].strip().lower() for f in faqs}
    added = 0
    for p in pages:
        for it in p["items"]:
            if added >= LISTING_FAQ_MAX:
                break
            if it.get("on_listing") and it["q"].strip().lower() not in seen:
                faqs.append({"q": it["q"], "a": it["a"]}); seen.add(it["q"].strip().lower()); added += 1
    ex["faqs"] = faqs
    ex["seo_guides"] = [{"url": _url(l, p), "title": p["title"]} for p in pages]
    return ex


CSS = """<style>
.sg{max-width:760px;margin:0 auto;padding:28px 20px 56px}
.sg .crumb{font-size:14px;color:var(--muted,#6a6a6a);margin-bottom:18px}.sg .crumb a{color:inherit}
.sg h1{font-size:32px;line-height:1.2;letter-spacing:-.01em;margin:0 0 14px}
.sg .lead{font-size:17px;line-height:1.6;margin:0 0 10px}
.sg .src{font-size:13.5px;color:var(--muted,#6a6a6a);margin:0 0 26px}
.sg .by{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;font-size:13.5px;color:var(--muted,#6a6a6a);margin:4px 0 24px}
.sg .by span{display:inline-flex;align-items:center;gap:6px}.sg .by svg{width:15px;height:15px;flex:0 0 15px}
.sg .qa{border-top:1px solid var(--line,#ddd);padding:22px 0}
.sg .qa h2{font-size:21px;line-height:1.3;margin:0 0 10px}
.sg .qa p{font-size:16px;line-height:1.65;margin:0 0 10px}
.sg .cta{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;border:1px solid var(--line,#ddd);border-radius:16px;padding:18px 20px;margin:26px 0}
.sg .cta b{font-size:17px;display:block}.sg .cta span{display:block;font-size:14px;color:var(--muted,#6a6a6a);margin-top:2px}
.sg .bk{display:inline-flex;align-items:center;justify-content:center;min-height:48px;background:#1F4D3A;color:#fff;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:12px}
.sg .bk:hover{background:#173b2c}.sg .bk:focus-visible{outline:3px solid #1F4D3A;outline-offset:3px}
.sg .more h2{font-size:20px;margin:30px 0 12px}
.sg .home{border:1px solid var(--line,#ddd);border-radius:18px;overflow:hidden;margin:0 0 30px;background:#fff}
.sg .home .ph{margin:0}.sg .home .ph a{display:block}
.sg .home .ph img{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;background:var(--line,#eee)}
.sg .home .cta{border:0;border-radius:0;margin:0}
.sg .how{background:#f6f6f4;border-radius:16px;padding:16px 18px;margin:26px 0 0;font-size:14px;line-height:1.55;color:var(--muted,#555)}
.sg .how b{display:block;color:var(--ink,#222);font-size:14.5px;margin-bottom:4px}.sg .how p{margin:0 0 6px}.sg .how p:last-child{margin:0}
@media(max-width:600px){.sg h1{font-size:26px}.sg .cta{padding:16px}.sg .cta .bk{width:100%}}
</style>
"""


def _human(d):
    import datetime
    try:
        x = datetime.date.fromisoformat(d)
        return f"{x.day} {x.strftime('%B %Y')}"
    except ValueError:
        return d


def _paras(t):
    return "".join(f"<p>{esc(x.strip())}</p>" for x in str(t).split("\n") if x.strip())


def photo_alt(l, cap, bl):
    """Alt text from listing facts only: the host's caption when there is one, then '<n>-bedroom <type> in <area>'."""
    title = " ".join(re.sub(r"\s*\|\s*", ", ", str(l.get("title") or "this home")).split()).strip(" ,")
    n = l.get("bedrooms") or 0
    kind = (l.get("property_type") or "home").strip().lower()
    where = bl.area_name(l) or l.get("city") or ""
    desc = (f"{n}-bedroom {kind}" if n else kind) + (f" in {where}" if where else "")
    desc = ("an " if desc[:1] in "aeiou" else "a ") + desc
    cap = " ".join(str(cap or "").split())
    if cap and cap.lower() != str(l.get("title") or "").strip().lower():
        return cap if desc.lower() in cap.lower() else f"{cap}, {desc}"
    return f"{title}, {desc}" if desc.lower() not in title.lower() else title


def photo_html(l, bl):
    """The listing's first real photo (never stock), linked to the listing so a tap counts as a click to the listing."""
    photos = [p for p in (l.get("photos") or []) if p.get("url")]
    if not photos:
        return ""
    p = photos[0]
    ss = bl.srcset(p["url"], (480, 720, 1080))
    return (f'<figure class="ph"><a href="{esc(l["url"])}"><img src="{esc(bl.img(p["url"], 1080))}"'
            + (f' srcset="{esc(ss)}" sizes="(max-width:800px) 100vw, 760px"' if ss else "")
            + f' alt="{esc(photo_alt(l, p.get("caption"), bl))}" width="1080" height="720" decoding="async"></a></figure>')


def write_pages(l, seo, bl):
    """Writes this listing's published guide pages; returns their absolute URLs for the sitemap."""
    pages = seo.get(int(l["id"])) or []
    urls = []
    name = l.get("title") or "this home"
    where = bl.area_name(l) or l.get("city") or ""
    for p in pages:
        path = _url(l, p)
        canon = bl.DOMAIN + path
        items = p["items"]
        updated = (p.get("published_at") or "")[:10]
        graph = [
            {"@type": "FAQPage", "@id": canon + "#faq", "url": canon, "name": p["title"], "inLanguage": "en-GB",
             **({"dateModified": updated} if updated else {}),
             "about": {"@type": "VacationRental", "name": name, "url": bl.DOMAIN + l["url"],
                       **({"image": bl.og_img(l["photos"][0]["url"])} if (l.get("photos") or [{}])[0].get("url") else {})},
             "mainEntity": [{"@type": "Question", "name": it["q"], "acceptedAnswer": {"@type": "Answer", "text": it["a"]}} for it in items]},
            {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Book Homes", "item": bl.DOMAIN + "/"},
                {"@type": "ListItem", "position": 2, "name": name, "item": bl.DOMAIN + l["url"]},
                {"@type": "ListItem", "position": 3, "name": p["title"], "item": canon}]},
        ]
        desc = p.get("meta_description") or bl.cut_words(f"{p['title']}: answers from the host of {name}" + (f", {where}" if where else "") + ".", 155)
        title = p["title"] if len(p["title"]) <= 58 else bl.cut_words(p["title"], 58)
        qa = "".join(f'<section class="qa"><h2>{esc(it["q"])}</h2>{_paras(it["a"])}</section>' for it in items)
        sub = (f"{esc(where)} · " if where else "") + "See photos, live prices and dates"
        cta = (f'<div class="cta"><div><b>{esc(name)}</b><span>{sub}</span></div>'
               f'<a class="bk" href="{esc(l["url"])}">Book {esc(name if len(name) <= 28 else "this home")}</a></div>')
        pic = photo_html(l, bl)
        top = f'<div class="home">{pic}{cta}</div>' if pic else cta  # photo and booking card as one, when there is a photo
        others = [x for x in pages if x is not p and not x.get("noindex")]
        more = ('<section class="more"><h2>More about this home and area</h2><ul class="lguides">' +
                "".join(f'<li><a href="{esc(_url(l, x))}">{bl.icon("book")}<span>{esc(x["title"])}</span></a></li>' for x in others) +
                "</ul></section>") if others else ""
        body = f"""<main class="sg" id="main" data-boost-post="{esc(p.get('id') or '')}" data-listing-url="{esc(l['url'])}">
<nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="{esc(l['url'])}">{esc(name)}</a> / {esc(p['title'])}</nav>
<h1>{esc(p['title'])}</h1>
{f'<p class="lead">{esc(p["intro"])}</p>' if p.get("intro") else ""}
<p class="by"><span>{bl.icon("user")}Answers from the host of {esc(name)}</span>{f"<span>{bl.icon('calendar')}Updated {esc(_human(updated))}</span>" if updated else ""}{f"<span>{bl.icon('sparkle')}Written with AI, checked by BookHomes</span>" if p.get("boost") else ""}</p>
{top}{qa}{cta if len(items) >= 3 else ""}
<aside class="how" aria-label="About this guide"><b>About this guide</b><p>Answers based on what the host of {esc(name)} told us about the home and the area. Please check anything important with the host before you book.</p>{f"<p>{esc(MADE_WITH_AI)}</p>" if p.get("boost") else ""}</aside>
{more}
</main>
"""
        og = None
        photos = l.get("photos") or []
        if photos:
            og = bl.og_img(photos[0]["url"])
        noindex = bool(p.get("noindex"))  # event post after the event: still served, not indexed, not in the sitemap
        page = (bl.head(f"{title} | Book Homes", desc, path, robots="noindex, follow" if noindex else "index, follow", extra=CSS, schema={"@context": "https://schema.org", "@graph": graph}, og_image=og)
                + bl.header("page") + body + bl.footer() + bl.end())
        bl.write(f"listings/{l['path']}/guide/{p['topic_slug']}/index.html", page)
        if not noindex:
            urls.append(canon)
            if updated:
                LASTMOD[canon] = updated
    return urls


def write_unbuilt(listings, seo, bl):
    """Guide pages for live listings that have no static page in this build (their /<slug> is the dynamic listing page)."""
    have = {int(l["id"]) for l in listings}
    urls = []
    for lid, pages in seo.items():
        if lid in have or not pages:
            continue
        p0 = pages[0]
        slug = p0["listing_slug"]
        if slug in bl.RESERVED or os.path.exists(os.path.join(ROOT, slug)):
            continue
        l = {"id": lid, "slug": slug, "path": slug, "url": "/" + slug, "title": p0.get("listing_title") or "this home",
             "area": p0.get("area"), "city": p0.get("city"), "bedrooms": p0.get("listing_bedrooms"), "property_type": p0.get("listing_property_type"),
             "photos": [{"url": p0["listing_photo"], "caption": p0.get("listing_photo_caption")}] if p0.get("listing_photo") else []}
        urls += write_pages(l, seo, bl)
    return urls
