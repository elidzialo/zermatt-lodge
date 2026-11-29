"""BookHomes AI marketing pages (29 Nov 2026): /ai, /ai/pricing, /ai/for-airbnb-hosts, /ai/for-property-managers,
/ai/ai-search-for-holiday-lets, /ai/chatgpt-visibility-for-holiday-lets.

Called by bh_pages.write_all(). Returns the sitemap URLs. The app itself lives at /ai/app and is built separately
(never delete or write ai/app here). Checkout buttons: assets/bh-ai.js posts {plan} or {pack} to the
bookhomes-ai-billing function and falls back to /ai/app?start=<plan>.

Copy rules (owner, 29 Nov 2026):
- Never promise rankings, citations or bookings. We improve the signals AI engines and search use; results are not guaranteed.
- No testimonials, customer counts, invented stats, "was" prices, urgency or scarcity. Example content is always labelled "Example".
- Neutral about every platform (Airbnb, Booking.com, Vrbo, the AI engines): no disparaging, no logos or trademark styling.
- We never log in to a host's Airbnb (or other) account and never message guests. Hosts paste a public link and approve everything.
- Prices in GBP. VAT treatment not confirmed, so no VAT wording. Contact by email only (cs@zugati.co.uk), no phone numbers.
- Community safety rule (seo/next-posts.md) applies to any example copy: no community locations or details.
- Every fact about Google, OpenAI, Perplexity, Anthropic, Microsoft or Meta is sourced and dated (SOURCES below).
"""
import build_listings as B
from bh_icons import icon

CHECKED = "29 November 2026"
APP = "/ai/app"
FREE = APP + "?start=free"
EMAIL = "cs@zugati.co.uk"
ENGINES = ["ChatGPT", "Google AI Overviews", "Gemini", "Perplexity", "Claude", "Microsoft Copilot", "Meta AI"]

PLANS = [
    # key, name, price (GBP / month), unit, blurb, bullets
    ("free", "Free", 0, "", "See where you stand.",
     ["AI Visibility Score for 1 listing", "Your top fixes, in plain English", "No card needed"]),
    ("pro", "Pro", 29, "per listing / month", "Fix it and keep it fixed.",
     ["Everything in Free", "Weekly AI check across engines", "Optimised listing copy and AI answer pack",
      "Public AI profile page with structured data", "Chat assistant", "100 credits a month for posts and ads"]),
    ("autopilot", "Agent Autopilot", 99, "/ month add-on", "Let the agent do the weekly work.",
     ["Add-on to Pro", "Agent plans and drafts your weekly tasks", "Refreshes copy and runs checks for you",
      "Everything waits for your approval", "Uses your credits for posts and ads"]),
]
PACKS = [("200", 19), ("600", 49), ("1500", 99)]
CREDITS = [("Social post (Facebook, Instagram and similar)", 1), ("Google Business Profile post", 1),
           ("Meta ad set (copy and targeting ideas)", 3), ("Guide page about your area or stay", 5)]

