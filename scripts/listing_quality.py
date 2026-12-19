#!/usr/bin/env python3
"""Listing quality score and host tips (daily website and listings optimiser, 30 Nov 2026).

Reads data/listings.json (approved listings) and the optional data/listing-signals.json
({"<id>": {"ical_sources": n}} from bookhomes.listing_ical_sources, refreshed by the optimiser run).
Writes data/listing-tips.json, which build.py copies to /assets/listing-tips.json for the host portal card
"Tips to get more bookings" (assets/host-tips.js).

Score out of 100: photos 20, title 10, description 15, amenities 10, house rules 10, work/crew details 5,
area 5, nightly price 10, calendar synced 10, reviews 5.
Tips are suggestions only. Nothing here changes a host's text or price.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GENERIC_TITLE = re.compile(r"^(rental unit|apartment|flat|home|house|my home|room)( in .*)?$", re.I)


def score(l, sig):
    pts, tips = {}, []
    n = len(l.get("photos") or [])
    pts["photos"] = 20 if n >= 20 else 15 if n >= 12 else 10 if n >= 8 else 5 if n >= 5 else 2
    if n < 12:
        tips.append(f"Add more photos: you have {n}. Homes with 12 or more (every bedroom, bathroom, kitchen and outside) get more clicks.")
    t = (l.get("title") or "").strip()
    tp = 10
    if GENERIC_TITLE.match(t) or len(t) < 20:
        tp = 4
        tips.append("Make your title specific: say what makes it special, for example bedrooms, parking or a garden.")
    elif len(t) > 60:
        tp = 7
        tips.append(f"Shorten your title to 60 characters or less (now {len(t)}), so it shows in full on phones and Google.")
    if "studio" in t.lower() and (l.get("bedrooms") or 0) >= 2:
        tp = min(tp, 4)
        tips.append(f"Your title says studio but the details say {l['bedrooms']} bedrooms. Please make them match.")
    pts["title"] = tp
    town = (l.get("area") or l.get("city") or "").strip()
    if town and tp == 10 and town.lower() not in t.lower() and len(t) + len(town) + 2 <= 60:
        # optimiser, 8 Dec 2026: guests search "<town> + holiday home"; no score change, tip only
        town_tip = f"Add your town to your title, for example \"{t}, {town}\". Guests search by place."
    else:
        town_tip = None
    d = len(l.get("description") or "")
    pts["description"] = 15 if d >= 600 else 10 if d >= 300 else 5 if d >= 150 else 2
    if d < 300:
        tips.append("Write a fuller description, a few short paragraphs: the beds in each room, parking, check-in and what is nearby.")
    a = len(l.get("amenities") or [])
    pts["amenities"] = 10 if a >= 12 else 7 if a >= 8 else 3
    if a < 8:
        tips.append(f"Tick every amenity you have: only {a} are set. Guests filter by wifi, parking, washer, workspace and more.")
    r = len(l.get("house_rules") or "")
    pts["house_rules"] = 10 if r >= 40 else 4 if r else 0
    if r < 40:
        # optimiser, 8 Dec 2026: name only the topics the rules do not cover yet
        hr = (l.get("house_rules") or "").lower()
        miss = [w for w, keys in (("parties", ("part", "event")), ("pets", ("pet", "dog", "animal")), ("smoking", ("smok", "vap")),
                                  ("quiet hours", ("quiet", "noise", "loud"))) if not any(k in hr for k in keys)]
        if not r:
            tips.append("Add house rules (parties, pets, smoking, quiet hours) so guests know what to expect.")
        elif miss:
            tips.append(f"Your house rules are short. Say what you allow for {', '.join(miss[:-1]) + ' and ' + miss[-1] if len(miss) > 1 else miss[0]}, so guests know what to expect.")
    b = l.get("business") or {}
    crew = sum(1 for k in ("desk", "wifi_mbps", "separate_beds", "van_parking") if k in b)
    pts["work_details"] = 5 if crew >= 3 else 2 if crew else 0
    if crew < 3 and (l.get("max_guests") or 0) >= 4:
        tips.append("Fill in the work stay details (desk, wifi speed, separate beds, van parking). Contractor and business guests book longer stays.")
    pts["area"] = 5 if l.get("area") else 0
    p = l.get("base_price")
    pts["price"] = 10 if p else 0
    if not p:
        tips.append("Set a nightly price so guests can book.")
    if sig.get("default_price"):
        tips.append(f"Check your nightly price: £{p:.0f} is the same on many imported homes. Make sure it matches what you charge elsewhere.")
    synced = bool(l.get("legacy_source")) or (sig.get("ical_sources") or 0) > 0
    pts["calendar"] = 10 if synced else 0
    if not synced:
        tips.append("Connect your Airbnb or Booking.com calendar (Calendar, then Import). It stops double bookings and keeps your dates up to date.")
    rv = (l.get("reviews") or {}).get("count") or 0
    pts["reviews"] = 5 if rv else 0
    # optimiser, 19 Dec 2026: the "Pets allowed" amenity or rule with the Pets setting off means the booking box offers
    # no pet option, so a guest with a dog can't say so when booking. Tip only, first because it blocks bookings.
    hr = (l.get("house_rules") or "").lower()
    says_pets = "pets" in (l.get("amenities") or []) or re.search(r"pets? (are )?(allowed|welcome)", hr)
    if says_pets and not l.get("pets_allowed") and not l.get("legacy_source"):
        tips.insert(0, "Your listing says pets are welcome, but \"Pets allowed\" in your Price settings is off, so guests can't add a pet when booking. Turn it on and set any pet fee.")
    elif l.get("pets_allowed") and re.search(r"\bno pets\b", hr):
        tips.insert(0, "Your house rules say no pets, but \"Pets allowed\" is on in your Price settings. Please make them match.")
    if town_tip:
        tips.append(town_tip)  # lowest priority, after photos, rules, price and calendar
    return sum(pts.values()), pts, tips[:4]


def main():
    data = json.load(open(os.path.join(ROOT, "data/listings.json"), encoding="utf-8"))
    try:
        signals = json.load(open(os.path.join(ROOT, "data/listing-signals.json"), encoding="utf-8"))
    except FileNotFoundError:
        signals = {}
    try:
        extras = json.load(open(os.path.join(ROOT, "data/listing-extras.json"), encoding="utf-8"))
    except FileNotFoundError:
        extras = {}
    ls = []
    for l in data["listings"]:
        ex = extras.get(l["slug"]) or {}
        l = dict(l)
        if len(ex.get("photos") or []) > len(l.get("photos") or []):
            l["photos"] = ex["photos"]  # the page shows the extras gallery (Zermatt Lodge)
        if ex.get("about"):
            l["description"] = " ".join(ex["about"])
        ls.append(l)
    prices = {}
    for l in ls:
        prices[l.get("base_price")] = prices.get(l.get("base_price"), 0) + 1
    out = {}
    for l in ls:
        sig = dict(signals.get(str(l["id"])) or {})
        sig["default_price"] = bool(l.get("base_price")) and prices.get(l.get("base_price"), 0) >= 5 and not l.get("legacy_source")
        s, pts, tips = score(l, sig)
        out[str(l["id"])] = {"slug": l["slug"], "score": s, "parts": pts, "tips": tips}
    avg = round(sum(v["score"] for v in out.values()) / max(1, len(out)), 1)
    json.dump({"updated": data.get("updated"), "average": avg, "listings": out},
              open(os.path.join(ROOT, "data/listing-tips.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    # Public copy for the host portal card: score and tips only (all about public listing pages)
    json.dump({str(k): {"score": v["score"], "tips": v["tips"]} for k, v in out.items()},
              open(os.path.join(ROOT, "assets/listing-tips.json"), "w", encoding="utf-8"), separators=(",", ":"), ensure_ascii=False)
    if "-v" in sys.argv:
        for k, v in sorted(out.items(), key=lambda kv: kv[1]["score"]):
            print(k, v["score"], v["slug"][:40])
    print(f"listing quality: {len(out)} listings, average {avg}/100")


if __name__ == "__main__":
    main()
