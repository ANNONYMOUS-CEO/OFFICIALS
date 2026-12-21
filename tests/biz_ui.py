"""Shops, services and companies on the feed: cover, round logo, slides; the four-way switch."""
import io, json, sys
from PIL import Image
from playwright.sync_api import sync_playwright
def ck(n, c): print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
buf = io.BytesIO(); Image.new("RGB", (640, 480), (230, 236, 232)).save(buf, "JPEG"); JPG = buf.getvalue()
base = {"text": "We sell good things", "place": "Abuja, FCT", "likes": 1, "views": 3, "liked": False, "saved": False, "distance_km": 2.4, "posted": "2026-12-20T10:00:00", "verified": True}
SHOP = {**base, "kind": "business", "id": "techhub", "title": "TechHub Abuja", "subtitle": "Electronics", "image": "/img/bi/techhub/0?w=480", "avatar": "/img/b/techhub", "has_cover": True, "docs_n": 4, "rating": 4.5, "rating_count": 8, "modes": [], "like_kind": "business"}
SVC = {**SHOP, "id": "cleanpro", "title": "CleanPro Services", "subtitle": "Cleaning", "modes": ["comes_to_you"]}
LST = {**base, "kind": "listing", "id": "l1", "title": "Used laptop", "subtitle": "Electronics", "image": "/img/l/l1/0", "price": "NGN 250,000", "type": "product", "modes": [], "comments": 0, "docs_n": 3, "like_kind": "listing"}
CO = {**base, "kind": "company", "id": "acme-works", "title": "Acme Works Ltd", "subtitle": "Engineering", "text": "Engineering and facilities services", "image": "/img/c/acme-works/cover?w=480", "avatar": "/img/c/acme-works/logo?w=160", "has_cover": True, "docs_n": 2, "size": "11-50", "founded": "2018", "like_kind": "company", "distance_km": None}
log = []
def route(r):
    req = r.request; u = req.url.replace("http://localhost:8000", ""); path = u.split("?")[0]; log.append((req.method, u))
    h = {"access-control-allow-origin": "*", "access-control-allow-headers": "*"}
    if req.method == "OPTIONS": return r.fulfill(status=200, headers=h, body="{}")
    if path.startswith("/img/"): return r.fulfill(status=200, content_type="image/jpeg", headers=h, body=JPG)
    def ok(b): r.fulfill(status=200, content_type="application/json", headers=h, body=json.dumps(b))
    if path == "/discover":
        mode = u.split("mode=")[1].split("&")[0] if "mode=" in u else "cv"
        items = {"business": [SHOP, LST], "service": [SVC], "company": [CO], "cv": []}[mode]
        return ok({"items": items, "total": len(items), "next": None, "categories": []})
    if path == "/b/techhub/gallery": return ok({"items": [{"url": "/img/bi/techhub/0", "title": "Laptop"}, {"url": "/img/bi/techhub/1", "title": "Phone"}, {"url": "/img/b/techhub", "title": "TechHub logo"}]})
    if path == "/c/acme-works/gallery": return ok({"items": [{"url": "/img/c/acme-works/cover", "title": "Cover"}, {"url": "/img/c/acme-works/logo", "title": "Logo"}]})
    if path == "/listings/l1": return ok({"photos": ["/img/l/l1/0", "/img/l/l1/1", "/img/l/l1/2"]})
    if path == "/notifications/count": return ok({"notifications": 0, "messages": 0})
    return ok({})
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 800}); pg.route("http://localhost:8000/**", route)
    pg.goto("http://localhost:3100/feed?mode=business"); pg.wait_for_selector(".cvc.business")
    ck("four-way switch: shops, services, companies and talent", pg.get_by_role("tab").count() == 4)
    ck("shop card: cover, round logo, name, rating and a 'Shop' chip", pg.locator(".cvc.business .cvcover img").count() == 1 and pg.locator(".cvc.business .cvav img").count() == 1 and pg.get_by_text("TechHub Abuja").count() >= 1 and pg.locator(".kindchip").first.inner_text() == "Shop")
    ck("shop card shows how many photos", pg.locator(".cvc.business .pages").inner_text().strip() == "4")
    ck("product listing card is still there, with a camera badge", pg.locator("article.lc").count() == 1 and pg.locator("article.lc .pages").inner_text().strip() == "3")
    ck("shops show one wide card per row", pg.locator(".fgrid.onecol").count() == 1 and pg.locator(".cvc.business").bounding_box()["width"] > 340)
    pg.evaluate("window.scrollTo(0, 300)"); pg.screenshot(path="tests/shot_shop.png")
    pg.locator(".cvc.business .cvcover").click(); pg.wait_for_function("document.querySelector('.lb-cap') && document.querySelector('.lb-cap').innerText.includes('1 of 3')", timeout=6000)
    ck("tapping a shop's cover opens its photos as slides", "TechHub Abuja" in pg.locator(".lb-cap").inner_text())
    pg.keyboard.press("Escape")
    pg.locator(".cvc.business .cvav").click(); pg.wait_for_selector(".lb"); ck("the round logo opens enlarged", pg.get_by_role("button", name="Next").count() == 0); pg.keyboard.press("Escape")
    pg.locator("article.lc img.pic").click(); pg.wait_for_function("document.querySelector('.lb-cap') && document.querySelector('.lb-cap').innerText.includes('1 of 3')", timeout=6000)
    ck("tapping a listing's picture opens its photos", True); pg.keyboard.press("Escape")
    pg.get_by_role("tab", name="Hire a service").click(); pg.wait_for_selector(".cvc.business .kindchip")
    ck("service page card has a 'Service' chip and its way of working", pg.locator(".kindchip").first.inner_text() == "Service" and pg.get_by_text("CleanPro Services").count() >= 1)
    pg.get_by_role("tab", name="Companies").click(); pg.wait_for_selector(".cvc.company")
    ck("company card: cover, round logo, industry, size and year", pg.locator(".cvc.company .cvcover img").count() == 1 and pg.locator(".cvc.company .cvav img").count() == 1 and pg.get_by_text("11-50 people").count() == 1 and pg.get_by_text("Since 2018").count() == 1)
    ck("company card has no like or save buttons, but has View company", pg.locator(".cvc.company .fact[aria-label=Like]").count() == 0 and pg.get_by_role("link", name="View company").get_attribute("href") == "/c/acme-works")
    pg.screenshot(path="tests/shot_company.png")
    pg.locator(".cvc.company .cvcover").click(); pg.wait_for_function("document.querySelector('.lb-cap') && document.querySelector('.lb-cap').innerText.includes('1 of 2')", timeout=6000)
    ck("a company's cover and logo open as slides", True)
    b.close()