SOURCES = {
    "g_ai": ("Google Search Central: AI features and your website (updated 10 December 2025)",
             "https://developers.google.com/search/docs/appearance/ai-features"),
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


def plan_btn(key, label, ghost=False):
    cls = "btn ghost" if ghost else "btn"
    if key == "free":
        return f'<a class="{cls}" href="{FREE}">{esc(label)}</a>'
    return f'<a class="{cls}" href="{APP}?start={key}" data-plan="{key}">{esc(label)}</a>'


def ctas(second=("See pricing", "/ai/pricing")):
    s = f'<a class="btn ghost" href="{second[1]}">{esc(second[0])}</a>' if second else ""
    return f'<div class="ai-ctas"><a class="btn" href="{FREE}">Get your free AI score</a>{s}</div>'


def band(h="See how AI reads your listing", p="Paste your listing link. You get your AI Visibility Score and the first fixes in a few minutes. Free for one listing."):
    return (f'<section class="ai-sec"><div class="ai-w"><div class="ai-band"><h2>{esc(h)}</h2><p>{esc(p)}</p>'
            f'{ctas(("Pricing", "/ai/pricing"))}</div></div></section>')


def page(path, title, desc, body, graph):
    extra = (f'<link rel="stylesheet" href="/assets/bh-ai.css?v={B.asset_v("bh-ai.css")}">\n'
             f'<script src="/assets/bh-ai.js?v={B.asset_v("bh-ai.js")}" defer></script>\n')
    schema = {"@context": "https://schema.org", "@graph": graph}
    return (B.head(title, desc, path, schema=schema, extra=extra, body_class="ai", site_name="BookHomes AI")
            + B.header() + f'<main class="ai-main" id="content">{body}</main>\n' + B.footer() + B.end())


def webpage(path, name, desc, typ="WebPage"):
    return {"@type": typ, "@id": B.DOMAIN + path + "#page", "name": name, "url": B.DOMAIN + path, "description": desc,
            "inLanguage": "en-GB", "isPartOf": {"@id": B.DOMAIN + "/#website"}, "about": {"@id": B.DOMAIN + "/ai#app"}}


# --------------------------------------------------------------------------- shared blocks
def score_card():
    """Example score ring. Clearly labelled as an example; not a real listing or a real result."""
    score, r = 72, 52
    full = 2 * 3.14159 * r
    off = full * (1 - score / 100)
    bars = [("Clear facts (rooms, beds, guests)", 90), ("Answers guests ask", 64), ("Area and nearby", 70), ("Found on the web", 55)]
    bh = "".join(f'<div><span>{esc(n)}</span><span>{v}</span><i><b style="width:{v}%"></b></i></div>' for n, v in bars)
    return f"""<div class="ai-score" role="img" aria-label="Example AI Visibility Score of {score} out of 100 for a made-up listing">
<span class="ai-tag">Example</span>
<div class="ai-ring"><div class="ai-ring-w"><svg viewBox="0 0 132 132" aria-hidden="true"><defs><linearGradient id="aiG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f4d3a"/><stop offset="1" stop-color="#e3a35a"/></linearGradient></defs>
<circle class="tr" cx="66" cy="66" r="{r}"/><circle class="v" cx="66" cy="66" r="{r}" stroke-dasharray="{full:.1f}" stroke-dashoffset="{off:.1f}"/></svg>
<span class="num">{score}<small>/100</small></span></div>
<div><h3>AI Visibility Score</h3><p class="ai-small">A made-up 3-bedroom cottage, to show what the report looks like.</p></div></div>
<div class="ai-bars">{bh}</div>
<ul class="ai-fix"><li>{icon("check")}<span>Say how many beds are doubles, singles or sofa beds</span></li><li>{icon("check")}<span>Add parking, check-in time and step-free access</span></li><li>{icon("check")}<span>Answer the 10 questions guests ask AI most</span></li></ul>
</div>"""


STEPS = [
    ("Add your listing link", "Paste the public link to your Airbnb, Booking.com, Vrbo or own-website listing. No logins to those sites, ever."),
    ("Get your AI score and fixes", "We read your listing the way AI assistants and search engines do, score it out of 100 and list the fixes that matter most."),
    ("BookHomes AI writes and publishes", "It drafts better copy, an answer pack and a public profile page for your home. You approve, then copy it to your listing or publish it."),
]


def steps_html():
    return '<ol class="ai-steps">' + "".join(f"<li><h3>{esc(t)}</h3><p>{esc(d)}</p></li>" for t, d in STEPS) + "</ol>"


FEATURES = [
    ("gauge", "AI Visibility Score", "One score out of 100 for how clearly AI engines can understand and recommend your home, with the reasons."),
    ("search", "Weekly AI check", "Each week we ask guest-style questions across AI engines and show whether your home or website came up. What we saw, not a promise."),
    ("book", "Optimised listing copy", "Clear, honest titles and descriptions with the facts AI assistants look for. Written for guests first."),
    ("chat", "AI answer pack", "Short, factual answers to the questions guests ask: parking, beds, check-in, accessibility, what is nearby."),
    ("link", "Public AI profile page", "A fast page about your home on bookhomes.co.uk with clean schema.org structured data and a link to where guests book."),
    ("sparkle", "Posts and Meta ad copy", "Social posts, Google Business Profile posts and Meta ad sets drafted from your listing, using credits."),
    ("users", "Chat assistant", "Ask questions about your listing, your score or a guest message, and get a draft back in seconds."),
    ("bolt", "Agent Autopilot", "An agent that plans and drafts your weekly tasks, runs the checks and queues everything for your approval."),
]


def features_html():
    return '<ul class="ai-feat">' + "".join(f"<li>{icon(i)}<h3>{esc(t)}</h3><p>{esc(d)}</p></li>" for i, t, d in FEATURES) + "</ul>"


WHO = [
    ("/ai/for-airbnb-hosts", "Airbnb, Booking.com and Vrbo hosts", "One home or a few. Keep listing where you list now, and be easier for AI to recommend."),
    ("/ai/for-property-managers", "Property managers", "Many listings, one dashboard. Scores, fixes and drafts for every home you manage."),
    ("/ai/for-property-managers#serviced-accommodation", "Serviced accommodation operators", "Work stays, relocations and longer bookings, described so AI can match them to the right guest."),
    ("/ai/for-airbnb-hosts#contractor-stays", "Contractor-stay hosts", "Van parking, separate beds, desks and wifi: the facts crews and bookers ask AI about."),
]


def who_html():
    return '<div class="ai-who">' + "".join(f'<a href="{p}"><h3>{esc(t)}</h3><p>{esc(d)}</p><span class="more">Read more ›</span></a>' for p, t, d in WHO) + "</div>"


def before_after():
    return f"""<div class="ai-ba">
<figure><figcaption>Example: before</figcaption><p>Gorgeous cosy cottage!! Perfect getaway, close to everything. Sleeps lots. Message me for details. Book now!</p></figure>
<figure class="after"><figcaption>Example: after</figcaption><p>Three-bedroom stone cottage for up to 6 guests, a 10-minute walk from the village centre and train station. One king, one double and a twin room. Free parking for two cars on the drive, fast wifi with a desk, and self check-in from 3pm.</p>
<ul><li>Facts first: guests, beds, parking, check-in</li><li>Distances you can check, no "close to everything"</li><li>No claims you cannot back up</li></ul></figure>
</div>
<p class="ai-small">Made-up listing to show the style. Your copy is written from your own listing and checked by you before you use it.</p>"""


def pricing_cards():
    out = []
    for key, name, price, unit, blurb, bullets in PLANS:
        pr = "£0" if not price else f"£{price}"
        lis = "".join(f"<li>{icon('check')}<span>{esc(b)}</span></li>" for b in bullets)
        label = "Get your free AI score" if key == "free" else ("Start Pro" if key == "pro" else "Add Agent Autopilot")
        out.append(f'<div class="ai-plan{" pop" if key == "pro" else ""}"><h3>{esc(name)}</h3><p class="ai-small">{esc(blurb)}</p>'
                   f'<p class="pr">{pr} <small>{esc(unit)}</small></p><ul>{lis}</ul>{plan_btn(key, label, ghost=(key == "autopilot"))}</div>')
    return '<div class="ai-plans">' + "".join(out) + '</div><p class="ai-small" style="margin-top:12px">Prices in GBP. Monthly plans, cancel anytime.</p>'


def packs_html():
    return '<div class="ai-packs">' + "".join(
        f'<div class="ai-pack"><b>{n} credits</b><span class="muted">£{p}, one-off</span>'
        f'<a class="btn ghost" href="{APP}?start=pack-{n}" data-pack="{n}">Buy {n} credits</a></div>' for n, p in PACKS) + "</div>"


def credit_table():
    rows = "".join(f"<tr><td>{esc(n)}</td><td>{c}</td></tr>" for n, c in CREDITS)
    return f'<div class="tblwrap"><table class="ai-tbl"><tr><th>What the AI makes</th><th>Credits</th></tr>{rows}</table></div>'


def promo_card():
    """Card linking to /ai, used on /hosts and /become-a-host (bh_hosts.py)."""
    return (f'<a class="ai-promo" href="/ai">{icon("sparkle")}<span><b>New: BookHomes AI</b>'
            f'<small>Get your listing found on Google and AI assistants like ChatGPT. Free AI score for any listing, on any site.</small></span>'
            f'<span class="go">Get your score ›</span></a>')


def app_schema():
    offers = [{"@type": "Offer", "name": "Free", "price": "0", "priceCurrency": "GBP", "description": "AI Visibility Score for 1 listing"},
              {"@type": "Offer", "name": "Pro", "price": "29", "priceCurrency": "GBP", "description": "Per listing per month, 100 credits a month",
               "priceSpecification": {"@type": "UnitPriceSpecification", "price": "29", "priceCurrency": "GBP", "unitText": "per listing per month",
                                      "billingDuration": "P1M"}},
              {"@type": "Offer", "name": "Agent Autopilot", "price": "99", "priceCurrency": "GBP", "description": "Monthly add-on to Pro",
               "priceSpecification": {"@type": "UnitPriceSpecification", "price": "99", "priceCurrency": "GBP", "unitText": "per month",
                                      "billingDuration": "P1M"}}]
    offers += [{"@type": "Offer", "name": f"{n} credits", "price": str(p), "priceCurrency": "GBP", "description": "One-off credit pack"} for n, p in PACKS]
    return {"@type": "SoftwareApplication", "@id": B.DOMAIN + "/ai#app", "name": "BookHomes AI", "url": B.DOMAIN + "/ai",
            "applicationCategory": "BusinessApplication", "operatingSystem": "Web browser",
            "description": "AI visibility tool for short-let hosts: an AI Visibility Score, weekly checks across AI engines, optimised listing copy, an AI answer pack, a public profile page with structured data, posts and ad copy, and an approval-first agent.",
            "publisher": {"@type": "Organization", "name": "Book Homes", "url": B.DOMAIN + "/", "email": EMAIL},
            "offers": offers}


# --------------------------------------------------------------------------- /ai
FAQ_MAIN = [
    ("Can you guarantee I rank on ChatGPT?",
     "No, and nobody honestly can. AI engines decide for themselves what to show, and answers change from day to day. What we do is improve the signals they use: clear facts about your home, answers to the questions guests ask, a fast public page that search engines and AI crawlers can read, and consistent details across the web. Our weekly check shows what we saw, so you can judge for yourself."),
    ("Do I need to list on BookHomes?",
     "No. BookHomes AI works for any short-let host on any site: Airbnb, Booking.com, Vrbo, your own website or a mix. Listing your home on the Book Homes marketplace is a separate, optional choice."),
    ("Does it post for me?",
     "It drafts, you approve. Posts, ad copy, listing copy and profile pages are drafts until you say yes. Nothing goes out in your name without your approval."),
    ("Is it against Airbnb rules?",
     "BookHomes AI never logs in to your Airbnb account, never messages your guests and never changes your listing. You paste your public listing link, we suggest improvements, and you stay in control of what you copy back. As with any tool, read the terms of the sites you list on."),
    ("Which AI engines do you check?",
     "Our weekly check asks guest-style questions across engines such as ChatGPT, Google AI Overviews and Gemini, Perplexity, Claude, Microsoft Copilot and Meta AI, where they can be checked. Results depend on the question, the day and where the guest is, so we show what we saw rather than a ranking."),
    ("What are credits?",
     "Credits pay for the things the AI makes for you beyond the core plan: a social post or Google Business Profile post is 1 credit, a Meta ad set is 3 and a guide page is 5. Pro includes 100 credits a month and you can buy packs of 200, 600 or 1,500."),
    ("Can I cancel?",
     "Yes. Pro and Agent Autopilot are monthly and you can cancel anytime."),
    ("Do you use my data to improve BookHomes AI?",
     "Yes, unless you switch it off. We use your listing details and results (which drafts you approve or edit, and what our AI checks see) to improve the suggestions BookHomes AI makes for every host. Before we store anything we remove personal details: names, emails, phone numbers, street addresses and postcodes, guest details and payment details. You can switch this off at any time in Settings; we then stop collecting your data and remove it from our training set. Our privacy policy explains more."),
]


def ai_home():
    path = "/ai"
    desc = "BookHomes AI helps short-let hosts get found on Google and AI assistants like ChatGPT, Gemini and Perplexity. Free AI score for any listing, on any site."
    engines = "".join(f"<li>{esc(e)}</li>" for e in ENGINES)
    body = f"""<section class="ai-hero"><div class="ai-w ai-hero-g">
<div><span class="ai-kick">{icon("sparkle")}BookHomes AI</span>
<h1>Get your holiday let found by AI</h1>
<p class="ai-lead">Guests now ask ChatGPT, Google's AI answers and other assistants where to stay. BookHomes AI shows how they read your listing, fixes what is missing and writes the content that helps them recommend you.</p>
{ctas()}
<p class="ai-small">For any short-let host, on any platform. No logins to your Airbnb or other accounts.</p>
<ul class="ai-engines" aria-label="AI engines and search we check">{engines}</ul></div>
{score_card()}
</div></section>
<section class="ai-sec"><div class="ai-w"><h2>How it works</h2><p class="ai-sub">Three steps. You stay in control at every one.</p>{steps_html()}</div></section>
<section class="ai-sec alt"><div class="ai-w"><h2>What you get</h2><p class="ai-sub">Built for hosts, written in plain English, and honest about what AI search can and cannot do.</p>{features_html()}</div></section>
<section class="ai-sec"><div class="ai-w"><h2>Facts first, so AI can understand you</h2><p class="ai-sub">AI assistants answer with facts: how many guests, which beds, parking, check-in, how far to the station. Listings that say these clearly are easier to match to a guest's question.</p>{before_after()}</div></section>
<section class="ai-sec alt"><div class="ai-w"><h2>Who it's for</h2><p class="ai-sub">Any short-let host, on any site.</p>{who_html()}</div></section>
<section class="ai-sec"><div class="ai-w"><h2>Simple pricing</h2><p class="ai-sub">Start free. Upgrade a listing when you want the fixes done for you. <a href="/ai/pricing">Full pricing and credits</a>.</p>{pricing_cards()}</div></section>
<section class="ai-sec alt"><div class="ai-w"><h2>Learn how AI search works for holiday lets</h2>
<div class="ai-links"><a href="/ai/ai-search-for-holiday-lets">AI search for holiday lets</a><a href="/ai/chatgpt-visibility-for-holiday-lets">ChatGPT visibility for holiday lets</a>
<a href="/guides/how-to-get-airbnb-recommended-by-chatgpt-2026">How to get your Airbnb recommended by ChatGPT</a><a href="/guides/writing-listing-descriptions-ai-assistants-understand">Writing listing descriptions AI assistants understand</a></div></div></section>
<section class="ai-sec"><div class="ai-w"><h2>Questions</h2>{faq_html(FAQ_MAIN)}
<p class="ai-small" style="margin-top:20px">Questions we have not answered? Email <a href="mailto:{EMAIL}">{EMAIL}</a>.</p></div></section>
{band()}"""
    graph = [webpage(path, "BookHomes AI: get your holiday let found by AI", desc), app_schema(),
             {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Book Homes", "item": B.DOMAIN + "/"},
                                                             {"@type": "ListItem", "position": 2, "name": "BookHomes AI", "item": B.DOMAIN + "/ai"}]},
             faq_schema(FAQ_MAIN)]
    return page(path, "BookHomes AI | Get Your Holiday Let Found by AI", desc, body, graph)


