"""BookHomes blog (30 Nov 2026): content/blog/*.md -> blog/<slug>/index.html, /blog (paginated),
/blog/category/<cat> (paginated), /blog/rss.xml. Called from build.py with the guide template (TPL) after the
site header and footer are in it. Returns [(url, lastmod)] for the sitemap.

Front matter per post: slug, title, seo_title (<= 60 chars), h1, meta_description, category (hosting | ai | guests | news),
date (published), last_updated, keyword, quick_answer, related (blog or guide slugs), faqs [{q, a}],
sources [{title, url}]. Editorial calendar: docs/blog/PLAN.md.
Copy rules: no em or en dashes, no phone numbers, honest claims only (see PLAN.md)."""
import datetime, html, json, os, re, glob
import markdown, yaml


def _meta_cut(t):
    from build_listings import meta_cut  # whole sentences up to 158 characters (same rule as guides)
    return meta_cut(t)

PER_PAGE = 12
AUTHOR = "BookHomes team"
CATS = {
    "hosting": ("Hosting", "Practical guides for UK hosts and landlords: listing on more than one site, fees, calendars, payouts and the rules."),
    "ai": ("AI and visibility", "How guests find homes through Google and AI assistants, and how BookHomes AI helps hosts get found."),
    "guests": ("Guides for guests", "Seasonal ideas and practical tips for booking a whole home in our areas."),
    "news": ("News", "What is new on BookHomes."),
}
CTA = {
    "hosting": ("List your home on BookHomes", "Free to list. You pay commission only when a guest books. Import your Airbnb listing in one click and keep your calendars in sync.",
                [("/become-a-host", "List your property", "amber"), ("/hosts", "How hosting works", "ghost")]),
    "ai": ("Help guests and AI assistants find your home", "BookHomes AI writes and publishes posts about your listing and area, so search engines and AI assistants have more to go on. No ranking promises.",
           [("/ai", "See BookHomes AI", "amber"), ("/become-a-host", "List your property", "ghost")]),
    "guests": ("Find a whole home for your trip", "Book direct with the host. Every price is the total for the stay, with no guest booking fees.",
               [("/", "Browse homes", "amber"), ("/stays-in", "Homes by area", "ghost")]),
    "news": ("List your home on BookHomes", "Free to list. You pay commission only when a guest books.",
             [("/become-a-host", "List your property", "amber"), ("/", "Browse homes", "ghost")]),
}
CSS = """<style>
.bl-meta{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;color:var(--muted);font-size:14px;margin-top:14px}
.bl-meta a{color:inherit}
.bl-chips{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0!important;margin:0 0 8px}
.bl-chips a{display:inline-block;padding:8px 14px;border:1px solid var(--line);border-radius:999px;text-decoration:none;font-size:14.5px;font-weight:600;color:var(--ink)}
.bl-chips a[aria-current="page"]{background:var(--brand);border-color:var(--brand);color:#fff}
.bl-list{list-style:none;padding:0!important}
.bl-list li{padding:16px 0;border-bottom:1px solid var(--line)}
.bl-list li a{font-weight:700;font-size:18px}
.bl-list li .eyebrow{display:block;margin-bottom:4px}
.bl-list li p{margin-top:4px;font-size:15px;color:var(--muted)}
.bl-pager{display:flex;gap:10px;flex-wrap:wrap;margin-top:24px}
.bl-pager a,.bl-pager span{padding:8px 14px;border:1px solid var(--line);border-radius:10px;text-decoration:none}
.bl-pager span[aria-current]{background:var(--brand);color:#fff;border-color:var(--brand)}
.bl-sources{font-size:14.5px}
.bl-sources li{overflow-wrap:anywhere}
.bl-aside .in{padding:22px}
.bl-aside .btn{margin-top:12px}
</style>
"""


def esc(s):
    return html.escape(str(s), quote=True)


def _date(d):
    if isinstance(d, (datetime.date, datetime.datetime)):
        return d.strftime("%Y-%m-%d")
    return str(d)


def _human(d):
    y, m, dd = (int(x) for x in _date(d).split("-"))
    return datetime.date(y, m, dd).strftime("%-d %B %Y")


