"""Long-term lets (29 Nov 2026): homes to rent by the month, like OpenRent. Enquiries only: no booking or payment on Book Homes.

A listing is a long-term let when business.rental_type == "long"; its details are in business.let (rent_pcm, deposit,
available_from, furnished, bills, periodic, min_term_months, council_tax_band, epc_rating, pets_considered, max_occupants,
hmo_licence), set by the host in /host and validated in supabase/functions/_shared/bh_listing.ts.

Pages (called by build_listings.build()):
  listing pages for long-term lets: "£X pcm", deposit, key facts, EPC, and a "Request a viewing / Enquire" form (assets/bh-let.js,
    action let_enquiry on bookhomes-messages: it goes into the host's messages and the host gets an email)
  /long-term-lets            hub with JSON-LD (CollectionPage, ItemList of Accommodation with a monthly Offer, FAQ)
  /long-term-lets/<area>     every area in data/focus-areas.json; areas with no long-term lets are "noindex, follow"
Rules checked on GOV.UK on 29 Nov 2026 (England): Renters' Rights Act 2025 in force from 1 May 2026 (advertise a set rent, no
bidding, no rent before signing then at most 1 month, no refusing tenants on benefits or with children, consider pet requests,
periodic tenancies), Tenant Fees Act 2019 deposit cap (5 weeks' rent, 6 if the annual rent is £50,000 or more), EPC rating in adverts.
Fees for landlords are NOT decided yet (Eli): no fee wording anywhere unless data/long-term-lets.json says free_to_list_during_launch.
Zermatt Lodge is a short-stay home only and never appears here.
"""
import json
import os
import shutil

import bh_areas as A
import build_listings as B
from bh_icons import icon

BASE = "/long-term-lets"
EMAIL = "cs@zugati.co.uk"
CONFIG_FILE = os.path.join(B.ROOT, "data/long-term-lets.json")

FURN = {"furnished": "Furnished", "part": "Part furnished", "unfurnished": "Unfurnished"}
BILLS = {"electricity": "Electricity", "gas": "Gas", "water": "Water", "internet": "Internet", "council_tax": "Council tax", "tv_licence": "TV licence"}

SOURCES = [
    ("GOV.UK: Renters' Rights Act, an overview for landlords", "https://www.gov.uk/guidance/renters-rights-act-an-overview-for-landlords"),
    ("GOV.UK: Renters' Rights Act, an overview for tenants", "https://www.gov.uk/guidance/renters-rights-act-overview-for-tenants"),
    ("GOV.UK: Assured periodic tenancies, rent in advance and deposits", "https://www.gov.uk/assured-tenancy-agreements-a-guide-for-landlords/rent-in-advance-and-deposits"),
    ("GOV.UK: Energy Performance Certificates for the marketing, sale and let of dwellings", "https://www.gov.uk/government/publications/energy-performance-certificates-for-the-construction-sale-and-let-of-dwellings/a-guide-to-energy-performance-certificates-for-the-marketing-sale-and-let-of-dwellings"),
    ("GOV.UK: Domestic private rented property minimum energy efficiency standard", "https://www.gov.uk/guidance/domestic-private-rented-property-minimum-energy-efficiency-standard-landlord-guidance"),
]
CHECKED = "29 November 2026"


def config():
    try:
        return json.load(open(CONFIG_FILE, encoding="utf-8"))
    except Exception:
        return {}


def free_launch():
    """True only when Eli has set free_to_list_during_launch in data/long-term-lets.json (default: no fee wording at all)."""
    return config().get("free_to_list_during_launch") is True


def is_long(l):
    return (l.get("business") or {}).get("rental_type") == "long" and not l.get("legacy_source")


def let_of(l):
    return (l.get("business") or {}).get("let") or {}


def rent(l):
    r = let_of(l).get("rent_pcm")
    return float(r) if isinstance(r, (int, float)) and r > 0 else None


def fdate(s):
    import datetime
    try:
        d = datetime.date.fromisoformat(str(s)[:10])
    except Exception:
        return ""
    return f"{d.day} {d.strftime('%b %Y')}"


def available_text(t):
    import datetime
    s = t.get("available_from")
    if not s:
        return "Ask the landlord"
    try:
        if datetime.date.fromisoformat(str(s)[:10]) <= datetime.date.today():
            return "Available now"
    except Exception:
        pass
    return f"Available from {fdate(s)}"


