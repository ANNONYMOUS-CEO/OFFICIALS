import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
calls = []
LST = [{"id": "L1", "type": "product", "title": "Rice 50kg", "price": "NGN 85,000", "photo": None, "likes": 1, "comments": 0}]
def route(r):
    q = r.request; P = urlparse(q.url).path
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, q.post_data))
    def out(b): r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(b))
    if P == "/u/ada": return out({"username": "ada", "photo": None, "verified": True, "cv_on": True, "base_city": "Abuja", "profile": {"full_name": "Ada Obi", "headline": "Plumber", "bio": "Fixing pipes since 2010", "skills": "Plumbing, Welding", "phone": "08011112222", "whatsapp": "2348011112222", "instagram": "adaplumb", "linkedin": "ada-obi", "website": "https://ada.example.com/"}})
    if P == "/u/ada/listings": return out(LST)
    if P == "/u/ada/portfolio": return out([])
    if P == "/b/mama": return out({"slug": "mama", "name": "Mama Foods", "logo": None, "verified": True, "category": "Foodstuff", "description": "Fresh rice and beans", "city": "Lagos", "state": "Lagos", "address": "", "phone": "08050002000", "whatsapp": "2348050002000", "email": "m@x.com", "website": None, "instagram": "mamafoods", "facebook": "", "tiktok": "mamatok", "x": "", "lat": None, "lng": None, "items": [{"title": "Beans", "price": "NGN 900", "description": "", "photo": None}], "rating": 4.5, "rating_count": 2, "jobs_done": 3})
    if P == "/b/mama/listings": return out(LST)
    if P in ("/reviews", "/b/mama/reviews"): return out([])
    if P == "/reports": return out({"ok": True})
    if P == "/listings/L1": return out({"id": "L1", "type": "product", "title": "Rice 50kg", "price": "NGN 85,000", "description": "x", "category": "", "photos": [], "modes": [], "city": "Lagos", "state": "Lagos", "likes": 0, "views": 1, "comments": 0, "posted": "2026-12-01T10:00:00+00:00", "liked": False, "saved": False, "mine": False,
        "seller": {"kind": "person", "username": "ada", "name": "Ada Obi", "verified": True, "photo": None, "city": "Abuja", "phone": "08011112222", "whatsapp": "2348011112222", "linkedin": "ada-obi", "instagram": "adaplumb", "page": "/u/ada"}})
    if P == "/listings/L1/comments": return out([])
    out([] if P.endswith("s") else {"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={"width": 390, "height": 900}).new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/u/ada"); pg.wait_for_selector(".phead")
    ck("person page: name, headline, place", pg.get_by_role("heading", name="Ada Obi").count() == 1 and pg.get_by_text("Plumber").count() >= 1 and pg.get_by_text("Abuja").count() >= 1)
    ck("one-tap contact: call and WhatsApp", pg.get_by_role("link", name="Call").get_attribute("href") == "tel:08011112222" and pg.get_by_role("link", name="WhatsApp").get_attribute("href") == "https://wa.me/2348011112222")
    ck("all media links in one row", pg.get_by_role("link", name="Instagram").get_attribute("href") == "https://instagram.com/adaplumb" and pg.get_by_role("link", name="LinkedIn").get_attribute("href") == "https://linkedin.com/in/ada-obi")
    ck("CV button because the CV is on", pg.get_by_role("link", name="View full CV").count() == 1)
    ck("listings tab is first and shows the post", pg.get_by_role("tab", name="Products and services (1)").get_attribute("aria-selected") == "true" and pg.get_by_text("Rice 50kg").count() == 1)
    pg.get_by_role("tab", name="About").click()
    ck("about tab has bio and skills", pg.get_by_text("Fixing pipes since 2010").count() == 1 and pg.get_by_text("Welding").count() == 1)
    ck("no portfolio tab when empty", pg.get_by_role("tab", name="Portfolio").count() == 0)
    pg.goto("http://localhost:3100/b/mama"); pg.wait_for_selector(".phead")
    ck("business page: contact bar", pg.get_by_role("link", name="Call").get_attribute("href") == "tel:08050002000" and pg.get_by_role("link", name="Email").count() == 1 and pg.get_by_role("link", name="TikTok").get_attribute("href") == "https://tiktok.com/@mamatok")
    ck("business tabs", pg.get_by_role("tab", name="Reviews (2)").count() == 1 and pg.get_by_text("Beans").count() >= 1 and pg.get_by_text("Rice 50kg").count() == 1)
    pg.goto("http://localhost:3100/listing/L1"); pg.wait_for_selector("text=Report this listing")
    ck("listing seller box shows LinkedIn", pg.get_by_role("link", name="LinkedIn").count() == 1)
    pg.get_by_role("button", name="Report this listing").click(); pg.get_by_label("What is wrong?").fill("looks like a scam"); pg.get_by_role("button", name="Send report").click(); pg.wait_for_selector("text=Thank you")
    ck("report sent for kind l", json.loads([c for c in calls if c[1] == "/reports"][-1][2]) == {"kind": "l", "ref": "L1", "reason": "looks like a scam"})
    ck("no page errors", not errs)
    b.close()
