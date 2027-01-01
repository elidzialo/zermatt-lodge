"""BookHomes AI marketing pages (29 Nov 2026): /ai, /ai/pricing, /ai/for-airbnb-hosts, /ai/for-property-managers,
/ai/ai-search-for-holiday-lets, /ai/chatgpt-visibility-for-holiday-lets.

Called by bh_pages.write_all(). Returns the sitemap URLs. The app itself lives at /ai/app and is built separately
(never delete or write ai/app here). Rebuilt 29 Nov 2026: BookHomes AI = Boost for BookHomes listings (docs/ai/BOOST.md).
Prices come from BOOST_PACKAGES (supabase/functions/_shared/bh_boost_core.ts) via data/boost-packages.json.

Copy rules (owner, 29 Nov 2026):
- Never promise rankings, citations or bookings. We improve the signals AI engines and search use; results are not guaranteed.
- No testimonials, customer counts, invented stats, "was" prices, urgency or scarcity. Example content is always labelled "Example".
- Neutral about every platform (Airbnb, Booking.com, Vrbo, the AI engines): no disparaging, no logos or trademark styling.
- We never log in to a host's Airbnb (or other) account and never message guests. Hosts paste a public link and approve everything.
- Prices in GBP. No VAT (Eli is not VAT registered). Contact by email only (cs@zugati.co.uk), no phone numbers.
- Community safety rule (seo/next-posts.md) applies to any example copy: no community locations or details.
- Every fact about Google, OpenAI, Perplexity, Anthropic, Microsoft or Meta is sourced and dated (SOURCES below).
"""
import build_listings as B
from bh_icons import icon

CHECKED = "29 November 2026"
APP = "/ai/app"
EMAIL = "cs@zugati.co.uk"
ENGINES = ["ChatGPT", "Google AI Overviews", "Gemini", "Perplexity", "Microsoft Copilot"]