def _blog_tpl(tpl):
    t = tpl
    t = re.sub(r'<link rel="preload" as="image" href="\{\{HERO_IMAGE\}\}"[^>]*>\s*', "", t)
    t = re.sub(r'\s*<figure class="hero-fig">.*?</figure>', "", t, flags=re.S)
    t = t.replace('<li><a href="/guides">Liverpool guides</a></li>', '<li><a href="/blog">Blog</a></li>{{CRUMB_EXTRA}}')
    t = re.sub(r'<div class="byline">.*?</div>', "{{BYLINE}}", t, count=1, flags=re.S)
    t = re.sub(r'<aside class="cta-band".*?</aside>', "{{CTA_BAND}}", t, count=1, flags=re.S)
    t = re.sub(r'<aside class="aside".*?</aside>', "{{ASIDE}}", t, count=1, flags=re.S)
    t = re.sub(r'<div class="mbar">.*?<div class="r">.*?</div>\s*</div>', "{{MBAR}}", t, count=1, flags=re.S)
    t = re.sub(r"<script>\s*\(function\(\)\{.*?stayForm.*?</script>\s*", "", t, count=1, flags=re.S)
    t = t.replace('<span class="eyebrow">Keep planning</span>', '<span class="eyebrow">Keep reading</span>')
    t = t.replace(">Related Liverpool guides<", ">Related reading<")
    t = t.replace("</head>", CSS + "</head>", 1)
    for k in ("CRUMB_EXTRA", "BYLINE", "CTA_BAND", "ASIDE", "MBAR"):
        assert "{{" + k + "}}" in t, f"blog template: {k} not placed"
    assert "stayForm" not in t and "hero-fig\"" not in t
    return t


def _cta_band(cat):
    h, p, btns = CTA[cat]
    b = "".join(f'<a class="btn {c}" href="{u}">{esc(l)}</a>' for u, l, c in btns)
    return f'<aside class="cta-band" aria-label="{esc(h)}"><div><h2 class="serif">{esc(h)}</h2><p>{esc(p)}</p></div><div class="cta-acts">{b}</div></aside>'


def _aside(cat, latest):
    h, p, btns = CTA[cat]
    u, l, _ = btns[0]
    lat = "".join(f'<li><a href="/blog/{s}">{esc(m["title"])}</a></li>' for s, m in latest)
    lat_html = f'<h2 class="serif" style="font-size:18px;margin-top:22px">Latest posts</h2><ul class="hub-list">{lat}</ul>' if lat else ""
    return (f'<aside class="aside bl-aside" aria-labelledby="blAsH"><div class="card"><div class="in">'
            f'<h2 class="serif" id="blAsH">{esc(h)}</h2><p class="sub">{esc(p)}</p><a class="btn block" href="{u}">{esc(l)}</a>'
            f'{lat_html}<p class="note">Questions? Email <a href="mailto:cs@zugati.co.uk">cs@zugati.co.uk</a></p></div></div></aside>')


def _mbar(cat):
    h, _, btns = CTA[cat]
    u, l, _ = btns[0]
    return f'<div class="mbar"><div><b>{esc(h)}</b></div><div class="r"><a class="btn" href="{u}">{esc(l)}</a></div></div>'


