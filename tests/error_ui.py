"""A page that crashes keeps the top bar and a way back to the feed."""
import json, sys
from playwright.sync_api import sync_playwright
def ck(n, c): print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
def route(r):
    # /discover returns a shape the page cannot use, which makes it fail while drawing
    h = {"access-control-allow-origin": "*", "access-control-allow-headers": "*"}
    if r.request.method == "OPTIONS": return r.fulfill(status=200, headers=h, body="{}")
    r.fulfill(status=200, content_type="application/json", headers=h, body=json.dumps({"items": "oops", "categories": 5}))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 800}); pg.route("http://localhost:8000/**", route)
    pg.goto("http://localhost:3100/feed"); pg.wait_for_timeout(2500)
    ck("top bar and Quick start icon are still there after a crash", pg.locator("header button.qsi").count() == 1)
    pg.goto("http://localhost:3100/nope-nothing-here"); pg.wait_for_selector("text=We could not find that page", timeout=6000)
    ck("unknown address shows a friendly page with the feed button", pg.get_by_role("link", name="Go to the feed").is_visible() and pg.locator("header").count() == 1)
    b.close()
