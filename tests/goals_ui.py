import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
state = {"goals": []}; calls = []
def route(r):
    q = r.request; P = urlparse(q.url).path
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, q.post_data))
    def out(b): r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(b))
    if P == "/me": return out({"username": "bola", "photo": None, "account_type": "individual", "profile": {"full_name": "Bola"}, "email_verified": True, "verification_required": False, "goals": state["goals"]})
    if P == "/me/goals": state["goals"] = json.loads(q.post_data)["goals"]; return out({"goals": state["goals"]})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={"width": 390, "height": 900}).new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/account"); pg.wait_for_selector(".tl")
    ck("no goals: asked what they want to do", pg.get_by_text("What do you want to do here?").count() == 1)
    ck("no goals: sensible default (individual sees CV tools, not Studio first)", pg.locator(".tiles").first.get_by_text("My CV", exact=True).count() == 1 and pg.locator(".tiles").first.get_by_text("Studio", exact=True).count() == 0)
    pg.get_by_role("link", name="Choose").click(); pg.wait_for_selector(".goal")
    ck("continue disabled until something is chosen", pg.get_by_role("button", name="Continue").is_disabled())
    pg.get_by_role("button", name="Buy or find a service").click(); pg.get_by_role("button", name="Sell or offer a service").click()
    ck("chosen cards marked", pg.locator(".goal.on").count() == 2)
    pg.get_by_role("button", name="Continue").click(); pg.wait_for_url("**/account"); pg.wait_for_selector(".steps")
    ck("goals saved", json.loads([c for c in calls if c[1] == "/me/goals"][-1][2]) == {"goals": ["buy", "sell"]})
    ck("steps shown for each chosen goal only", pg.get_by_text("Sell or offer a service: start here").count() == 1 and pg.get_by_text("Find work or be found: start here").count() == 0)
    ck("work tools are tucked under More", pg.locator("details.more").count() == 1 and pg.locator(".tiles").first.get_by_text("Find jobs").count() == 0)
    pg.locator("details.more summary").click()
    ck("More still reaches everything", pg.get_by_text("Find jobs").count() == 1)
    ck("no page errors", not errs)
    b.close()