def bills_text(t):
    b = [BILLS[x] for x in (t.get("bills") or []) if x in BILLS]
    return ", ".join(b) if b else "None (the tenant pays the bills)"


def term_text(t):
    if t.get("periodic") is False and t.get("min_term_months"):
        return f"Minimum term {B.plural(t['min_term_months'], 'month')}"
    return "Periodic (rolling). The tenant can leave with 2 months' notice"


def facts(l):
    """[(icon, label, value)] for the key facts box, straight from the host's answers."""
    t = let_of(l)
    rows = [("tag", "Rent", f"{B.money(rent(l))} per month" if rent(l) else "Ask the landlord"),
            ("lock", "Deposit", B.money(t["deposit"]) if t.get("deposit") else "No deposit listed"),
            ("calendar", "Move in", available_text(t)),
            ("home", "Furnishing", FURN.get(t.get("furnished")) or "Ask the landlord"),
            ("receipt", "Bills included", bills_text(t)),
            ("clock", "Tenancy", term_text(t)),
            ("list", "Council tax band", t.get("council_tax_band") or "Ask the landlord"),
            ("bolt", "EPC rating", t.get("epc_rating") or "Ask the landlord"),
            ("pets", "Pets", "Pets considered" if t.get("pets_considered") is not False else "Ask the landlord: every request must be considered"),
            ("users", "Most people", B.plural(l.get("max_guests") or t.get("max_occupants") or 1, "person").replace("persons", "people"))]
    if t.get("hmo_licence"):
        rows.append(("shield", "HMO licence", t["hmo_licence"]))
    return rows


def facts_section(l):
    items = "".join(f'<li>{icon(i)}<div><b>{B.esc(k)}</b><span>{B.esc(v)}</span></div></li>' for i, k, v in facts(l))
    return (f'<section class="lp-sec" id="letfacts" aria-labelledby="lfH"><h2 id="lfH">Key facts</h2><ul class="hl letfacts">{items}</ul>'
            '<p class="muted">From the landlord\'s listing. The rent shown is the advertised rent: in England a landlord can\'t ask for or accept offers above it. '
            'You never pay rent or a deposit through Book Homes.</p></section>')


def enquiry_form(l):
    n = int(l.get("max_guests") or 6)
    occ = "".join(f'<option value="{i}"{" selected" if i == 1 else ""}>{i} {"person" if i == 1 else "people"}</option>' for i in range(1, max(1, n) + 1))
    return f"""<form class="let-enq" id="letForm" data-listing="{l['id']}" novalidate>
  <h2 class="let-h" id="letH" tabindex="-1">Request a viewing or ask a question</h2>
  <label class="inp"><span>Your name</span><input name="name" required maxlength="120" autocomplete="name"></label>
  <label class="inp"><span>Email</span><input type="email" name="email" required maxlength="254" autocomplete="email" inputmode="email"></label>
  <label class="inp"><span>Phone (optional, never shown publicly)</span><input type="tel" name="phone" maxlength="25" autocomplete="tel" inputmode="tel"></label>
  <div class="let-g2"><label class="inp"><span>Move-in date</span><input type="date" name="move_in" required></label>
  <label class="inp"><span>People</span><select name="occupants">{occ}</select></label></div>
  <label class="inp"><span>Message (optional)</span><textarea name="message" rows="4" maxlength="2000" placeholder="A little about you, and when you could view"></textarea></label>
  <label class="tickrow"><input type="checkbox" name="viewing" checked><span>I'd like to arrange a viewing</span></label>
  <div class="ct-hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
  <label class="tickrow"><input type="checkbox" name="consent" required><span>Book Homes can pass these details to the landlord so they can reply. See the <a class="link" href="/privacy">privacy notice</a>.</span></label>
  <button class="btn block sbtn" type="submit">Send enquiry</button>
  <p class="let-msg" role="status" aria-live="polite"></p>
</form>"""


