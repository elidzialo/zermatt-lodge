"""Town normalisation for BookHomes location tags, cards, listing pages, JSON-LD and /stays-in hubs (29 Nov 2026).

Tags and place names are towns or areas only (Liverpool, Salford, Prestwich, Golders Green...), never a street, a building
name or a postcode: showing "Limefield Rd, Salford M7 4LT" publicly was a privacy leak for the host.
data/towns.json is the one table. assets/bh-town.js (browser) and supabase/functions/_shared/bh_town.ts (edge functions) hold
the same rules and are written from that file by write_generated(), so the three never drift apart.
"""
import json
import math
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.join(ROOT, "data/towns.json")
DATA = json.load(open(FILE, encoding="utf-8"))
TOWNS = DATA["towns"]
REGIONS = DATA["regions"]
IGNORE = set(DATA["ignore"])
MAX_KM = 25  # nearest-centroid only within this distance


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")


for _t in TOWNS:
    _t["slug"] = slugify(_t["name"])
BY_SLUG = {t["slug"]: t for t in TOWNS}
_NAMES = {}
for _t in TOWNS:
    for _n in [_t["name"]] + (_t.get("aliases") or []):
        _NAMES[_n.lower()] = _t
_PC = {d: t for t in TOWNS for d in t.get("pc") or []}
_PC_AREA = {a: t for t in TOWNS for a in t.get("pc_area") or []}

# Street, building and address words. Anywhere in the text: these never name a town.
STREET_RE = re.compile(r"\b(road|rd|street|lane|avenue|ave|close|drive|court|crescent|terrace|mews|flat|flats|apartment|apt|unit|"
                       r"house\s+number|house\s+no|no\.)(?![a-z])", re.I)
# Short forms and building names: only as the last word of a part ("Bury New Rd", "Limefield Court", "Norwood House").
END_RE = re.compile(r"\b(st|dr|ln|ct|way|house|building|block|tower|lodge|mansions|apartments|gardens|place|grove|row|walk|parade)\.?\s*$", re.I)
POSTCODE_RE = re.compile(r"\b[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}\b", re.I)
DISTRICT_RE = re.compile(r"\b([a-z]{1,2})(\d{1,2})[a-z]?\b", re.I)


def looks_bad(s):
    """True if the text is (or contains) a street, building, house number or postcode: never shown, never a tag."""
    s = (s or "").strip()
    if not s:
        return False
    if re.search(r"\d", s) or POSTCODE_RE.search(s) or STREET_RE.search(s):
        return True
    return any(END_RE.search(p.strip()) and p.strip().lower() not in _NAMES for p in s.split(","))


def problem(s):
    """Why a typed town or area is refused, or "" if it is fine. Same wording in host.js and bh_listing.ts."""
    s = (s or "").strip()
    if not s:
        return ""
    if looks_bad(s):
        return "Please give the town or area only (for example Prestwich or Allerton), not a street, building, house number or postcode."
    if not re.fullmatch(r"[A-Za-z][A-Za-z ,.'\-]{1,79}", s):
        return "Please use letters only for the town or area."
    return ""