# --------------------------------------------------------------------------- /ai/pricing
FAQ_PRICE = [
    ("Is the free AI score really free?", "Yes. You can score one listing on the Free plan without a card."),
    ("Why is Pro priced per listing?", "Each listing gets its own checks, copy, answer pack and profile page, so the work grows with the number of homes. Managers with many listings pay for the listings they switch on."),
    ("What happens if I run out of credits?", "Your plan keeps working. You only need credits for extra things like posts, ad sets and guide pages, and you can buy a pack whenever you need more."),
    ("Do I need Pro to use Agent Autopilot?", "Yes. Agent Autopilot is an add-on to Pro. It uses the same approvals: the agent drafts, you decide."),
    ("Can I cancel anytime?", "Yes. Pro and Agent Autopilot are monthly. Cancel anytime and your plan stops at the end of the month you have paid for."),
    ("Is my data used to train your AI?", "Optional, and on by default. With personal details removed, your listing details and results help improve BookHomes AI. It does not change your price, and you can switch it off at any time in Settings."),
    FAQ_MAIN[0],
]


def ai_pricing():
    path = "/ai/pricing"
    desc = "BookHomes AI pricing in GBP: Free AI score for 1 listing, Pro £29 a month per listing with 100 credits, Agent Autopilot £99 a month add-on, credit packs from £19."
    body = f"""<div class="ai-w">{crumbs_html("Pricing")}</div>
<section class="ai-sec" style="padding-top:28px"><div class="ai-w"><span class="ai-kick">{icon("tag")}Pricing</span>
<h1 style="max-width:20ch">Start free. Pay per listing when you want more.</h1>
<p class="ai-lead">No setup fee. Monthly plans you can cancel anytime. Prices in GBP.</p>
{pricing_cards()}
<p class="ai-small" style="margin-top:6px">Every plan: we use listing details and results, with personal details removed, to improve BookHomes AI. You can switch this off in Settings at any time, on any plan. <a href="/privacy">Privacy policy</a>.</p></div></section>
<section class="ai-sec alt"><div class="ai-w"><h2>Credit packs</h2><p class="ai-sub">Credits pay for the extra things the AI makes for you. Pro includes 100 credits every month. Need more? Buy a pack.</p>
{packs_html()}
<h2 style="margin-top:44px">What credits buy</h2>{credit_table()}
<p class="ai-small" style="margin-top:12px">Google Business Profile posts need a Business Profile you are allowed to have. Google's rules say rental properties such as vacation homes are not eligible on their own, while sales or leasing offices are. See the source below.</p>
{src_html(["g_gbp"])}</div></section>
<section class="ai-sec"><div class="ai-w"><h2>Why we price it this way</h2><div class="ai-prose">
<ul><li><b>Free to see the problem.</b> Most hosts have never seen how AI reads their listing. The score should cost nothing.</li>
<li><b>Per listing for the work.</b> Checks, copy and profile pages are per home, so the price follows the number of homes.</li>
<li><b>Credits for the extras.</b> Posts and ads vary a lot from host to host, so you pay for what you use.</li></ul>
</div><h2 style="margin-top:44px">Questions</h2>{faq_html(FAQ_PRICE)}</div></section>
{band("Score your listing for free", "One listing, no card. See your AI Visibility Score and your top fixes.")}"""
    graph = [webpage(path, "BookHomes AI pricing", desc), app_schema(), crumbs_schema(("Pricing", path)), faq_schema(FAQ_PRICE)]
    return page(path, "BookHomes AI Pricing | Free Score, Pro £29 per Listing", desc, body, graph)