def side_card(l):
    t = let_of(l)
    r = rent(l)
    price = f'<b>{B.money(r)}</b> <span>pcm</span>' if r else '<b>Ask</b> <span>for the rent</span>'
    sub = " · ".join(x for x in [f'{B.money(t["deposit"])} deposit' if t.get("deposit") else "", available_text(t)] if x)
    return f"""<aside class="lp-side"><div class="bookcard letcard" id="letenq">
  <div class="bc-price">{price}</div>
  <p class="let-sub">{B.esc(sub)}</p>
  {enquiry_form(l)}
  <ul class="trustlist"><li>{icon('chat')}Your enquiry goes to the landlord's messages, and they reply to you</li><li>{icon('shield')}Never pay rent or a deposit before you have viewed the home and signed the tenancy</li></ul>
</div></aside>"""


def things_html(l):
    items = [("users", f"Up to {B.plural(l.get('max_guests') or 1, 'person').replace('persons', 'people')}")]
    if l.get("house_rules"):
        items.append(("list", l["house_rules"]))
    safe = [("shield", "The landlord shares the exact address when you arrange a viewing"),
            ("check", "Landlords must protect a deposit in a government-approved scheme"),
            ("check", "Rent can only be asked for after you both sign, then at most 1 month in advance")]
    cols = [("About the let", items), ("Renting safely", safe)]
    body = "".join(f'<div><h3>{B.esc(h)}</h3><ul>' + "".join(f'<li>{icon(i)}<span>{B.esc(x)}</span></li>' for i, x in its) + "</ul></div>" for h, its in cols)
    return f'<section class="lp-sec" aria-labelledby="knowH"><h2 id="knowH">Things to know</h2><div class="know">{body}</div></section>'


def mbook(l):
    r = rent(l)
    return (f'<div class="mbook" id="mbook"><div id="mbookPrice"><b>{B.money(r) + "</b> pcm" if r else "Ask</b> for the rent"}<small>{B.esc(available_text(let_of(l)))}</small></div>'
            f'<a class="btn sbtn" href="#letenq" id="mbookLet">Enquire</a></div>')


def offer(l, url):
    t = let_of(l)
    o = {"@type": "Offer", "businessFunction": "http://purl.org/goodrelations/v1#LeaseOut", "priceCurrency": "GBP", "url": url,
         "availability": "https://schema.org/InStock"}
    if rent(l):
        o["price"] = rent(l)
        o["priceSpecification"] = {"@type": "UnitPriceSpecification", "price": rent(l), "priceCurrency": "GBP", "unitText": "MONTH", "unitCode": "MON",
                                   "referenceQuantity": {"@type": "QuantitativeValue", "value": 1, "unitCode": "MON"}}
    if t.get("available_from"):
        o["availabilityStarts"] = str(t["available_from"])[:10]
    return o


def accommodation(l, path, ex=None):
    """schema.org node for one long-term let: Accommodation (House / Apartment) with a monthly lease Offer."""
    ex = ex or {}
    url = B.DOMAIN + path
    kind = "Apartment" if (l.get("property_type") or "") in ("flat", "studio") else "House"
    t = let_of(l)
    node = {"@type": ["Accommodation", kind], "@id": url + "#let", "name": l["title"], "url": url,
            "description": B.no_dashes(l.get("description") or l["title"]),
            "image": [p["url"] for p in B.listing_photos(l, ex)][:12],
            "numberOfRooms": l.get("bedrooms") or 1, "numberOfBedrooms": l.get("bedrooms") or 0, "numberOfBathroomsTotal": l.get("baths") or 0,
            "occupancy": {"@type": "QuantitativeValue", "maxValue": l.get("max_guests") or 1},
            "petsAllowed": t.get("pets_considered") is not False,
            "address": {"@type": "PostalAddress", "addressLocality": l.get("city") or "", "addressCountry": "GB"},
            "amenityFeature": [{"@type": "LocationFeatureSpecification", "name": lbl, "value": True} for _, lbl in B.amenity_items(l, ex)],
            "offers": offer(l, url)}
    if t.get("epc_rating"):
        node["additionalProperty"] = [{"@type": "PropertyValue", "name": "EPC rating", "value": t["epc_rating"]}]
        if t.get("council_tax_band"):
            node["additionalProperty"].append({"@type": "PropertyValue", "name": "Council tax band", "value": t["council_tax_band"]})
    if l.get("lat") is not None and l.get("lng") is not None:
        node["geo"] = {"@type": "GeoCoordinates", "latitude": round(l["lat"], 2), "longitude": round(l["lng"], 2),
                       "description": "Approximate area, not the exact property location"}
    if not node["address"]["addressLocality"]:
        node["address"].pop("addressLocality")
    return node


