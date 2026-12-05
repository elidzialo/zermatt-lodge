"""Boost post photo: alt text from listing facts only, linked to the listing, no image when the listing has none.
Run: python3 scripts/test_bh_seo.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build_listings as bl  # noqa: E402
import bh_seo  # noqa: E402

L = {"id": 1, "title": "Zermatt Lodge", "bedrooms": 4, "property_type": "house", "area": "Liverpool", "city": "Liverpool", "url": "/zermatt-lodge",
     "photos": [{"url": "https://assets.guesty.com/image/upload/w_1600,q_auto,f_auto/x.jpg", "caption": None}]}


def check(got, want):
    assert got == want, f"{got!r} != {want!r}"


check(bh_seo.photo_alt(L, None, bl), "Zermatt Lodge, a 4-bedroom house in Liverpool")
check(bh_seo.photo_alt(L, "Zermatt Lodge", bl), "Zermatt Lodge, a 4-bedroom house in Liverpool")
check(bh_seo.photo_alt(L, "Front of Zermatt Lodge", bl), "Front of Zermatt Lodge, a 4-bedroom house in Liverpool")
check(bh_seo.photo_alt({"title": "Big 5BR | Free Parking", "bedrooms": 5, "property_type": "house", "area": "Crumpsall", "city": "Crumpsall"}, "", bl),
      "Big 5BR, Free Parking, a 5-bedroom house in Crumpsall")
check(bh_seo.photo_alt({"title": "Flat", "property_type": "apartment", "area": "Liverpool", "city": "Liverpool"}, None, bl), "Flat, an apartment in Liverpool")
h = bh_seo.photo_html(L, bl)
assert 'href="/zermatt-lodge"' in h and 'alt="Zermatt Lodge, a 4-bedroom house in Liverpool"' in h and "w_1080" in h and 'width="1080" height="720"' in h, h
assert "–" not in h and "—" not in h
check(bh_seo.photo_html({"url": "/x", "photos": []}, bl), "")
check(bh_seo.photo_html({"url": "/x"}, bl), "")
print("test_bh_seo: ok")