# --------------------------------------------------------------------------- audience pages
FAQ_HOSTS = [
    FAQ_MAIN[3],
    ("Will this change my Airbnb listing?", "Not by itself. BookHomes AI gives you improved text and answers. You choose what to paste into your Airbnb, Booking.com or Vrbo listing."),
    ("I only have one home. Is it worth it?", "Start with the free score. If your listing already says everything clearly, the score will show it and you may not need more."),
    FAQ_MAIN[0],
]


def for_hosts():
    path = "/ai/for-airbnb-hosts"
    desc = "BookHomes AI for Airbnb, Booking.com and Vrbo hosts: see how AI assistants read your listing, fix what is missing and get clear copy and answers. Free score."
    body = f"""<div class="ai-w">{crumbs_html("For Airbnb hosts")}</div>
<section class="ai-hero" style="padding-top:24px"><div class="ai-w ai-hero-g"><div><span class="ai-kick">{icon("home")}For hosts</span>
<h1>Help AI recommend your Airbnb</h1>
<p class="ai-lead">Whether you list on Airbnb, Booking.com, Vrbo or all three, guests increasingly start with a question to an AI assistant. BookHomes AI makes sure the facts about your home are clear, complete and easy to find.</p>
{ctas()}</div>{score_card()}</div></section>
<section class="ai-sec"><div class="ai-w ai-prose"><h2>What changes for hosts</h2>
<p>A guest who asks "a quiet 3-bedroom cottage near the coast with parking, for 6" gets an answer built from pages the assistant can read and trust. Listings that clearly state guests, beds, parking, check-in, accessibility and distances are easier to match to questions like that.</p>
<p>You keep listing exactly where you list now. BookHomes AI does not replace any platform. It helps your listing, and the wider web around it, say the right things.</p>
<h2>What BookHomes AI does for you</h2>
<ul><li>Scores your listing out of 100 and explains the score.</li><li>Rewrites your title and description with facts first. You approve every word.</li>
<li>Builds an answer pack: short answers to the questions guests ask.</li><li>Publishes a public profile page for your home with structured data, linking to where guests book.</li>
<li>Checks weekly what AI engines say when asked guest-style questions.</li></ul>
<h2 id="contractor-stays">Contractor and work stays</h2>
<p>Bookers for work crews ask very specific questions: van parking, separate beds, a washer, a desk, how far to the site. BookHomes AI makes sure your listing answers them in plain words.</p>
<h2>Questions</h2></div><div class="ai-w">{faq_html(FAQ_HOSTS)}</div></section>
{band()}"""
    graph = [webpage(path, "BookHomes AI for Airbnb hosts", desc), crumbs_schema(("For Airbnb hosts", path)), faq_schema(FAQ_HOSTS)]
    return page(path, "BookHomes AI for Airbnb Hosts | Be Found by AI", desc, body, graph)