def listing_schema(l, path, ex):
    graph = [accommodation(l, path, ex), {"@type": "Organization", "@id": B.DOMAIN + "/#org", "name": "Book Homes", "url": B.DOMAIN + "/"},
             {"@type": "BreadcrumbList", "itemListElement": _crumbs([("Book Homes", "/"), ("Long-term lets", BASE), (l["title"], path)])}]
    return {"@context": "https://schema.org", "@graph": graph}


def listing_title(l):
    name = " ".join((l.get("title") or "Home").split())
    where = B.area_name(l) or l.get("city") or ""
    r = rent(l)
    beds = f'{l["bedrooms"]}-bed ' if l.get("bedrooms") else ""
    kind = (l.get("property_type") or "home").lower()
    end = " | Book Homes"
    for t in (f"{name}: {beds}{kind} to rent" + (f", {B.money(r)} pcm" if r else ""), f"{name}: {beds}{kind} to rent", name):
        if len(t + end) <= 70:
            return t + end
    return B.cut_words(name, 70 - len(end)) + end


def listing_desc(l):
    r = rent(l)
    t = let_of(l)
    where = ", ".join(x for x in [B.area_name(l), l.get("city")] if x)
    head = (f"{B.plural(l.get('bedrooms') or 0, 'bedroom')} {(l.get('property_type') or 'home').lower()} to rent in {where}" if where
            else f"{B.plural(l.get('bedrooms') or 0, 'bedroom')} {(l.get('property_type') or 'home').lower()} to rent")
    bits = [head + (f", {B.money(r)} pcm" if r else ""), FURN.get(t.get("furnished") or "", ""), available_text(t),
            f"EPC {t['epc_rating']}" if t.get("epc_rating") else ""]
    return B.cut_words(". ".join(b for b in bits if b) + ". Request a viewing from the landlord.", 155)


# --------------------------------------------------------------------------- hub pages
FAQ = [
    ("What is a long-term let on Book Homes?",
     "A home to rent by the month, listed by its landlord. You send an enquiry or ask for a viewing, and the landlord replies in your Book Homes messages. "
     "There is no online booking or payment: you agree the tenancy with the landlord directly."),
    ("Do I pay anything to Book Homes?",
     "No. Enquiring and viewing are free, and Book Homes never takes rent or deposits."),
    ("How much deposit can a landlord ask for?",
     "In England, at most 5 weeks' rent if the annual rent is under £50,000, or 6 weeks' rent if it is £50,000 or more. "
     "The landlord must protect it in a government-approved deposit scheme. A holding deposit to reserve a home is at most 1 week's rent."),
    ("When do I pay the first rent?",
     "Only after you and the landlord have both signed the tenancy agreement. In England the landlord can then ask for at most 1 month's rent in advance."),
    ("Can the landlord ask for offers above the advertised rent?",
     "No. From 1 May 2026, landlords in England must state a rent and can't ask for or accept offers above it."),
    ("Can a landlord refuse me because I get benefits or have children?",
     "No. In England landlords can't refuse tenants because they receive benefits or have children."),
    ("Can I have a pet?",
     "You can ask. In England the landlord must consider your request and should give a reason if they refuse."),
    ("How long is the tenancy?",
     "New tenancies in England are periodic (rolling), with no fixed end date. You can end one by giving 2 months' notice in writing."),
]


def _crumbs(items):
    return [{"@type": "ListItem", "position": i + 1, "name": n, "item": B.DOMAIN + u} for i, (n, u) in enumerate(items)]


def _sort(ls):
    return B.ranked(ls)  # shared ranking (docs/RANKING.md): Featured first, then rank


def _cards(ls):
    return "".join(A._hub_card(l, eager=i < 2) for i, l in enumerate(ls))


def _faq_html():
    return ('<section class="ct-faq" aria-labelledby="llFaq"><h2 id="llFaq">Renting: questions</h2>'
            + "".join(f"<details><summary>{B.esc(q)}</summary><p>{B.esc(a)}</p></details>" for q, a in FAQ) + "</section>")


def _sources():
    return ('<div class="hsrc"><b>Rules for England, from GOV.UK, checked ' + CHECKED + '</b><ul>'
            + "".join(f'<li><a href="{B.esc(u)}" rel="noopener" target="_blank">{B.esc(t)}</a></li>' for t, u in SOURCES) + "</ul></div>")