def build(tpl, domain, root, guides_published):
    src = sorted(glob.glob(os.path.join(root, "content/blog/*.md")))
    posts = {}
    for f in src:
        raw = open(f, encoding="utf-8").read()
        _, fm, body = raw.split("---", 2)
        m = yaml.safe_load(fm)
        assert m["category"] in CATS, f
        assert m["slug"] == os.path.basename(f)[:-3], f
        posts[m["slug"]] = (m, body)
    order = sorted(posts, key=lambda s: (_date(posts[s][0]["date"]), s), reverse=True)
    T = _blog_tpl(tpl)
    og = f"{domain}/assets/og-bookhomes.png"
    out_dir = os.path.join(root, "blog")
    import shutil
    shutil.rmtree(out_dir, ignore_errors=True)
    os.makedirs(out_dir)
    urls = []

    def fix_links(h):
        def rep(mm):
            kind, slug = mm.group(2), mm.group(3).strip("/")
            ok = (slug in guides_published) if kind == "guides" else (slug in posts)
            return mm.group(0) if ok else mm.group(4)
        return re.sub(r'<a href="(/(guides|blog)/([^"#?]+)[^"]*)">(.*?)</a>', rep, h)

    def page(title, desc, canon, h1, crumb, crumb_extra, byline, body, faq, related, schema, cat):
        o = (T.replace("{{TITLE}}", esc(title)).replace("{{META_DESCRIPTION}}", esc(desc)).replace("{{CANONICAL}}", canon)
             .replace("{{H1}}", esc(h1)).replace("{{BREADCRUMB}}", esc(crumb)).replace("{{CRUMB_EXTRA}}", crumb_extra)
             .replace("{{INTRO}}", esc(desc)).replace("{{HERO_IMAGE}}", og).replace("{{HERO_SRCSET}}", "").replace("{{HERO_ALT}}", "")
             .replace("{{BYLINE}}", byline).replace("{{QUICK_ANSWER_HTML}}", "").replace("{{BODY_HTML}}", body)
             .replace("{{FAQ_HTML}}", faq).replace("{{RELATED_HTML}}", related).replace("{{CLUSTER_HTML}}", "")
             .replace("{{CTA_BAND}}", _cta_band(cat)).replace("{{ASIDE}}", _aside(cat, [(s, posts[s][0]) for s in order if s not in canon.split("/")][:4]))
             .replace("{{MBAR}}", _mbar(cat))
             .replace("{{SCHEMA_JSON}}", json.dumps(schema, ensure_ascii=False).replace("</", "<\\/")))
        if not faq:
            o = re.sub(r'\s*<section class="wrap sec" aria-labelledby="faqH">.*?</section>', "", o, count=1, flags=re.S)
        if not related:
            o = re.sub(r'\s*<section class="related sec".*?</section>', "", o, count=1, flags=re.S)
        assert "{{" not in o, canon
        assert "—" not in o and "–" not in o, f"dash in {canon}"
        return o

    def card(slug):
        if slug in posts:
            m = posts[slug][0]
            return (f'<a class="guide" href="/blog/{slug}"><span class="art"><svg aria-hidden="true"><use href="/assets/icons.svg#i-compass"/></svg></span>'
                    f'<span class="body"><span class="eyebrow">{esc(CATS[m["category"]][0])}</span><h3>{esc(m["title"])}</h3><p>{esc(m["meta_description"])}</p>'
                    f'<span class="more">Read post ›</span></span></a>')
        return ""

    def write(rel, content):
        p = os.path.join(out_dir, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, "w", encoding="utf-8").write(content)

    def crumbs_ld(items):
        return {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i, "name": n, "item": u} for i, (n, u) in enumerate(items, 1)]}

    # Posts
    for slug in order:
        m, body = posts[slug]
        cat = m["category"]
        cname = CATS[cat][0]
        canon = f"{domain}/blog/{slug}"
        bh = fix_links(markdown.markdown(body, extensions=["tables", "sane_lists"]))
        bh = re.sub(r"<h1>.*?</h1>", "", bh, count=1, flags=re.S)
        qa = str(m.get("quick_answer") or "").strip()
        if qa:
            bh = f'<div class="quick-answer" role="note" aria-label="Quick answer"><p class="qa-label">Quick answer</p><p>{esc(qa)}</p></div>' + bh
        # Seasonal posts (optimiser, 29 Dec 2026): same `season_end` + `season_note` front matter as guides; from the
        # day after season_end a "Season update" box shows above the quick answer (style in guide.css).
        s_end, s_note = m.get("season_end"), str(m.get("season_note") or "").strip()
        if s_end and s_note:
            if isinstance(s_end, str):
                s_end = datetime.date.fromisoformat(s_end)
            if datetime.date.today() > s_end:
                bh = f'<div class="season-note" role="note"><p class="qa-label">Season update</p><p>{esc(s_note)}</p></div>' + bh
        srcs = m.get("sources") or []
        if srcs:
            bh += ('<h2 id="sources">Sources</h2><p>Checked on ' + esc(_human(m["last_updated"])) + '. Rules and fees change, so check the source before you act.</p><ul class="bl-sources">'
                   + "".join(f'<li><a href="{esc(s["url"])}" rel="noopener" target="_blank">{esc(s["title"])}</a></li>' for s in srcs) + "</ul>")
        faqs = m.get("faqs") or []
        faq_html = "\n".join(f"<details><summary>{esc(q['q'])}</summary><p>{esc(q['a'])}</p></details>" for q in faqs)
        rel = [s for s in (m.get("related") or []) if s in posts and s != slug]
        for s in order:
            if len(rel) >= 3: break
            if s != slug and s not in rel and posts[s][0]["category"] == cat: rel.append(s)
        for s in order:
            if len(rel) >= 3: break
            if s != slug and s not in rel: rel.append(s)
        pub, upd = _date(m["date"]), _date(m.get("last_updated") or m["date"])
        upd_txt = f' · Updated {esc(_human(upd))}' if upd != pub else ""
        byline = (f'<div class="byline"><span class="av" aria-hidden="true">B</span><span>By <b>{AUTHOR}</b></span></div>'
                  f'<p class="bl-meta"><a href="/blog/category/{cat}">{esc(cname)}</a><span>Published <time datetime="{pub}">{esc(_human(pub))}</time>{upd_txt}</span></p>')
        schema = {"@context": "https://schema.org", "@graph": [
            {"@type": "BlogPosting", "headline": m["h1"], "description": m["meta_description"], "image": og,
             "datePublished": pub, "dateModified": upd, "mainEntityOfPage": canon, "articleSection": cname,
             "keywords": m.get("keyword", ""), "inLanguage": "en-GB",
             "author": {"@type": "Organization", "name": AUTHOR, "url": f"{domain}/blog"},
             "publisher": {"@type": "Organization", "name": "BookHomes", "url": f"{domain}/", "logo": {"@type": "ImageObject", "url": f"{domain}/assets/logo.png"}}},
            crumbs_ld([("Home", f"{domain}/"), ("Blog", f"{domain}/blog"), (cname, f"{domain}/blog/category/{cat}"), (m["title"], canon)])]}
        if faqs:
            schema["@graph"].append({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q["q"], "acceptedAnswer": {"@type": "Answer", "text": q["a"]}} for q in faqs]})
        o = page(m.get("seo_title") or m["title"], _meta_cut(m["meta_description"]), canon, m["h1"], m["title"],
                 f'<li><a href="/blog/category/{cat}">{esc(cname)}</a></li>', byline, bh, faq_html,
                 "\n".join(card(s) for s in rel[:3]), schema, cat)
        write(f"{slug}/index.html", o)
        urls.append((canon, upd))

    # Index and category pages
    def listing(slugs, base, title, h1, desc, crumb_items, current):
        pages_n = max(1, -(-len(slugs) // PER_PAGE))
        chips = ('<ul class="bl-chips" aria-label="Blog categories">'
                 + f'<li><a href="/blog"{" aria-current=\"page\"" if current is None else ""}>All posts</a></li>'
                 + "".join(f'<li><a href="/blog/category/{c}"{" aria-current=\"page\"" if current == c else ""}>{esc(n)}</a></li>' for c, (n, _) in CATS.items()
                           if any(posts[s][0]["category"] == c for s in posts))
                 + "</ul>")
        for n in range(1, pages_n + 1):
            chunk = slugs[(n - 1) * PER_PAGE: n * PER_PAGE]
            items = "".join(f'<li><span class="eyebrow">{esc(CATS[posts[s][0]["category"]][0])} · {esc(_human(posts[s][0]["date"]))}</span>'
                            f'<a href="/blog/{s}">{esc(posts[s][0]["title"])}</a><p>{esc(posts[s][0]["meta_description"])}</p></li>' for s in chunk)
            if not items:
                items = "<li><p>New posts are on the way.</p></li>"
            pager = ""
            if pages_n > 1:
                lk = lambda k: base if k == 1 else f"{base}/page/{k}"
                pager = '<nav class="bl-pager" aria-label="Pages">' + "".join(
                    f'<span aria-current="page">{k}</span>' if k == n else f'<a href="{lk(k)}">{k}</a>' for k in range(1, pages_n + 1)) + "</nav>"
            canon = f"{domain}{base}" + ("" if n == 1 else f"/page/{n}")
            body = chips + f'<ul class="bl-list">{items}</ul>' + pager + '<p>Looking for local stay guides? See our <a href="/guides">guides by topic</a>.</p>'
            schema = {"@context": "https://schema.org", "@graph": [
                {"@type": "Blog" if current is None else "CollectionPage", "name": h1, "url": canon, "description": desc, "inLanguage": "en-GB",
                 "publisher": {"@type": "Organization", "name": "BookHomes", "url": f"{domain}/"},
                 "blogPost" if current is None else "hasPart": [{"@type": "BlogPosting", "headline": posts[s][0]["h1"], "url": f"{domain}/blog/{s}", "datePublished": _date(posts[s][0]["date"])} for s in chunk]},
                crumbs_ld(crumb_items)]}
            t = title + (f" (page {n})" if n > 1 else "")
            o = page(t, desc, canon, h1 + (f": page {n}" if n > 1 else ""), crumb_items[-1][0],
                     "", "", body, "", "", schema, current or "hosting")
            if current is None:  # the /blog index itself: the crumb list should not show "Blog" twice
                o = o.replace('<li><a href="/blog">Blog</a></li>', "", 1)
            rel = (base[len("/blog"):].strip("/") + "/" if base != "/blog" else "") + ("" if n == 1 else f"page/{n}/") + "index.html"
            write(rel, o)
            urls.append((canon, max([_date(posts[s][0].get("last_updated") or posts[s][0]["date"]) for s in chunk] or ["2026-11-30"])))

    listing(order, "/blog", "BookHomes Blog: Hosting, AI and Stay Guides", "The BookHomes blog",
            "Guides for UK hosts and landlords, getting found on Google and AI assistants, and ideas for guests booking a whole home.",
            [("Home", f"{domain}/"), ("Blog", f"{domain}/blog")], None)
    for c, (n, d) in CATS.items():
        sl = [s for s in order if posts[s][0]["category"] == c]
        if not sl:
            continue
        listing(sl, f"/blog/category/{c}", f"{n} | BookHomes Blog", f"{n}", d,
                [("Home", f"{domain}/"), ("Blog", f"{domain}/blog"), (n, f"{domain}/blog/category/{c}")], c)

    # RSS
    now = datetime.datetime.combine(datetime.date.fromisoformat(max([_date(posts[s][0]["date"]) for s in posts] or ["2026-11-30"])), datetime.time(7, 0))
    rfc = lambda d: datetime.datetime.combine(datetime.date.fromisoformat(_date(d)), datetime.time(7, 0)).strftime("%a, %d %b %Y %H:%M:%S +0000")
    items = "".join(
        f"<item><title>{esc(posts[s][0]['title'])}</title><link>{domain}/blog/{s}</link><guid isPermaLink=\"true\">{domain}/blog/{s}</guid>"
        f"<pubDate>{rfc(posts[s][0]['date'])}</pubDate><category>{esc(CATS[posts[s][0]['category']][0])}</category>"
        f"<description>{esc(posts[s][0]['meta_description'])}</description></item>\n" for s in order[:30])
    rss = ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>'
           f"<title>BookHomes Blog</title><link>{domain}/blog</link><description>Guides for UK hosts, AI visibility and stay ideas from BookHomes.</description>"
           f'<language>en-gb</language><lastBuildDate>{now.strftime("%a, %d %b %Y %H:%M:%S +0000")}</lastBuildDate>'
           f'<atom:link href="{domain}/blog/rss.xml" rel="self" type="application/rss+xml"/>\n{items}</channel></rss>\n')
    write("rss.xml", rss)
    print(f"blog: {len(posts)} posts")
    return urls