def km(lat1, lng1, lat2, lng2):
    p = math.pi / 180
    h = math.sin((lat2 - lat1) * p / 2) ** 2 + math.cos(lat1 * p) * math.cos(lat2 * p) * math.sin((lng2 - lng1) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def nearest(lat, lng, max_km=MAX_KM):
    lat, lng = _num(lat), _num(lng)
    if lat is None or lng is None:
        return None
    best = min(TOWNS, key=lambda t: km(lat, lng, t["lat"], t["lng"]))
    return best if km(lat, lng, best["lat"], best["lng"]) <= max_km else None


def known(s):
    """Exact town name or alias (any case), else None."""
    return _NAMES.get((s or "").strip().lower())


def find(text):
    """Best town named in free text: a town name in a part that is not a street, else a postcode district, else None."""
    text = (text or "").strip()
    if not text:
        return None
    best = None
    pos = 0
    for part in text.split(","):
        p = part.strip()
        low = p.lower()
        if p and not (STREET_RE.search(p) or (END_RE.search(p) and low not in _NAMES)):
            for name, t in _NAMES.items():
                m = re.search(r"(?<![a-z])" + re.escape(name) + r"(?![a-z])", low)
                if m:
                    key = (pos + m.start(), -len(name))
                    if best is None or key < best[0]:
                        best = (key, t)
        pos += len(part) + 1
    if best:
        return best[1]
    for m in DISTRICT_RE.finditer(text):
        d = (m.group(1) + m.group(2)).upper()
        if d in _PC:
            return _PC[d]
    for m in DISTRICT_RE.finditer(text):
        a = m.group(1).upper()
        if a in _PC_AREA:
            return _PC_AREA[a]
    return None


def region_default(text):
    low = (text or "").lower()
    for r, name in REGIONS.items():
        if r in low:
            return known(name)
    return None


def _is_region(s):
    low = (s or "").strip().lower()
    return low in REGIONS or low in IGNORE


def town_for(city, area=None, lat=None, lng=None):
    """The public town name for a listing (never a street or postcode). "" only if nothing at all is known."""
    t = known(city)
    if t:
        return t["name"]
    c = (city or "").strip()
    t = find(c) if c and not looks_bad(c) else None  # "Golders Green, London" -> Golders Green
    if t:
        return t["name"]
    if c and not looks_bad(c) and not _is_region(c) and not problem(c):
        return re.sub(r"\b[a-z]", lambda m: m.group(0).upper(), c)  # a clean "Other town" a host typed
    t = find(c) or find(area) or nearest(lat, lng) or region_default(c) or region_default(area)
    return t["name"] if t else ""


def area_for(area, town):
    """The neighbourhood ("Allerton, south Liverpool"), or the town again if the stored area is unsafe or a region."""
    a = (area or "").strip()
    if not a or looks_bad(a) or _is_region(a.split(",")[0]):
        return town
    k = known(a)
    return k["name"] if k else a


def clean(l):
    """Normalises l["city"] / l["area"] in place (for display, tags and hubs). Returns l."""
    town = town_for(l.get("city"), l.get("area"), l.get("lat"), l.get("lng"))
    l["city"] = town or None
    l["area"] = area_for(l.get("area"), town) or None
    return l


def region(name):
    t = known(name)
    return t["region"] if t else None


def ancestors(name):
    """Parent slugs, nearest first (Kersal -> salford, manchester)."""
    out, t = [], known(name)
    while t and t.get("parent") and t["parent"] not in out:
        out.append(t["parent"])
        t = BY_SLUG.get(t["parent"])
    return out


def centre_of(l):
    """The city whose centre this home is in ("Manchester"), or None. Only for the city itself, never a bare "City centre"."""
    t = known(l.get("city"))
    if not t or not t.get("centre_km"):
        return None
    lat, lng = _num(l.get("lat")), _num(l.get("lng"))
    if lat is not None and lng is not None and km(lat, lng, t["lat"], t["lng"]) <= t["centre_km"]:
        return t["name"]
    return t["name"] if "city" in (l.get("categories") or []) else None


def centre_key(city):
    return "area-" + slugify(city) + "-city-centre"


def place_tags(l, area_name=None):
    """Location tag keys for a cleaned listing: its town, the towns it groups under, its city centre and neighbourhood."""
    city = l.get("city")
    if not city:
        return []
    tags = ["city-" + slugify(city)] + ["city-" + s for s in ancestors(city)]
    c = centre_of(l)
    if c:
        tags.append(centre_key(c))
    if area_name:
        k = "area-" + slugify(area_name)
        if k not in tags:
            tags.append(k)
    return list(dict.fromkeys(tags))


def place_label(key):
    """Label for a location tag key from the town table (None if unknown)."""
    m = re.fullmatch(r"area-(.+)-city-centre", key)
    if m and m.group(1) in BY_SLUG:
        return BY_SLUG[m.group(1)]["name"] + " city centre", "city"
    if key.startswith("city-") and key[5:] in BY_SLUG:
        return BY_SLUG[key[5:]]["name"], "city"
    return None


MAX_PLACE_CHIPS = 8


def place_chips(counts, pinned):
    """Which location chips to show (Airbnb style): focus areas first, then the rest by number of homes; a town or area
    with one home that groups under a shown parent is left to that parent; at most MAX_PLACE_CHIPS, then "More areas".
    counts: {key: n} for city-/area- keys. pinned: focus slugs in priority order. Returns (keys, more)."""
    keys = [k for k in counts if k.startswith("city-") or k.startswith("area-")]

    def parent_key(k):
        if k.startswith("area-") and k.endswith("-city-centre"):
            return "city-" + k[5:-12]
        t = BY_SLUG.get(k[5:]) if k.startswith("city-") else None
        return "city-" + t["parent"] if t and t.get("parent") else None

    pin = {"city-" + s: i for i, s in enumerate(pinned)}

    def small(k):
        p = parent_key(k)
        return k not in pin and counts[k] < 2 and ((p in counts) or k.startswith("area-"))

    order = sorted(keys, key=lambda k: (k not in pin, pin.get(k, 0), k.startswith("area-"), -counts[k], k))
    shown = [k for k in order if not small(k)]
    more = len(shown) > MAX_PLACE_CHIPS or len(shown) < len(order)
    return shown[:MAX_PLACE_CHIPS], more


# --------------------------------------------------------------------------- generated copies (browser and edge functions)
JS_FILE = os.path.join(ROOT, "assets/bh-town.js")
TS_FILE = os.path.join(ROOT, "supabase/functions/_shared/bh_town.ts")


def _table():
    keep = ("name", "slug", "region", "parent", "lat", "lng", "pc", "pc_area", "centre_km", "aliases")
    return json.dumps({"towns": [{k: t[k] for k in keep if k in t} for t in TOWNS], "regions": REGIONS, "ignore": sorted(IGNORE)},
                      separators=(",", ":"), ensure_ascii=False)


def write_generated():
    """Writes assets/bh-town.js and _shared/bh_town.ts from data/towns.json (only when they change)."""
    for path, tpl in ((JS_FILE, os.path.join(ROOT, "design/bh-town.js.tpl")), (TS_FILE, os.path.join(ROOT, "design/bh_town.ts.tpl"))):
        body = open(tpl, encoding="utf-8").read().replace("/*TABLE*/null", _table())
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else ""
        if body != old:
            open(path, "w", encoding="utf-8").write(body)