FAQ_PM = [
    ("Can I manage many listings in one account?", "Yes. Pro is priced per listing, so you switch it on for the homes you want and see every score in one place."),
    ("Do you connect to my channel manager?", "Not today. You paste public listing links. That keeps things simple and means we never need your channel manager or platform logins."),
    ("Who approves the drafts?", "You, or whoever you choose on your team. Nothing is published without approval."),
    FAQ_MAIN[0],
]


def for_pms():
    path = "/ai/for-property-managers"
    desc = "BookHomes AI for property managers and serviced accommodation operators: AI scores, fixes, copy and weekly AI checks for every listing, priced per listing."
    body = f"""<div class="ai-w">{crumbs_html("For property managers")}</div>
<section class="ai-sec" style="padding-top:28px"><div class="ai-w"><span class="ai-kick">{icon("grid")}For property managers</span>
<h1 style="max-width:18ch">AI visibility for every home you manage</h1>
<p class="ai-lead">Scores, fixes and drafts across your whole portfolio, priced per listing. Your team approves, BookHomes AI does the writing.</p>
{ctas()}</div></section>
<section class="ai-sec alt"><div class="ai-w ai-prose"><h2>Built for portfolios</h2>
<ul><li><b>One view of every listing.</b> See which homes AI engines understand well and which need work.</li>
<li><b>Consistent facts everywhere.</b> The same beds, guests and rules on every site and on your own website.</li>
<li><b>Owner-ready reporting.</b> Show owners what you changed and what the weekly AI check saw.</li>
<li><b>Agent Autopilot.</b> An agent drafts the weekly tasks for each home and queues them for approval.</li></ul>
<h2 id="serviced-accommodation">Serviced accommodation operators</h2>
<p>Corporate, relocation and insurance stays depend on details: invoices, longer-stay terms, workspace, parking and laundry. BookHomes AI writes them clearly so assistants can match your homes to the right bookers.</p>
<h2>Your own website</h2>
<p>If you run a direct booking site, your public pages matter as much as your listings. Google says AI features in Search are built on its core ranking systems and that normal SEO best practice still applies, so clear, crawlable, helpful pages come first.</p>
{src_html(["g_opt"])}
<h2>Questions</h2></div><div class="ai-w">{faq_html(FAQ_PM)}</div></section>
{band("Score one listing free", "Start with one home. Switch on Pro for the rest when you are ready.")}"""
    graph = [webpage(path, "BookHomes AI for property managers", desc), crumbs_schema(("For property managers", path)), faq_schema(FAQ_PM)]
    return page(path, "BookHomes AI for Property Managers | AI Visibility", desc, body, graph)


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