def _landlord_html():
    line = "List your home for free during our launch." if free_launch() else "List your home and find a tenant: people enquire, ask for a viewing, and you reply in your messages."
    return (f'<section class="area-host"><div><h2>Landlords: let your home here</h2><p>{B.esc(line)} '
            'You set the rent, the deposit and the key facts. The form helps you advertise within the rules.</p></div>'
            '<a class="btn amber" href="/hosts/landlords-long-term">Landlords: how it works</a></section>')


def _item_list(ls):
    return {"@type": "ItemList", "numberOfItems": len(ls), "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": B.DOMAIN + l["url"], "name": l["title"]} for i, l in enumerate(ls)]}


def hub(long, short):
    ls = _sort(long)
    n = len(ls)
    rows = [(a, len(A.listings_in(a, ls))) for a in A.AREAS]
    title = "Long-Term Lets: Homes to Rent by the Month | Book Homes"
    desc = B.cut_words("Homes to rent by the month, listed by their landlords: monthly rent, deposit, EPC and key facts up front. "
                       "Request a viewing for free. No offers over the asking rent.", 155)
    area_cards = "".join(
        f'<li><a class="acard" href="{BASE}/{a["slug"]}">{icon("pin")}<span><b>{B.esc(a["name"] if not a.get("parent") else a["name"] + ", " + A.BY_SLUG[a["parent"]]["name"])}</b>'
        + (f'<span class="ac-n">{B.plural(c, "let")}</span>' if c else '<span class="ac-n soon">No lets yet</span>') + "</span></a></li>"
        for a, c in sorted(rows, key=lambda x: (x[1] == 0, x[0].get("priority") or 99)))
    if n:
        main = f'<div class="grid area-grid">{_cards(ls)}</div>'
        state = f'<p class="area-state live"><span>{B.plural(n, "home")} to rent</span> · Monthly rent, free to enquire</p>'
    else:
        main = ('<div class="empty"><h2>No long-term lets yet</h2><p>Landlords are starting to list homes to rent by the month. '
                'Check back soon, or browse homes for short stays.</p><p><a class="btn ghost" href="/">Short stays</a> '
                '<a class="btn" href="/hosts/landlords-long-term">List a home to rent</a></p></div>')
        state = '<p class="area-state soon"><span>New</span> · Landlords are listing homes now</p>'
    body = f"""<main class="wrap area-main" id="content">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <span>Long-term lets</span></nav>
<div class="rhead"><h1>Long-term lets</h1>{state}</div>
<p class="lead-p">Homes to rent by the month, listed by their landlords. Every listing shows the monthly rent, the deposit, the EPC rating, the council tax band and when you can move in. Send an enquiry or ask for a viewing: the landlord replies in your messages.</p>
{main}
<h2>Long-term lets by area</h2>
<ul class="acards">{area_cards}</ul>
<h2>Renting in England: what to expect</h2>
{A._bullets(["The rent is fixed in the advert. Landlords can't ask for or accept offers above it.",
             "Deposit: at most 5 weeks' rent (6 weeks if the rent is £50,000 a year or more), protected in a government-approved scheme.",
             "No rent before you both sign. Then at most 1 month's rent in advance.",
             "Landlords can't refuse you because you get benefits or have children.",
             "You can ask to keep a pet, and the landlord must consider it.",
             "Tenancies are periodic (rolling). You can leave with 2 months' notice."])}
{_sources()}
{_faq_html()}
{_landlord_html()}
</main>
"""
    page = {"@type": "CollectionPage", "@id": B.DOMAIN + BASE + "#page", "url": B.DOMAIN + BASE, "name": title, "description": desc,
            "inLanguage": "en-GB", "isPartOf": {"@id": B.DOMAIN + "/#website"}}
    graph = [page, {"@type": "BreadcrumbList", "itemListElement": _crumbs([("Book Homes", "/"), ("Long-term lets", BASE)])},
             {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}]
    if ls:
        page["mainEntity"] = _item_list(ls)
        graph += [accommodation(l, l["url"]) for l in ls[:20]]
    og = B.og_img(ls[0]["card_photos"][0]["url"]) if ls and ls[0].get("card_photos") else None
    return B.head(title, desc, BASE, schema={"@context": "https://schema.org", "@graph": graph}, og_image=og, body_class="area") + B.header() + body + B.footer() + B.end()


