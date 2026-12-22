"""Screen settings: Normal, Dark, Eye comfort, both; remembered; the eye shield never blocks taps."""
import json, sys
from playwright.sync_api import sync_playwright
def ck(n, c): print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
def route(r):
    h = {"access-control-allow-origin": "*", "access-control-allow-headers": "*"}
    if r.request.method == "OPTIONS": return r.fulfill(status=200, headers=h, body="{}")
    p = r.request.url.replace("http://localhost:8000", "").split("?")[0]
    b = {"items": [], "total": 0, "next": None, "categories": []} if p == "/discover" else {}
    r.fulfill(status=200, content_type="application/json", headers=h, body=json.dumps(b))
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 800}); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    pg.goto("http://localhost:3100/feed"); pg.wait_for_selector("header")
    theme = lambda: pg.evaluate("document.documentElement.dataset.theme")
    eye = lambda: float(pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--eye') || '0'"))
    ck("starts in the normal screen", theme() == "light" and eye() == 0)
    pg.get_by_role("button", name="Screen settings").click(); pg.wait_for_selector("[aria-label='Screen settings']")
    pg.get_by_role("radio", name="Dark Easy at night").click()
    ck("Dark makes the screen dark at once", theme() == "dark" and pg.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(14, 22, 19)")
    pg.get_by_role("radio", name="Eye comfort Warm, less blue light").click()
    ck("Eye comfort turns on a warm filter on the normal screen", theme() == "light" and eye() > 0.2)
    pg.get_by_role("radio", name="Dark + eye comfort Night reading").click()
    ck("Dark + eye comfort does both", theme() == "dark" and eye() > 0.2)
    pg.get_by_label("Eye comfort strength").fill("100"); ck("the strength slider changes the warmth", eye() > 0.4)
    ck("the filter never blocks taps", pg.evaluate("getComputedStyle(document.getElementById('eye-shield')).pointerEvents") == "none")
    pg.screenshot(path="tests/shot_display.png")
    pg.reload(); pg.wait_for_selector("header"); ck("the choice is remembered after reloading", theme() == "dark" and eye() > 0.4)
    pg.get_by_role("button", name="Screen settings").click(); pg.get_by_role("radio", name="Normal Bright and clear").click()
    ck("Normal brings the usual screen back", theme() == "light" and eye() == 0)
    pg.get_by_role("checkbox", name="Match my device's dark setting").check(); ck("Auto follows the phone (light here)", theme() == "light")
    b.close()
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 800}, color_scheme="dark"); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    pg.goto("http://localhost:3100/feed"); pg.evaluate("localStorage.setItem('officials_display', JSON.stringify({theme:'auto',eye:0}))"); pg.reload(); pg.wait_for_selector("header")
    ck("Auto goes dark when the phone is dark", pg.evaluate("document.documentElement.dataset.theme") == "dark")
    b.close()
