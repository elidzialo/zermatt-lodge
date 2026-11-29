"""BookHomes AI public profiles (/ai/p/<slug>) for the site build, called by build.py.

The pages themselves are server-rendered by api/ai-profile.js (always current). The build only adds the published,
host-confirmed profiles to sitemap.xml and to llms.txt / llms-full.txt (section between the BHAI markers, only when
there is at least one profile). Source: bookhomes-ai?action=public_profiles. Last good copy: data/ai-profiles.json.
"""
import json
import os
import re
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, "data/ai-profiles.json")
START, END = "<!-- BHAI:start -->", "<!-- BHAI:end -->"


def load(cfg):
    url, key = cfg
    try:
        req = urllib.request.Request(f"{url}/functions/v1/bookhomes-ai?action=public_profiles",
                                     headers={"apikey": key, "Accept": "application/json", "User-Agent": "BookHomesBuild/1.0"})
        with urllib.request.urlopen(req, timeout=20) as r:
            data = json.loads(r.read().decode("utf-8"))
        profiles = sorted(data.get("profiles") or [], key=lambda p: p["slug"])
        json.dump({"profiles": profiles}, open(CACHE, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print(f"bookhomes ai: {len(profiles)} published profiles (live)")
    except Exception as e:
        try:
            profiles = json.load(open(CACHE, encoding="utf-8")).get("profiles") or []
            print(f"bookhomes ai: live fetch failed ({e.__class__.__name__}); using cache ({len(profiles)})")
        except FileNotFoundError:
            profiles = []
            print(f"bookhomes ai: live fetch failed ({e.__class__.__name__}); no cache, no profiles")
    return [p for p in profiles if re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", str(p.get("slug") or ""))]


def _kind(p):
    b = p.get("bedrooms")
    k = ("studio " if b == 0 else f"{b}-bedroom " if b else "") + (p.get("type") or "short-let home")
    return k + (f" in {p['area']}" if p.get("area") else "")


def _section(profiles, domain):
    lines = [START, "## Host profiles (BookHomes AI)", "",
             "Facts confirmed by each host. Book through the links on each page.", ""]
    lines += [f"- [{p['name']}]({domain}/ai/p/{p['slug']}): {_kind(p)}".replace("\u2013", "-").replace("\u2014", "-") for p in profiles]
    return "\n".join(lines + ["", END]) + "\n"


def _write_llms(path, profiles, domain):
    if not os.path.exists(path):
        return
    txt = open(path, encoding="utf-8").read()
    txt = re.sub(re.escape(START) + r".*?" + re.escape(END) + r"\n?\n?", "", txt, flags=re.S)
    if profiles:
        sec = _section(profiles, domain) + "\n"
        txt = txt.replace("## Optional", sec + "## Optional", 1) if "## Optional" in txt else txt.rstrip("\n") + "\n\n" + sec
    open(path, "w", encoding="utf-8").write(txt)


def build(cfg, domain):
    """Returns the profile URLs for the sitemap and keeps llms.txt / llms-full.txt in step."""
    profiles = load(cfg)
    for f in ("llms.txt", "llms-full.txt"):
        _write_llms(os.path.join(ROOT, f), profiles, domain)
    return [f"{domain}/ai/p/{p['slug']}" for p in profiles]
