"""Browser test: three-mode feed, location bar, CV view/download with the owner told, listing page, listing form (API mocked)."""
import json, sys, base64
from urllib.parse import urlparse, unquote, parse_qs
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
def png(w=60, h=40):
    import zlib, struct
    raw = b"".join(b"\x00" + bytes((15, 107, 86)) * w for _ in range(h)); ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")
CV = {"kind": "cv", "id": "ada", "like_kind": "person", "title": "Ada Obi", "subtitle": "Graphic designer", "text": "", "place": "Abuja, FCT", "image": None, "likes": 2, "views": 5, "liked": False, "saved": False, "distance_km": 3.2, "posted": "2026-12-01T10:00:00+00:00", "skills": ["Photoshop", "Branding"], "has_pdf": True, "has_jpg": False, "jobs": 2, "verified": True}
SHOP = {"kind": "business", "id": "mama-foods", "like_kind": "business", "title": "Mama Foods", "subtitle": "Foodstuff", "text": "Rice", "place": "Lagos", "image": None, "likes": 0, "views": 1, "liked": False, "distance_km": None, "posted": "2026-12-01T10:00:00+00:00"}
LST = {"kind": "listing", "id": "L1", "like_kind": "listing", "title": "Rice 50kg bag", "subtitle": "Foodstuff", "text": "", "place": "Lagos", "image": None, "price": "NGN 85,000", "type": "product", "modes": [], "comments": 1, "likes": 0, "views": 1, "liked": False, "distance_km": 12.4, "posted": "2026-12-01T10:00:00+00:00"}
SVC = {**LST, "id": "L2", "title": "Plumber on call", "price": "from NGN 5,000", "type": "service", "modes": ["comes_to_you", "walk_in"], "subtitle": "Plumbing"}
calls = []
def route(r):
    q = r.request; u = urlparse(q.url); P = unquote(u.path); qs = {k: v[0] for k, v in parse_qs(u.query).items()}
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, qs, q.post_data))
    def out(b): r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(b))
    if P == "/discover":
        m = qs.get("mode"); items = {"cv": [CV], "business": [SHOP, LST], "service": [SVC]}[m]
        return out({"items": items, "total": len(items), "next": None, "categories": ["Foodstuff"] if m == "business" else ["Plumbing"] if m == "service" else []})
    if P == "/me/cvcard": return out({"on": False, "base": {"city": "Abuja", "state": "FCT"}, "has_jpg": False, "has_pdf": False, "events_30d": 0})
    if P == "/me/base": return out({"base": json.loads(q.post_data)})
    if P == "/cv/ada/open": return out({"username": "ada", "name": "Ada Obi", "headline": "Graphic designer", "bio": "I design brands", "skills": "Photoshop, Branding", "photo": None, "verified": True, "phone": "08011112222", "location": "Abuja", "base": {"city": "Abuja", "state": "FCT"}, "experience": [{"role": "Designer", "company": "Acme", "period": "2020-2024", "details": "Brands"}], "education": [{"school": "UniAbuja", "qualification": "B.Sc.", "period": "2012-2016"}], "has_jpg": False, "has_pdf": True, "mine": False})
    if P == "/cv/ada/download": return out({"file": "data:application/pdf;base64," + base64.b64encode(b"%PDF-1.4 hi").decode(), "kind": json.loads(q.post_data)["kind"]})
    if P == "/listings/L1":
        return out({"id": "L1", "type": "product", "title": "Rice 50kg bag", "price": "NGN 85,000", "description": "Local rice", "category": "Foodstuff", "photos": ["/img/l/L1/0", "/img/l/L1/1"], "modes": [], "city": "Lagos", "state": "Lagos", "likes": 0, "views": 3, "comments": 1, "posted": "2026-12-01T10:00:00+00:00", "liked": False, "saved": False, "mine": False,
                    "seller": {"kind": "business", "slug": "mama-foods", "name": "Mama Foods", "verified": True, "photo": None, "rating": 4.5, "rating_count": 3, "city": "Lagos", "state": "Lagos", "phone": "08050002000", "whatsapp": "2348050002000", "website": None, "instagram": "mamafoods", "facebook": "", "tiktok": "", "x": "", "page": "/b/mama-foods"}})
    if P == "/listings/L1/comments" and q.method == "GET": return out([{"id": "c1", "name": "Dee Ken", "username": "dee", "text": "Still available?", "at": "2026-12-01T10:00:00+00:00", "mine": False}])
    if P == "/listings/L1/comments": return out({"ok": True})
    if P == "/b/mama-foods/listings": return out([{"id": "L1", "type": "product", "title": "Rice 50kg bag", "price": "NGN 85,000", "photo": None, "likes": 0, "comments": 1}, {"id": "L3", "type": "product", "title": "Beans 25kg", "price": "NGN 48,000", "photo": None, "likes": 0, "comments": 0}])
    if P == "/feed/like": return out({"liked": True, "likes": 1})
    if P == "/businesses/mine": return out([{"slug": "mama-foods", "name": "Mama Foods", "verified": True}])
    if P == "/listings": b = json.loads(q.post_data); return out({"id": "L9"})
    if P == "/me": return out({"username": "bola", "photo": None, "account_type": "individual", "profile": {"full_name": "Bola"}, "email_verified": True, "verification_required": False})
    if P == "/spaces": return out({"spaces": [], "default": "personal"})
    if P == "/notifications/count": return out({"notifications": 0, "messages": 0})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 900}, permissions=["geolocation"], geolocation={"latitude": 9.07, "longitude": 7.40}); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t'); localStorage.removeItem('officials_mode')")
    pg.goto("http://localhost:3100/"); pg.wait_for_selector(".cvc")
    ck("starts on Find talent with a CV card", pg.get_by_role("tab", name="Find talent").get_attribute("aria-selected") == "true" and pg.locator(".cvc").count() == 1)
    ck("CV card shows skills, the PDF badge, distance and verified", pg.get_by_text("Photoshop").count() == 1 and pg.get_by_text("PDF CV").count() == 1 and pg.get_by_text("3.2 km away").count() == 1 and pg.get_by_text("Verified").count() >= 1)
    pg.wait_for_selector("[data-testid=where-label]"); pg.wait_for_function("document.querySelector('[data-testid=where-label]').textContent.startsWith('Near Abuja')", timeout=8000)
    ck("location bar names the place being used, in bold", pg.get_by_test_id("where-label").text_content() == "Near Abuja" and pg.get_by_text("current location (GPS)").count() == 1)
    ck("search sent the GPS point", any(c[1] == "/discover" and c[2].get("lat") and c[2].get("lng") for c in calls))
    pg.get_by_role("tab", name="Shop and buy").click(); pg.wait_for_selector(".lc")
    ck("switching shows shops and products, with price and distance", pg.locator(".fcard, .cvc.business").count() == 1 and pg.locator(".lc").count() == 1 and pg.get_by_text("NGN 85,000").count() == 1 and pg.get_by_text("12.4 km away").count() == 1)
    ck("category chip from the API", pg.get_by_role("button", name="Foodstuff", exact=True).count() >= 1)
    pg.get_by_role("tab", name="Hire a service").click(); pg.wait_for_selector("text=Plumber on call")
    ck("service mode shows how it is done", pg.locator(".lc", has_text="Plumber on call").get_by_text("Comes to you").count() == 1 and pg.locator(".lc", has_text="Plumber on call").get_by_text("Walk in").count() == 1)
    ck("mode is sent to the API and remembered", [c[2]["mode"] for c in calls if c[1] == "/discover"][-1] == "service" and pg.evaluate("localStorage.getItem('officials_mode')") == "service")
    pg.get_by_role("button", name="Filters").click(); pg.get_by_label("Within").select_option("25"); pg.wait_for_timeout(500)
    ck("radius filter is sent", [c[2].get("radius_km") for c in calls if c[1] == "/discover"][-1] == "25")
    pg.get_by_role("button", name="Update my location").wait_for()
    pg.get_by_role("button", name="Change base address").click(); pg.locator("label:has-text('City') select").select_option("Kano|Kano"); pg.get_by_role("button", name="Save base address").click(); pg.wait_for_timeout(400)
    ck("base address saved to the account", any(c[1] == "/me/base" and json.loads(c[3])["city"] == "Kano" for c in calls))
    pg.wait_for_function("document.querySelector('[data-testid=where-label]').textContent.startsWith('Kano')")
    ck("switching to the base address changes the label", "your base address" in pg.locator(".wherebar").inner_text())
    # CV view
    pg.goto("http://localhost:3100/cv/ada"); pg.wait_for_selector("text=Work experience")
    ck("CV page shows the owner will be told", pg.get_by_text("The owner is told that you opened or downloaded this CV").count() == 1)
    ck("opening reported who and where", json.loads([c for c in calls if c[1] == "/cv/ada/open"][-1][3])["lat"] is not None)
    with pg.expect_download() as d: pg.get_by_role("button", name="Download CV (PDF)").click()
    ck("PDF downloads and the download is logged", d.value.suggested_filename.endswith(".pdf") and json.loads([c for c in calls if c[1] == "/cv/ada/download"][-1][3])["kind"] == "pdf")
    ck("call button uses the phone", pg.get_by_role("link", name="Call 08011112222").get_attribute("href") == "tel:08011112222")
    # listing
    pg.goto("http://localhost:3100/listing/L1"); pg.wait_for_selector("text=Still available?")
    ck("listing detail: price, seller links, comments", pg.get_by_text("NGN 85,000").count() >= 1 and pg.get_by_role("link", name="WhatsApp").get_attribute("href") == "https://wa.me/2348050002000" and pg.get_by_role("link", name="Instagram").count() == 1 and pg.get_by_text("Dee Ken").count() == 1)
    ck("more from this seller", pg.get_by_text("Beans 25kg").count() == 1)
    pg.get_by_role("button", name="Like").click(); pg.wait_for_selector("text=Liked")
    ck("like posts kind listing", json.loads([c for c in calls if c[1] == "/feed/like"][-1][3]) == {"kind": "listing", "id": "L1"})
    pg.get_by_label("Ask a question or leave a comment").fill("What is the delivery fee?"); pg.get_by_role("button", name="Post comment").click(); pg.wait_for_timeout(400)
    ck("comment posted", json.loads([c for c in calls if c[1] == "/listings/L1/comments" and c[0] == "POST"][-1][3]) == {"text": "What is the delivery fee?"})
    # listing form
    pg.goto("http://localhost:3100/listings/new"); pg.wait_for_selector("text=Add a listing")
    pg.get_by_role("tab", name="A service I offer").click(); pg.get_by_label("Title").fill("Plumber on call"); pg.get_by_label("They come to you").check()
    pg.get_by_label("Where are you based?").select_option("Abuja|FCT")
    pg.set_input_files("input[type=file]", files=[{"name": "a.png", "mimeType": "image/png", "buffer": png()}]); pg.wait_for_selector("img[alt='Picture 1']")
    pg.get_by_role("button", name="Publish listing").click(); pg.wait_for_url("**/listing/L9")
    body = json.loads([c for c in calls if c[0] == "POST" and c[1] == "/listings"][-1][3])
    ck("listing saved with type, mode, city and a JPEG picture", body["type"] == "service" and body["modes"] == ["comes_to_you"] and body["city"] == "Abuja" and body["lat"] == 9.0765 and body["photos"][0].startswith("data:image/jpeg"))
    ck("no page errors", not errs)
    b.close()
