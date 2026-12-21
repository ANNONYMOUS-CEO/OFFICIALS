"""Feed CV card: big CV picture, round profile picture, slides with zoom; documents page."""
import io, json, sys
from PIL import Image
from playwright.sync_api import sync_playwright
def ck(n, c): print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
buf = io.BytesIO(); Image.new("RGB", (600, 800), (240, 240, 240)).save(buf, "JPEG"); JPG = buf.getvalue()
log = []
CV = {"kind": "cv", "id": "ada", "title": "Ada Obi", "subtitle": "Graphic designer", "text": "", "place": "Abuja", "image": "/img/d/1?w=480", "avatar": "/img/u/ada",
      "has_cover": True, "docs_n": 3, "likes": 0, "views": 0, "liked": False, "saved": False, "distance_km": None, "posted": "2026-12-20T10:00:00", "skills": ["Logo"], "verified": True, "jobs": 1, "like_kind": "person"}
NOCV = {**CV, "id": "tola", "title": "Tola", "image": "/img/u/tola", "has_cover": False, "docs_n": 0}
OLD = {k: v for k, v in {**CV, "id": "old", "title": "Old Server", "image": "/img/u/old"}.items() if k not in ("avatar", "has_cover", "docs_n")}
def route(r):
    req = r.request; u = req.url.replace("http://localhost:8000", ""); path = u.split("?")[0]; log.append((req.method, u, req.post_data))
    h = {"access-control-allow-origin": "*", "access-control-allow-headers": "*"}
    if req.method == "OPTIONS": return r.fulfill(status=200, headers=h, body="{}")
    if path.startswith("/img/"): return r.fulfill(status=200, content_type="image/jpeg", headers=h, body=JPG)
    def ok(b): r.fulfill(status=200, content_type="application/json", headers=h, body=json.dumps(b))
    if path == "/discover": return ok({"items": [CV, NOCV, OLD], "total": 3, "next": None, "categories": []})
    if path == "/people/ada/docs": return ok({"items": [{"id": "1", "kind": "cv", "title": "My CV", "url": "/img/d/1", "thumb": "/img/d/1?w=480"}, {"id": "2", "kind": "certificate", "title": "B.Sc.", "url": "/img/d/2", "thumb": "/img/d/2?w=480"}, {"id": "3", "kind": "letter", "title": "Reference", "url": "/img/d/3", "thumb": "/img/d/3?w=480"}]})
    if path == "/me/docs": return ok({"items": [{"id": "1", "kind": "cv", "title": "My CV", "url": "/img/d/1?t=x", "thumb": "/img/d/1?w=480&t=x"}], "max": 12, "cv_on": True})
    if path == "/me/docs/from-profile": return ok({"id": "9"})
    if path == "/me": return ok({"username": "ada", "profile": {"full_name": "Ada"}, "email_verified": True, "verification_required": False, "goals": ["x"], "account_type": "individual"})
    if path == "/notifications/count": return ok({"notifications": 0, "messages": 0})
    if path == "/spaces": return ok({"spaces": []})
    if path == "/goals": return ok({"goals": []})
    return ok({})
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 800}); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    pg.goto("http://localhost:3100/feed"); pg.evaluate("localStorage.setItem('officials_mode','cv')")
    pg.goto("http://localhost:3100/feed?mode=cv"); pg.wait_for_selector(".cvc", timeout=10000)
    if pg.locator(".cvc").count() == 0: pg.get_by_role("tab", name="CVs").click()
    pg.wait_for_selector(".cvcover")
    ck("each CV card has a big cover and a round profile picture", pg.locator(".cvcover").count() == 3 and pg.locator(".cvav").count() == 3)
    ck("the card shows how many pages it holds", pg.locator(".cvcover .pages").first.inner_text().strip() == "3")
    ck("no CV picture yet shows a friendly placeholder", pg.locator(".cvcover .ph").count() == 2)
    pg.wait_for_function("document.querySelectorAll('.cvav img').length === 3", timeout=6000)
    ck("the round profile picture is drawn on every card, also when the server is older", pg.locator(".cvav img").count() == 3 and pg.locator(".cvav img").first.evaluate("e => e.naturalWidth") > 0)
    ck("profile picture is circular", pg.locator(".cvav").first.evaluate("e => getComputedStyle(e).borderRadius") in ("50%", "28px"))
    pg.screenshot(path="tests/shot_cvcards.png")
    pg.locator(".cvcover").first.click(); pg.wait_for_selector(".lb")
    pg.wait_for_function("document.querySelector('.lb-cap').innerText.includes('1 of 3')", timeout=6000)
    ck("tapping the cover opens the slides (1 of 3)", True)
    pg.get_by_role("button", name="Next").click(); ck("next slide", "2 of 3" in pg.locator(".lb-cap").inner_text())
    pg.get_by_role("button", name="Next").click(); ck("third slide, next is disabled", "3 of 3" in pg.locator(".lb-cap").inner_text() and pg.get_by_role("button", name="Next").is_disabled())
    pg.get_by_role("button", name="Previous").click()
    sc = lambda: pg.evaluate("new DOMMatrix(getComputedStyle(document.querySelector('.lb-stage img')).transform).a")
    pg.get_by_role("button", name="Zoom in").click(); pg.get_by_role("button", name="Zoom in").click(); pg.wait_for_timeout(250)
    ck("zoom in makes the picture bigger", sc() > 1.5)
    pg.get_by_role("button", name="Zoom out").click(); pg.get_by_role("button", name="Zoom out").click(); pg.wait_for_timeout(250)
    ck("zoom out returns to normal size", abs(sc() - 1) < 0.01)
    box = pg.locator(".lb-stage img").bounding_box(); pg.mouse.dblclick(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2); pg.wait_for_timeout(300)
    ck("double tap zooms in", sc() > 2)
    pg.keyboard.press("Escape"); pg.wait_for_selector(".lb", state="detached"); ck("Escape closes the viewer", True)
    pg.locator(".cvav").first.click(); pg.wait_for_selector(".lb")
    ck("the profile picture opens on its own, enlarged", "Ada Obi" in pg.locator(".lb-cap").inner_text() and pg.get_by_role("button", name="Next").count() == 0)
    pg.get_by_role("button", name="Zoom in").click(); pg.wait_for_timeout(200); ck("the profile picture can zoom too", sc() > 1.2)
    pg.get_by_role("button", name="Close").click(); pg.wait_for_selector(".lb", state="detached")
    # documents page
    pg.evaluate("localStorage.setItem('token','tok')"); pg.goto("http://localhost:3100/documents"); pg.wait_for_selector("text=Add a document", timeout=8000)
    pg.select_option("select", "certificate"); pg.fill("input[placeholder^='For example']", "B.Sc. certificate")
    pg.set_input_files("input[type=file]", {"name": "c.jpg", "mimeType": "image/jpeg", "buffer": JPG})
    pg.wait_for_selector("text=Added", timeout=8000)
    d = json.loads([l for l in log if l[0] == "POST" and l[1] == "/me/docs"][-1][2])
    ck("uploading sends the kind, name and a JPEG", d["kind"] == "certificate" and d["title"] == "B.Sc. certificate" and d["data"].startswith("data:image/jpeg;base64,"))
    pg.get_by_role("button", name="Make a CV picture from my profile").click(); pg.wait_for_selector("text=A CV picture was made", timeout=6000); ck("CV picture can be made from the profile", True)
    b.close()