def area_page(a, long):
    ls = _sort(A.listings_in(a, long))
    n = len(ls)
    name, path = a["name"], f"{BASE}/{a['slug']}"
    parent = A.BY_SLUG.get(a.get("parent") or "")
    where = f'{name}, {parent["name"]}' if parent else name
    title = f"Long-Term Lets in {name}: Homes to Rent | Book Homes"
    if len(title) > 60:
        title = f"Homes to Rent in {name} | Book Homes"
    if n:
        lo = min(rent(l) for l in ls if rent(l)) if any(rent(l) for l in ls) else None
        desc = B.cut_words(f"{B.plural(n, 'home')} to rent by the month in {where}" + (f", from {B.money(lo)} pcm" if lo else "")
                           + ". Rent, deposit, EPC and key facts up front. Request a viewing for free.", 155)
        state = f'<p class="area-state live"><span>{B.plural(n, "home")} to rent</span> in {B.esc(name)} · Free to enquire</p>'
        main = f'<div class="grid area-grid">{_cards(ls)}</div>'
    else:
        desc = B.cut_words(f"Long-term lets in {where}: no homes to rent here yet. See long-term lets in other areas, or list your home to rent.", 155)
        state = '<p class="area-state soon"><span>No lets yet</span> · Homes appear here as soon as landlords list them</p>'
        main = (f'<div class="empty"><h2>No long-term lets in {B.esc(name)} yet</h2><p>Landlords can list homes to rent by the month now.</p>'
                f'<p><a class="btn ghost" href="{BASE}">All long-term lets</a> <a class="btn" href="/hosts/landlords-long-term">List a home in {B.esc(name)}</a></p></div>')
    body = f"""<main class="wrap area-main" id="content">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="{BASE}">Long-term lets</a>{f' › <a href="{BASE}/{parent["slug"]}">{B.esc(parent["name"])}</a>' if parent else ""} › <span>{B.esc(name)}</span></nav>
<div class="rhead"><h1>Long-term lets in {B.esc(name)}</h1>{state}</div>
<p class="lead-p">Homes to rent by the month in {B.esc(where)}, listed by their landlords. The monthly rent, deposit, EPC rating and council tax band are on every listing.</p>
{main}
<p>Looking for a short stay instead? See <a class="link" href="{A.url(a)}">homes for short stays in {B.esc(name)}</a>.</p>
{_faq_html()}
{_landlord_html()}
</main>
"""
    crumbs = [("Book Homes", "/"), ("Long-term lets", BASE)] + ([(parent["name"], f"{BASE}/{parent['slug']}")] if parent else []) + [(name, path)]
    page = {"@type": "CollectionPage", "@id": B.DOMAIN + path + "#page", "url": B.DOMAIN + path, "name": title, "description": desc, "inLanguage": "en-GB",
            "isPartOf": {"@id": B.DOMAIN + "/#website"},
            "about": {"@type": "City" if not parent else "Place", "name": name, "containedInPlace": {"@type": "AdministrativeArea", "name": a["region"]}}}
    graph = [page, {"@type": "BreadcrumbList", "itemListElement": _crumbs(crumbs)}]
    if ls:
        page["mainEntity"] = _item_list(ls)
        graph += [accommodation(l, l["url"]) for l in ls[:20]]
    og = B.og_img(ls[0]["card_photos"][0]["url"]) if ls and ls[0].get("card_photos") else None
    ok = A.enough(a, n)
    robots = "index, follow" if ok else "noindex, follow"
    return B.head(title, desc, path, robots=robots, schema={"@context": "https://schema.org", "@graph": graph}, og_image=og, body_class="area") + B.header() + body + B.footer() + B.end(), ok


def write_all(long, short):
    shutil.rmtree(os.path.join(B.ROOT, "long-term-lets"), ignore_errors=True)
    B.write("long-term-lets/index.html", hub(long, short))
    urls = [B.DOMAIN + BASE]
    done = []
    for a in A.AREAS:
        html, idx = area_page(a, long)
        B.write(f"long-term-lets/{a['slug']}/index.html", html)
        if idx:
            urls.append(B.DOMAIN + f"{BASE}/{a['slug']}")
        done.append(f"{a['slug']} ({'index' if idx else 'noindex'})")
    print(f"long-term lets: {len(long)} listings; areas " + ", ".join(done))
    return urls