def _load_packages():
    """Boost packages: live from bookhomes-seo (action=boost_packages), cached in data/boost-packages.json.
    The one price config is BOOST_PACKAGES in supabase/functions/_shared/bh_boost_core.ts."""
    import json
    import os
    import urllib.request
    cache = os.path.join(B.ROOT, "data/boost-packages.json")
    data = json.load(open(cache, encoding="utf-8"))
    if os.environ.get("BH_LISTINGS_OFFLINE") != "1":
        try:
            req = urllib.request.Request("https://kddhkuwnkkjcnbjegsmc.supabase.co/functions/v1/bookhomes-seo?action=boost_packages",
                                         headers={"Accept": "application/json", "User-Agent": "BookHomesBuild/1.0"})
            with urllib.request.urlopen(req, timeout=10) as r:
                live = json.loads(r.read().decode("utf-8")).get("packages")
            if live and all("price_pence" in x for x in live):
                if live != data["packages"]:
                    data["packages"] = live
                    json.dump(data, open(cache, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        except Exception as e:  # offline or not deployed yet: use the cache
            print(f"boost packages: live fetch failed ({e.__class__.__name__}); using data/boost-packages.json")
    return data["packages"]


PACKAGES = _load_packages()
P30, P90 = PACKAGES[0], PACKAGES[1]


def gbp(pence):
    v = pence / 100
    return f"£{v:.0f}" if v == int(v) else f"£{v:.2f}"


SOURCES = {
    "g_opt": ("Google Search Central: Optimizing your website for generative AI features on Google Search (updated 10 July 2026)",
              "https://developers.google.com/search/docs/fundamentals/ai-optimization-guide"),
    "g_vr": ("Google Search Central: Vacation rental (VacationRental) structured data (updated 8 September 2026)",
             "https://developers.google.com/search/docs/appearance/structured-data/vacation-rental"),
    "g_gbp": ("Google Business Profile Help: Business eligibility and ownership guidelines",
              "https://support.google.com/business/answer/13763036"),
    "oai": ("OpenAI: Overview of OpenAI crawlers (OAI-SearchBot, GPTBot, ChatGPT-User)",
            "https://developers.openai.com/api/docs/bots"),
    "pplx": ("Perplexity: Perplexity crawlers (PerplexityBot, Perplexity-User)", "https://docs.perplexity.ai/guides/bots"),
    "claude": ("Anthropic: Does Anthropic crawl data from the web? (ClaudeBot, Claude-SearchBot, Claude-User)",
               "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web"),
    "bing": ("Bing Webmaster Blog: Introducing AI Performance in Bing Webmaster Tools (10 February 2026)",
             "https://blogs.bing.com/webmaster/February-2026/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview"),
    "meta": ("Meta for Developers: Meta web crawlers (Meta-WebIndexer, Meta-ExternalAgent)",
             "https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/"),
}


# --------------------------------------------------------------------------- helpers
def esc(s):
    return B.esc(s)


def src_html(keys):
    items = "".join(f'<li><a href="{esc(SOURCES[k][1])}" rel="noopener" target="_blank">{esc(SOURCES[k][0])}</a></li>' for k in keys)
    return f'<div class="ai-src"><b>Sources, checked {CHECKED}</b><ul>{items}</ul></div>'


def faq_html(faqs):
    return '<div class="ai-faq">' + "".join(f"<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>" for q, a in faqs) + "</div>"


def faq_schema(faqs):
    return {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}


def crumbs_schema(*items):
    out = [{"@type": "ListItem", "position": 1, "name": "Book Homes", "item": B.DOMAIN + "/"},
           {"@type": "ListItem", "position": 2, "name": "BookHomes AI", "item": B.DOMAIN + "/ai"}]
    for i, (name, path) in enumerate(items, 3):
        out.append({"@type": "ListItem", "position": i, "name": name, "item": B.DOMAIN + path})
    return {"@type": "BreadcrumbList", "itemListElement": out}


def crumbs_html(name):
    return f'<nav class="ai-crumbs" aria-label="Breadcrumb"><a href="/">Book Homes</a> › <a href="/ai">BookHomes AI</a> › <span>{esc(name)}</span></nav>'


def ctas(second=("See pricing", "/ai/pricing")):
    s = f'<a class="btn ghost" href="{second[1]}">{esc(second[0])}</a>' if second else ""
    return f'<div class="ai-ctas"><a class="btn" href="{APP}">Boost your listing</a>{s}</div>'


def band(h="List your home, then boost it", p="BookHomes AI writes guide and Q&A posts about your home and its area, published on bookhomes.co.uk and linking to your listing.", second=("Pricing", "/ai/pricing")):
    return (f'<section class="ai-sec"><div class="ai-w"><div class="ai-band"><h2>{esc(h)}</h2><p>{esc(p)}</p>'
            f'{ctas(second)}</div></div></section>')


def page(path, title, desc, body, graph):
    extra = f'<link rel="stylesheet" href="/assets/bh-ai.css?v={B.asset_v("bh-ai.css")}">\n'
    schema = {"@context": "https://schema.org", "@graph": graph}
    return (B.head(title, desc, path, schema=schema, extra=extra, body_class="ai", site_name="BookHomes AI")
            + B.header() + f'<main class="ai-main" id="content">{body}</main>\n' + B.footer() + B.end())


def webpage(path, name, desc, typ="WebPage"):
    return {"@type": typ, "@id": B.DOMAIN + path + "#page", "name": name, "url": B.DOMAIN + path, "description": desc,
            "inLanguage": "en-GB", "isPartOf": {"@id": B.DOMAIN + "/#website"}, "about": {"@id": B.DOMAIN + "/ai#app"}}


# --------------------------------------------------------------------------- shared blocks
def post_card():
    """Hero product shot: the Boost screen and one post, for a made-up home. Clearly labelled, no numbers or results."""
    # design pass (AGENT 3, 25 Dec 2026): the shot mirrors today's Boost sheet (segmented tabs, numbered steps, the two
    # Boosts with their prices, ticked suggestions) instead of the early "Target keywords" screen.
    return f"""<div class="ai-mock" role="img" aria-label="Example of the Boost screen for a made-up 3-bedroom house in Whitby: Boost 30 for {gbp(P30['price_pence'])} chosen over Boost 3 months for {gbp(P90['price_pence'])}, keywords and ticked suggestions, and a Boost for {gbp(P30['price_pence'])} button, next to an example Q&amp;A post about parking and arrival.">
<div class="ai-mock-win" aria-hidden="true">
<div class="ai-mock-top"><i></i><i></i><i></i><span>Boost with AI</span><b class="ai-tag">Example</b></div>
<div class="ai-mock-in v2">
<div class="ai-mock-sel"><u>{icon("home")}</u>3-bedroom house in Whitby</div>
<div class="ai-mock-seg"><b>Tool</b><span>Prompt</span><span>Results</span></div>
<p class="ai-mock-h"><em>1</em>Choose your Boost</p>
<div class="ai-mock-pk"><div class="on"><b>{esc(P30['label'])}</b><strong>{gbp(P30['price_pence'])}</strong><small>{P30['posts']} posts</small><i>{icon("check")}</i></div><div><b>{esc(P90['label'])}</b><strong>{gbp(P90['price_pence'])}</strong><small>{P90['posts']} posts</small></div></div>
<p class="ai-mock-h"><em>2</em>What should guests find you for?</p>
<div class="ai-mock-chips"><span>family house whitby <s>&times;</s></span><span class="on"><u>{icon("check")}</u>whitby cottage for 6</span><span class="ai-mock-hide"><u>{icon("plus")}</u>is there parking in whitby</span></div>
<div class="ai-mock-btn">Boost for {gbp(P30['price_pence'])}</div>
<p class="ai-mock-fine">One-off, no subscription</p>
</div></div>
<div class="ai-mock-post" aria-hidden="true">
<p class="ai-mock-k">Q&amp;A post on bookhomes.co.uk</p>
<h3>Parking and arrival at a 3-bedroom house in Whitby</h3>
<ul><li>{icon("check")}<span>Is there parking for a van? The drive takes two cars or one van.</span></li>
<li>{icon("check")}<span>How do I get in? Self check-in from 3pm.</span></li></ul>
<span class="ai-mock-cta">Book this home</span>
</div>
</div>"""


def portfolio_card():
    """Hero product shot for /ai/for-property-managers: a list of made-up homes, each with its own Boost. Labelled, no numbers or results."""
    rows = [("2-bedroom flat in Leeds", "Contractors", "Boost 3 months", "Live", "on"),
            ("3-bedroom house in Whitby", "Families", "Boost 30", "Writing posts", "run"),
            ("Studio in Bath", "Long-term", "", "", "")]
    lis = "".join(
        f'<li><span class="ai-pf-ic">{icon("home")}</span><span class="ai-pf-t"><b>{esc(t)}</b><small>{esc(g)}</small>'
        + (f'<span class="ai-pf-st {c}"><i></i>{esc(pk)}: {esc(st)}</span></span>' if pk else '</span><span class="ai-pf-go">Boost</span>') + "</li>"
        for t, g, pk, st, c in rows)
    return f"""<div class="ai-mock ai-pf" role="img" aria-label="Example of a portfolio in BookHomes: three made-up homes, a flat in Leeds on Boost 3 months, a house in Whitby on Boost 30 with posts being written, and a studio in Bath with a Boost button.">
<div class="ai-mock-win" aria-hidden="true">
<div class="ai-mock-top"><i></i><i></i><i></i><span>Your listings</span><b class="ai-tag">Example</b></div>
<ul class="ai-pf-l">{lis}</ul></div>
<div class="ai-mock-post" aria-hidden="true">
<p class="ai-mock-k">Each home, its own Boost</p>
<ul><li>{icon("check")}<span>Its own keywords and Prompt</span></li><li>{icon("check")}<span>Its own guests and tone</span></li><li>{icon("check")}<span>Its own results, post by post</span></li></ul>
</div>
</div>"""


STEPS = [
    ("List your home on BookHomes", "Short stays and long-term lets. The basics take about 2 minutes, then finish the rest when you like."),
    ("Pick a listing and press Boost", f"Choose Boost 30 ({gbp(P30['price_pence'])}) or Boost 3 months ({gbp(P90['price_pence'])}). Add keywords or tell BookHomes AI what you want, in plain words."),
    ("Posts go live, about one a day", "BookHomes AI researches what guests search for and writes guide and Q&A posts from your facts. Book Homes checks them, then they go live and link to your listing."),
]


def steps_html():
    return '<ol class="ai-steps">' + "".join(f"<li><h3>{esc(t)}</h3><p>{esc(d)}</p></li>" for t, d in STEPS) + "</ol>"


FEATURES = [
    ("search", "Keyword research for you", "Google suggestions, questions guests ask AI assistants and your own listing facts, scored and sorted. Tick the ones you want."),
    ("book", "Guide and Q&A posts", "Each post answers real questions about your home and area: parking, getting there, who it suits, what is nearby."),
    ("chat", "Tell it what you want", "A Prompt box: for example \"focus on families visiting for a long weekend, and mention parking\". It is saved and used for every post."),
    ("link", "Every post links to your listing", "Posts live on bookhomes.co.uk with clean structured data, and each one has a clear button to book or enquire."),
    ("gauge", "Results you can see", "Views, clicks to your listing, enquiries and bookings for each post over the last 30 days. Cookie-free counting."),
    ("check", "Facts only", "Posts are written only from your listing, your own words and our area guides. Anything we cannot back up is left out."),
]


def features_html():
    return '<ul class="ai-feat">' + "".join(f"<li>{icon(i)}<h3>{esc(t)}</h3><p>{esc(d)}</p></li>" for i, t, d in FEATURES) + "</ul>"


BOTH = [("search", "Keyword research", "See what guests search for near your home."),
        ("chat", "The Prompt box", "Tell BookHomes AI who to write for, in your words."),
        ("shield", "Every post checked", "Checked by BookHomes before it goes live. Remove any later."),
        ("gauge", "Results for every post", "Views, clicks to your listing and enquiries."),
        ("clock", "Pause when you need to", "Fully booked? Pause new posts, then carry on."),
        ("receipt", "Pay once", "No subscription, nothing renews.")]


def pricing_cards():
    out = []
    for p in PACKAGES:
        pop = p["key"] == "boost90"
        runs = "About 3 months" if pop else "About 30 days"
        rows = [("Posts", str(p["posts"])), ("Pace", "About one a day"), ("Runs for", runs), ("Per post", gbp(round(p["price_pence"] / p["posts"])))]
        dl = "".join(f"<div><dt>{esc(a)}</dt><dd>{esc(b)}</dd></div>" for a, b in rows)
        save = f' <span class="ai-tag" style="position:static">Save {gbp(p["save_pence"])}</span>' if p.get("save_pence") else ""
        out.append(f'<div class="ai-plan{" pop" if pop else ""}"><h3>{esc(p["label"])}{save}</h3>'
                   f'<p class="pr">{gbp(p["price_pence"])} <small>one-off</small></p><dl class="ai-pdl">{dl}</dl>'
                   f'<a class="btn{"" if pop else " ghost"}" href="{APP}" aria-label="{esc(p["label"])}: boost a listing">Boost a listing</a></div>')
    both = "".join(f"<li>{icon(i)}<div><b>{esc(t)}</b><span>{esc(d)}</span></div></li>" for i, t, d in BOTH)
    return ('<div class="ai-plans">' + "".join(out) + '</div>'
            f'<div class="ai-both"><h3>Both include</h3><ul>{both}</ul></div>'
            '<p class="ai-small" style="margin-top:12px">Prices in GBP, no VAT added. Your home must be listed on BookHomes first. '
            'Rankings are not guaranteed: search engines and AI assistants decide what they show.</p>')


def promo_card():
    """Card linking to /ai, used on /hosts and /become-a-host (bh_hosts.py)."""
    return (f'<a class="ai-promo" href="/ai">{icon("sparkle")}<span><b>BookHomes AI Boost</b>'
            f'<small>List your home, then let BookHomes AI write guide and Q&amp;A posts that link to it. From {gbp(P30["price_pence"])}, one-off.</small></span>'
            f'<span class="go">See how it works ›</span></a>')


def app_schema():
    offers = [{"@type": "Offer", "name": p["label"], "price": f"{p['price_pence'] / 100:.0f}", "priceCurrency": "GBP", "description": p["blurb"] + ", one-off"} for p in PACKAGES]
    return {"@type": "SoftwareApplication", "@id": B.DOMAIN + "/ai#app", "name": "BookHomes AI Boost", "url": B.DOMAIN + "/ai",
            "applicationCategory": "BusinessApplication", "operatingSystem": "Web browser",
            "description": "Boost for BookHomes listings: keyword research, then guide and Q&A posts about the home and its area published on bookhomes.co.uk and linking to the listing, with results per post.",
            "publisher": {"@type": "Organization", "name": "Book Homes", "url": B.DOMAIN + "/", "email": EMAIL},
            "offers": offers}


# --------------------------------------------------------------------------- /ai
FAQ_MAIN = [
    ("Can you guarantee my listing ranks on Google or ChatGPT?",
     "No, and nobody honestly can. Search engines and AI assistants decide for themselves what to show, and answers change from day to day. Boost adds useful, accurate pages about your home and area that link to your listing, and shows you what they did."),
    ("Do I need to list on BookHomes?",
     "Yes. Boost is for homes listed on BookHomes, because the posts link to your BookHomes listing. The first step takes about 2 minutes. Short stays and long-term lets both work."),
    ("What is a post?",
     "A guide or Q&A page on bookhomes.co.uk about your home and its area, for example parking and arrival, the area for families, or getting to a venue. Each one answers real questions guests search for and links to your listing."),
    ("Where do the facts come from?",
     "Only from your listing, what you tell us in the Prompt box, and BookHomes area guides. Posts never include your street address, made-up distances, prices or reviews. Book Homes checks posts before they go live, and you can remove any post at any time."),
    ("What if there is not enough to write about?",
     "Quality comes first. We only publish posts we can back with facts, and we do not make thin or near-duplicate pages. If we fall short, we ask you for a few more details in the Prompt tab and write the rest from those."),
    ("Does it touch my Airbnb listing?",
     "No. BookHomes AI never logs in to or changes Airbnb. As an optional extra, you can paste your own Airbnb text and get suggestions to copy yourself."),
    ("Is it a subscription?",
     f"No. Boost 30 is {gbp(P30['price_pence'])} and Boost 3 months is {gbp(P90['price_pence'])}, each a one-off payment."),
    ("Do you use my data to improve BookHomes AI?",
     "Yes, unless you switch it off. We use your listing details and results, with personal details removed (names, emails, phone numbers, street addresses and postcodes, guest and payment details), to improve what BookHomes AI writes for every host. Switch this off at any time in Settings; we then stop collecting your data and remove it from our training set. Our privacy policy explains more."),
]


def ai_home():
    path = "/ai"
    desc = f"BookHomes AI Boost: list your home on BookHomes, then get guide and Q&A posts about it on bookhomes.co.uk that link to your listing. {gbp(P30['price_pence'])} one-off."
    engines = "".join(f"<li>{esc(e)}</li>" for e in ENGINES)
    body = f"""<section class="ai-hero"><div class="ai-w ai-hero-g">
<div><span class="ai-kick">{icon("sparkle")}BookHomes AI</span>
<h1>Boost your BookHomes listing</h1>
<p class="ai-lead">Pick a listing and press Boost. BookHomes AI researches what guests search for, then writes guide and Q&amp;A posts about your home and its area, published on bookhomes.co.uk and linking to your listing.</p>
{ctas()}
<p class="ai-small">List your home first (about 2 minutes to start). Boost 30 is {gbp(P30['price_pence'])}, one-off.</p>
<div class="ai-where"><p>Written to be found in Google search and in AI answers such as</p><ul class="ai-engines">{engines}</ul></div></div>
{post_card()}
</div></section>
<section class="ai-sec"><div class="ai-w"><h2>How it works</h2><p class="ai-sub">Three steps. One button.</p>{steps_html()}</div></section>
<section class="ai-sec alt"><div class="ai-w"><h2>What you get</h2><p class="ai-sub">Plain English, facts first, and honest about what search can and cannot do.</p>{features_html()}</div></section>
<section class="ai-sec"><div class="ai-w"><h2>Simple pricing</h2><p class="ai-sub">Two choices, both one-off. <a href="/ai/pricing">Pricing details</a>.</p>{pricing_cards()}</div></section>
<section class="ai-sec alt"><div class="ai-w"><h2>Learn how AI search works for holiday lets</h2>
<div class="ai-links"><a href="/ai/ai-search-for-holiday-lets">AI search for holiday lets</a><a href="/ai/chatgpt-visibility-for-holiday-lets">ChatGPT visibility for holiday lets</a>
<a href="/guides/how-to-get-airbnb-recommended-by-chatgpt-2026">How to get your Airbnb recommended by ChatGPT</a><a href="/guides/writing-listing-descriptions-ai-assistants-understand">Writing listing descriptions AI assistants understand</a></div></div></section>
<section class="ai-sec"><div class="ai-w"><h2>Questions</h2>{faq_html(FAQ_MAIN)}
<p class="ai-small" style="margin-top:20px">Questions we have not answered? Email <a href="mailto:{EMAIL}">{EMAIL}</a>.</p></div></section>
{band()}"""
    graph = [webpage(path, "BookHomes AI Boost", desc), app_schema(),
             {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Book Homes", "item": B.DOMAIN + "/"},
                                                             {"@type": "ListItem", "position": 2, "name": "BookHomes AI", "item": B.DOMAIN + "/ai"}]},
             faq_schema(FAQ_MAIN)]
    return page(path, "BookHomes AI Boost | Posts That Link to Your Listing", desc, body, graph)


# --------------------------------------------------------------------------- /ai/pricing
FAQ_PRICE = [
    ("What does Boost 3 months include?", f"90 posts, about 30 a month, for {gbp(P90['price_pence'])}. That is {gbp(P90['save_pence'])} less than buying Boost 30 three times."),
    ("Can I boost more than one listing?", "Yes. Each listing gets its own Boost, keywords and Prompt."),
    ("Can I change the keywords or Prompt later?", "Yes, at any time. Changes are saved and shape the posts that have not been written yet."),
    ("Can I remove a post?", "Yes, any time, from the Results tab. A live post comes down with the next site update."),
    ("Is VAT added?", "No. The price you see is the price you pay."),
    FAQ_MAIN[0],
]


def ai_pricing():
    path = "/ai/pricing"
    desc = f"BookHomes AI Boost pricing: Boost 30 is {gbp(P30['price_pence'])} for 30 posts, Boost 3 months is {gbp(P90['price_pence'])} for 90 posts. One-off, for BookHomes listings."
    body = f"""<div class="ai-w">{crumbs_html("Pricing")}</div>
<section class="ai-sec" style="padding-top:28px"><div class="ai-w"><span class="ai-kick">{icon("tag")}Pricing</span>
<h1 style="max-width:20ch">Two choices. Both one-off.</h1>
<p class="ai-lead">Same posts, same checks. Pick how long you want BookHomes AI to write for your home.</p>
{pricing_cards()}
<p class="ai-small" style="margin-top:6px">We use listing details and results, with personal details removed, to improve BookHomes AI. You can switch this off in Settings at any time. <a href="/privacy">Privacy policy</a>.</p></div></section>
<section class="ai-sec alt"><div class="ai-w"><h2>Questions</h2>{faq_html(FAQ_PRICE)}</div></section>
{band("Boost your listing", "Pick a listing, choose a Boost, done.", ("How it works", "/ai"))}"""
    graph = [webpage(path, "BookHomes AI Boost pricing", desc), app_schema(), crumbs_schema(("Pricing", path)), faq_schema(FAQ_PRICE)]
    return page(path, f"BookHomes AI Boost Pricing | {gbp(P30['price_pence'])} for 30 Posts", desc, body, graph)


# --------------------------------------------------------------------------- audience pages
FAQ_HOSTS = [
    FAQ_MAIN[1],
    FAQ_MAIN[5],
    ("I only have one home. Is it worth it?", f"Boost 30 ({gbp(P30['price_pence'])}) is a good start for one home. You can see views, clicks and enquiries for each post in the Results tab and decide from there."),
    FAQ_MAIN[0],
]


def for_hosts():
    path = "/ai/for-airbnb-hosts"
    desc = "BookHomes AI Boost for Airbnb, Booking.com and Vrbo hosts: list your home on BookHomes too, then get guide and Q&A posts that link to it."
    body = f"""<div class="ai-w">{crumbs_html("For Airbnb hosts")}</div>
<section class="ai-hero" style="padding-top:24px"><div class="ai-w ai-hero-g"><div><span class="ai-kick">{icon("home")}For hosts</span>
<h1>Already on Airbnb? Add BookHomes, then boost it</h1>
<p class="ai-lead">Keep listing where you list now. Add your home to BookHomes, then Boost writes guide and Q&amp;A posts about it on bookhomes.co.uk, linking to your listing.</p>
{ctas()}</div>{post_card()}</div></section>
<section class="ai-sec"><div class="ai-w ai-prose"><h2>Why it helps</h2>
<p>Guests ask Google and AI assistants specific questions: "a 3-bedroom house near the coast with parking, for 6". Pages that answer questions like that clearly, with facts, are easier for search engines and assistants to match. Boost writes those pages for your home and area.</p>
<h2>What Boost does for you</h2>
<ul><li>Researches what guests search for in your area.</li><li>Writes guide and Q&amp;A posts from your listing facts and your own words.</li>
<li>Publishes them on bookhomes.co.uk, about one a day, each linking to your listing.</li><li>Shows views, clicks, enquiries and bookings for every post.</li>
<li>Optional: suggestions for your Airbnb text, from text you paste in. We never log in to Airbnb.</li></ul>
<h2 id="contractor-stays">Contractor and work stays</h2>
<p>Bookers for work crews ask about van parking, separate beds, a washer, a desk and weekly rates. Tick Contractors in the Boost tool and the posts answer those questions.</p>
<h2>Questions</h2></div><div class="ai-w">{faq_html(FAQ_HOSTS)}</div></section>
{band()}"""
    graph = [webpage(path, "BookHomes AI Boost for Airbnb hosts", desc), crumbs_schema(("For Airbnb hosts", path)), faq_schema(FAQ_HOSTS)]
    return page(path, "BookHomes AI Boost for Airbnb Hosts", desc, body, graph)


FAQ_PM = [
    ("Can I boost many listings?", "Yes. List each home on BookHomes, then boost the ones you want. Each listing has its own keywords, Prompt and results."),
    ("Do you connect to my channel manager?", "Not for Boost. Your BookHomes listings already have the facts the posts need."),
    ("Who checks the posts?", "Book Homes checks every post before it goes live, and you can remove any post at any time."),
    FAQ_MAIN[0],
]


def for_pms():
    path = "/ai/for-property-managers"
    desc = "BookHomes AI Boost for property managers and serviced accommodation operators: guide and Q&A posts for each BookHomes listing, one-off per listing."
    body = f"""<div class="ai-w">{crumbs_html("For property managers")}</div>
<section class="ai-hero" style="padding-top:24px"><div class="ai-w ai-hero-g"><div><span class="ai-kick">{icon("grid")}For property managers</span>
<h1 style="max-width:18ch">Boost every home you manage</h1>
<p class="ai-lead">List your homes on BookHomes, then boost each one. Keyword research, posts and results per listing, with one-off prices.</p>
{ctas()}
<p class="ai-small">Boost 30 is {gbp(P30['price_pence'])} per listing, one-off. Start with one home.</p></div>{portfolio_card()}</div></section>
<section class="ai-sec alt"><div class="ai-w"><h2>Built for portfolios</h2><p class="ai-sub">Each home gets its own keywords, guests and results.</p>
<ul class="ai-feat">
<li>{icon("home")}<h3>One place</h3><p>Pick any listing in the host portal and press Boost. Switch between homes from one menu.</p></li>
<li>{icon("chat")}<h3>Different guests per home</h3><p>Families, contractors, groups, kosher-keeping guests or long-term lets: tick who each home suits.</p></li>
<li>{icon("gauge")}<h3>Results for owners</h3><p>Views, clicks to the listing, enquiries and bookings for every post, with a CSV download.</p></li>
</ul></div></section>
<section class="ai-sec"><div class="ai-w"><h2>Two common setups</h2><p class="ai-sub">How managers with different kinds of stays use Boost.</p>
<div class="ai-duo">
<article id="serviced-accommodation"><span class="ai-duo-ic">{icon("work")}</span><h3>Serviced accommodation operators</h3>
<p>Corporate, relocation and insurance stays depend on details: invoices, longer-stay terms, workspace, parking and laundry. Use the Prompt box to tell BookHomes AI what to focus on.</p>
<div class="ai-duo-ex"><small>Example Prompt</small><p>Write for relocation and insurance stays. Mention invoices, weekly rates, the desk and the parking space.</p></div></article>
<article><span class="ai-duo-ic">{icon("search")}</span><h3>Your own website</h3>
<p>If you run a direct booking site, your public pages matter as much as your listings. Google says AI features in Search are built on its core ranking systems and that normal SEO best practice still applies, so clear, crawlable, helpful pages come first.</p>
{src_html(["g_opt"])}</article>
</div></div></section>
<section class="ai-sec" style="padding-top:0"><div class="ai-w ai-prose"><h2>Questions</h2></div><div class="ai-w">{faq_html(FAQ_PM)}</div></section>
{band("Boost your first listing", "Start with one home. Boost the rest when you are ready.")}"""
    graph = [webpage(path, "BookHomes AI Boost for property managers", desc), crumbs_schema(("For property managers", path)), faq_schema(FAQ_PM)]
    return page(path, "BookHomes AI Boost for Property Managers", desc, body, graph)


# --------------------------------------------------------------------------- explainers
FAQ_SEARCH = [
    ("Do I need special code to appear in Google's AI Overviews?",
     "Google says there are no extra requirements or special optimisations to appear in AI Overviews or AI Mode. A page needs to be indexed and eligible to show in Google Search with a snippet."),
    ("Does structured data make AI recommend my holiday let?",
     "Not on its own. Google says there is no special schema.org markup needed for its AI features, though structured data still helps with rich results. Google's own vacation rental rich results are limited to eligible partners. Structured data that matches your visible page helps machines read your facts correctly."),
    ("Should I block AI crawlers?",
     "That is your choice. OpenAI, Perplexity and Anthropic each publish separate crawlers for search and for training, so you can allow search crawlers (for example OAI-SearchBot, PerplexityBot and Claude-SearchBot) while blocking training crawlers if you prefer."),
    FAQ_MAIN[0],
]


def short_html(points):
    return '<div class="ai-short"><b>In short</b><ul>' + "".join(f"<li>{icon('check')}<span>{esc(x)}</span></li>" for x in points) + "</ul></div>"


CONTROL = [("list", "Your facts", "Guests, bedrooms, bed types, bathrooms, parking, check-in, accessibility, pets, distances. Say them plainly."),
           ("chat", "Your answers", "The questions guests ask in messages are the questions they ask AI. Answer them in the listing."),
           ("home", "A page you own", "A fast public page about your home, which crawlers can read, with structured data that matches the page."),
           ("link", "Consistency", "The same details on every site you list on."),
           ("search", "Crawler access", "If you have your own site, check robots.txt does not block the search crawlers you want.")]

GPT_STEPS = [("Check robots.txt", "If you have your own website, check robots.txt allows OAI-SearchBot."),
             ("Keep pages open", "Make sure your important pages are plain, fast and readable without logging in."),
             ("State the facts", "Say what guests ask about: guests, beds, parking, check-in, accessibility, distances."),
             ("Stay consistent", "Keep details the same on every site you list on."),
             ("Ask it yourself", "Ask ChatGPT the questions your guests would ask, and note what it says.")]


def ai_search():
    path = "/ai/ai-search-for-holiday-lets"
    desc = "How AI search works for holiday lets: how ChatGPT, Google AI Overviews, Perplexity, Claude, Copilot and Meta AI find stays, and what hosts can do about it."
    body = f"""<div class="ai-w">{crumbs_html("AI search for holiday lets")}</div>
<section class="ai-sec" style="padding-top:28px"><div class="ai-w ai-prose"><span class="ai-kick">{icon("search")}Explainer</span>
<h1 style="max-width:20ch">AI search for holiday lets</h1>
<p class="ai-lead">More guests start with a question to an assistant instead of a list of links. Here is how those answers are put together, and what you can control as a host.</p>
{short_html(["Assistants search the web, read a handful of pages and write a summary with links.", "Clear facts, answered questions and pages crawlers can read are the parts you control.", "No one can promise which home an assistant picks on a given day. We do not."])}
<h2>How AI answers are built</h2>
<p>Most AI assistants that answer travel questions search the web, read a handful of pages and write a summary with links. Google says its AI features are rooted in its core Search ranking and quality systems. OpenAI says OAI-SearchBot is used to surface websites in ChatGPT's search features. Perplexity says PerplexityBot surfaces and links websites in its results. Microsoft's Bing Webmaster Tools now reports when a site is cited in Copilot and Bing AI answers.</p>
<p>So the basics still matter: pages that can be crawled, that state the facts clearly and that are consistent with what the rest of the web says about your home.</p>
<h2>What hosts can control</h2>
<ol class="ai-ctl">{"".join(f'<li>{icon(i)}<div><b>{t}</b><p>{d}</p></div></li>' for i, t, d in CONTROL)}</ol>
<h2>What hosts cannot control</h2>
<div class="ai-cant">{icon("no")}<p>Which listing an assistant picks for a given question, on a given day, in a given place. Anyone who guarantees a ranking or a recommendation is guessing. We do not.</p></div>
<div class="ai-note">BookHomes AI Boost adds clear, factual pages about your BookHomes listing and its area, and shows you what they did. It does not guarantee rankings or bookings.</div>
<h2>Read more</h2>
<div class="ai-links"><a href="/guides/ai-search-for-holiday-lets-explained">AI search for holiday lets explained (full guide)</a><a href="/guides/google-ai-overviews-and-short-lets">Google AI Overviews and short lets</a>
<a href="/guides/structured-data-for-holiday-rentals-vacationrental-schema">Structured data for holiday rentals</a><a href="/guides/perplexity-and-holiday-let-discovery">Perplexity and holiday let discovery</a></div>
{src_html(["g_opt", "oai", "pplx", "claude", "bing", "meta"])}
<h2>Questions</h2></div><div class="ai-w">{faq_html(FAQ_SEARCH)}</div></section>
{band()}"""
    graph = [webpage(path, "AI search for holiday lets", desc), crumbs_schema(("AI search for holiday lets", path)), faq_schema(FAQ_SEARCH)]
    return page(path, "AI Search for Holiday Lets: How Guests Find Stays Now", desc, body, graph)


FAQ_GPT = [
    ("How does ChatGPT find holiday lets?",
     "When ChatGPT searches the web it relies on its search crawler, OAI-SearchBot, among other sources. OpenAI says sites that opt out of OAI-SearchBot will not be shown in ChatGPT search answers, though they can still appear as navigational links."),
    ("Is GPTBot the same as OAI-SearchBot?",
     "No. OpenAI says GPTBot crawls content that may be used to train its models, and its setting is independent of OAI-SearchBot. You can block one and allow the other."),
    ("How long does a robots.txt change take for ChatGPT?", "OpenAI says it can take about 24 hours after a robots.txt update for its systems to adjust."),
    FAQ_MAIN[0],
]


def chatgpt():
    path = "/ai/chatgpt-visibility-for-holiday-lets"
    desc = "ChatGPT visibility for holiday lets: how ChatGPT search finds stays, the OAI-SearchBot and GPTBot crawlers, and practical steps for hosts. No guarantees, just facts."
    body = f"""<div class="ai-w">{crumbs_html("ChatGPT visibility")}</div>
<section class="ai-sec" style="padding-top:28px"><div class="ai-w ai-prose"><span class="ai-kick">{icon("chat")}Explainer</span>
<h1 style="max-width:20ch">ChatGPT visibility for holiday lets</h1>
<p class="ai-lead">What actually decides whether ChatGPT can mention your holiday let, and the steps that are worth your time.</p>
{short_html(["Allow OAI-SearchBot if you want your site to show up in ChatGPT search answers.", "GPTBot is for training OpenAI's models. Blocking it is a separate choice.", "Plain, consistent facts on pages anyone can read are the steps worth your time."])}
<h2>The crawlers that matter</h2>
<div class="ai-bots">
<div class="ai-bot"><code>OAI-SearchBot</code><span class="tag go">{icon("check")}Allow it to appear</span><p>OpenAI says it is used to surface websites in ChatGPT's search features. If you want to appear in ChatGPT search answers, allow it.</p></div>
<div class="ai-bot"><code>GPTBot</code><span class="tag">Your choice</span><p>Crawls content that may be used to train OpenAI's models. Blocking it is a separate choice and does not affect OAI-SearchBot.</p></div>
<div class="ai-bot"><code>ChatGPT-User</code><span class="tag">Started by a user</span><p>Visits a page when a user asks ChatGPT to, for example to read a link. OpenAI says robots.txt rules may not apply to these user-initiated visits.</p></div>
</div>
<h2>Practical steps for hosts</h2>
<ol class="ai-chk">{"".join(f'<li><b>{t}</b><p>{d}</p></li>' for t, d in GPT_STEPS)}</ol>
<div class="ai-note">No one can guarantee ChatGPT will recommend a particular home. ChatGPT writes answers from what it finds and what it judges useful. We work on the parts you can control.</div>
<h2>Read more</h2>
<div class="ai-links"><a href="/guides/how-to-get-airbnb-recommended-by-chatgpt-2026">How to get your Airbnb recommended by ChatGPT in 2026</a><a href="/guides/writing-listing-descriptions-ai-assistants-understand">Writing listing descriptions AI assistants understand</a>
<a href="/guides/llms-txt-for-small-accommodation-websites">llms.txt for small accommodation websites</a><a href="/ai/ai-search-for-holiday-lets">AI search for holiday lets</a></div>
{src_html(["oai"])}
<h2>Questions</h2></div><div class="ai-w">{faq_html(FAQ_GPT)}</div></section>
{band()}"""
    graph = [webpage(path, "ChatGPT visibility for holiday lets", desc), crumbs_schema(("ChatGPT visibility", path)), faq_schema(FAQ_GPT)]
    return page(path, "ChatGPT Visibility for Holiday Lets | BookHomes AI", desc, body, graph)


# --------------------------------------------------------------------------- write
PAGES = [("ai/index.html", "/ai", ai_home), ("ai/pricing/index.html", "/ai/pricing", ai_pricing),
         ("ai/for-airbnb-hosts/index.html", "/ai/for-airbnb-hosts", for_hosts),
         ("ai/for-property-managers/index.html", "/ai/for-property-managers", for_pms),
         ("ai/ai-search-for-holiday-lets/index.html", "/ai/ai-search-for-holiday-lets", ai_search),
         ("ai/chatgpt-visibility-for-holiday-lets/index.html", "/ai/chatgpt-visibility-for-holiday-lets", chatgpt)]


def write_all():
    urls = []
    for rel, path, fn in PAGES:  # writes only these files: ai/app (the app) is left alone
        B.write(rel, fn())
        urls.append(B.DOMAIN + path)
    return urls