def ai_search():
    path = "/ai/ai-search-for-holiday-lets"
    desc = "How AI search works for holiday lets: how ChatGPT, Google AI Overviews, Perplexity, Claude, Copilot and Meta AI find stays, and what hosts can do about it."
    body = f"""<div class="ai-w">{crumbs_html("AI search for holiday lets")}</div>
<section class="ai-sec" style="padding-top:28px"><div class="ai-w ai-prose"><span class="ai-kick">{icon("search")}Explainer</span>
<h1 style="max-width:20ch">AI search for holiday lets</h1>
<p class="ai-lead">More guests start with a question to an assistant instead of a list of links. Here is how those answers are put together, and what you can control as a host.</p>
<h2>How AI answers are built</h2>
<p>Most AI assistants that answer travel questions search the web, read a handful of pages and write a summary with links. Google says its AI features are rooted in its core Search ranking and quality systems. OpenAI says OAI-SearchBot is used to surface websites in ChatGPT's search features. Perplexity says PerplexityBot surfaces and links websites in its results. Microsoft's Bing Webmaster Tools now reports when a site is cited in Copilot and Bing AI answers.</p>
<p>So the basics still matter: pages that can be crawled, that state the facts clearly and that are consistent with what the rest of the web says about your home.</p>
<h2>What hosts can control</h2>
<ol><li><b>Your facts.</b> Guests, bedrooms, bed types, bathrooms, parking, check-in, accessibility, pets, distances. Say them plainly.</li>
<li><b>Your answers.</b> The questions guests ask in messages are the questions they ask AI. Answer them in the listing.</li>
<li><b>A page you own.</b> A fast public page about your home, which crawlers can read, with structured data that matches the page.</li>
<li><b>Consistency.</b> The same details on every site you list on.</li>
<li><b>Crawler access.</b> If you have your own site, check robots.txt does not block the search crawlers you want.</li></ol>
<h2>What hosts cannot control</h2>
<p>Which listing an assistant picks for a given question, on a given day, in a given place. Anyone who guarantees a ranking or a recommendation is guessing. We do not.</p>
<div class="ai-note">BookHomes AI improves the signals above and shows you, each week, what AI engines said when asked guest-style questions. It does not guarantee rankings or bookings.</div>
<h2>Read more</h2>
<div class="ai-links"><a href="/guides/ai-search-for-holiday-lets-explained">AI search for holiday lets explained (full guide)</a><a href="/guides/google-ai-overviews-and-short-lets">Google AI Overviews and short lets</a>
<a href="/guides/structured-data-for-holiday-rentals-vacationrental-schema">Structured data for holiday rentals</a><a href="/guides/perplexity-and-holiday-let-discovery">Perplexity and holiday let discovery</a></div>
{src_html(["g_ai", "g_opt", "oai", "pplx", "claude", "bing", "meta"])}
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
<h2>The crawlers that matter</h2>
<ul><li><b>OAI-SearchBot</b>: OpenAI says it is used to surface websites in ChatGPT's search features. If you want to appear in ChatGPT search answers, allow it.</li>
<li><b>GPTBot</b>: crawls content that may be used to train OpenAI's models. Blocking it is a separate choice and does not affect OAI-SearchBot.</li>
<li><b>ChatGPT-User</b>: visits a page when a user asks ChatGPT to, for example to read a link. OpenAI says robots.txt rules may not apply to these user-initiated visits.</li></ul>
<h2>Practical steps for hosts</h2>
<ol><li>If you have your own website, check robots.txt allows OAI-SearchBot.</li>
<li>Make sure your important pages are plain, fast and readable without logging in.</li>
<li>State the facts guests ask about: guests, beds, parking, check-in, accessibility, distances.</li>
<li>Keep details the same on every site you list on.</li>
<li>Ask ChatGPT the questions your guests would ask, and note what it says. BookHomes AI does this for you each week.</li></ol>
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
