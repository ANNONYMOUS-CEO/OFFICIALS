"""Browser test for the account switcher. Needs: npm run build (with NEXT_PUBLIC_API_URL=http://localhost:8000),
next start -p 3100, and playwright for Python. The API is mocked."""
import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
CID = "a" * 24
SP = [
    {"id": "personal", "kind": "personal", "label": "Ada Obi", "sub": "Personal", "has_pin": False, "pin_required": False, "details": {}},
    {"id": "business:ada-shop", "kind": "business", "label": "Ada Shop", "sub": "Business", "slug": "ada-shop", "has_pin": False, "pin_required": False, "details": {}},
    {"id": f"company:{CID}", "kind": "staff", "label": "Acme Ltd", "sub": "Staff (member)", "company_id": CID, "role": "member", "has_pin": True, "pin_required": False, "details": {"display_name": "Ada O.", "title": "Designer"}},
]
calls = []
def route(r):
    q = r.request; u = urlparse(q.url)
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, u.path, q.post_data, q.headers.get("x-space-token")))
    def out(b, s=200): r.fulfill(status=s, headers=H, content_type="application/json", body=json.dumps(b))
    if u.path == "/spaces": return out({"spaces": SP, "default": "personal"})
    if u.path == "/spaces/activity": return out([{"action": "unlocked", "space": f"company:{CID}", "at": "2026-12-17T08:00:00+00:00"}])
    if u.path.endswith("/unlock"):
        d = json.loads(q.post_data)
        return out({"detail": "Wrong PIN"}, 403) if d["pin"] != "4821" else out({"space_token": "TOK", "pin": True})
    if u.path == f"/companies/{CID}":
        if q.headers.get("x-space-token") != "TOK": return out({"detail": "Enter your PIN to open this account."}, 403)
        return out({"id": CID, "name": "Acme Ltd", "stamp": None, "is_admin": False, "my_role": "member", "can_hire": False, "can_stamp": False, "members": []})
    if u.path == f"/companies/{CID}/letters": return out([])
    if u.path == "/b/ada-shop": return out({"slug": "ada-shop", "name": "Ada Shop", "category": "", "description": "", "city": "", "state": "", "address": "", "phone": "", "whatsapp": "", "email": None, "website": None, "instagram": "", "facebook": "", "tiktok": "", "x": "", "logo": None, "items": [], "lat": None, "lng": None})
    if u.path == "/me": return out({"username": "ada", "photo": None, "account_type": "individual", "profile": {"full_name": "Ada Obi"}, "email_verified": True, "verification_required": False})
    if u.path == "/notifications/count": return out({"notifications": 0, "messages": 0})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 420, "height": 900}); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/account"); pg.wait_for_selector(".tl")
    ck("personal: bottom bar shows Find and Jobs", pg.locator("nav.bnav").get_by_text("Find").count() == 1 and pg.locator("nav.bnav").get_by_text("Jobs").count() == 1)
    pg.get_by_role("button", name="Switch account").first.click(); pg.locator(".qs-bar").get_by_role("button", name="Switch").click()
    pg.wait_for_selector("[role=dialog]")
    ck("switcher lists all three accounts", pg.locator("[role=dialog] .tl").count() == 3 and pg.get_by_text("Acme Ltd").count() >= 1)
    ck("staff account shows company and how you appear there", pg.locator("[role=dialog]").get_by_text("Staff (member) · Ada O., Designer").count() == 1)
    ck("PIN marker shown", pg.locator("[role=dialog]").get_by_text("PIN", exact=False).count() >= 1)
    pg.locator("[role=dialog] .tl", has_text="Acme Ltd").click()
    ck("PIN asked for protected account", pg.get_by_label("PIN", exact=True).count() == 1)
    pg.get_by_label("PIN", exact=True).fill("0000"); pg.get_by_role("button", name="Open").click(); pg.wait_for_selector("text=Wrong PIN")
    ck("wrong PIN shows error and stays", "/company/" not in pg.url)
    pg.get_by_label("PIN", exact=True).fill("4821"); pg.get_by_role("button", name="Open").click(); pg.wait_for_url(f"**/company/{CID}")
    ck("right PIN opens the staff home", True)
    pg.wait_for_selector("nav.bnav")
    ck("staff interface: bottom bar shows Work and Messages", pg.locator("nav.bnav").get_by_text("Work").count() == 1 and pg.locator("nav.bnav").get_by_text("Messages").count() == 1 and pg.locator("nav.bnav").get_by_text("Find").count() == 0)
    ck("PIN token sent with company request", any(c[1] == f"/companies/{CID}" and c[3] == "TOK" for c in calls))
    ck("top bar names the open account", "Acme Ltd" in pg.get_by_role("button", name="Switch account").first.text_content())
    # business space
    pg.goto("http://localhost:3100/account"); pg.get_by_role("button", name="Switch account").first.click(); pg.locator(".qs-bar").get_by_role("button", name="Switch").click(); pg.wait_for_selector("[role=dialog]")
    pg.locator("[role=dialog] .tl", has_text="Ada Shop").click(); pg.wait_for_url("**/business/ada-shop")
    pg.wait_for_selector("nav.bnav")
    ck("business interface: bottom bar shows My page", pg.locator("nav.bnav").get_by_text("My page").count() == 1)
    # PIN prompt appears by itself when the server asks for it
    pg.evaluate("sessionStorage.clear()"); pg.goto(f"http://localhost:3100/company/{CID}")
    pg.wait_for_selector("[role=dialog][aria-label='PIN needed']")
    pg.get_by_label("PIN", exact=True).fill("4821"); pg.get_by_role("button", name="Open").click()
    pg.wait_for_selector("text=Acme Ltd", timeout=8000)
    ck("automatic PIN prompt unlocks and reloads", pg.locator("[role=dialog][aria-label='PIN needed']").count() == 0)
    # manage page
    pg.goto("http://localhost:3100/spaces"); pg.wait_for_selector("text=My accounts")
    ck("manage page shows three accounts and activity", pg.locator("section.card[aria-label]").count() == 3 and pg.get_by_text("Opened with PIN").count() == 1)
    ck("personal has no PIN section", pg.locator("section[aria-label='Ada Obi']").get_by_text("PIN", exact=True).count() == 0)
    sec = pg.locator(f"section[aria-label='Acme Ltd']")
    sec.get_by_label("Title or position").fill("Lead Designer"); sec.get_by_role("button", name="Save details").click(); pg.wait_for_selector("text=Saved")
    put = [c for c in calls if c[0] == "PUT" and c[1].endswith("/details")][-1]
    ck("details saved to that account only", put[1] == f"/spaces/company%3A{CID}/details" or put[1] == f"/spaces/company:{CID}/details")
    ck("details payload", json.loads(put[2])["title"] == "Lead Designer" and json.loads(put[2])["display_name"] == "Ada O.")
    sec.locator("input[type=password]").nth(0).fill("5555"); sec.locator("input[type=password]").nth(1).fill("password1")
    sec.get_by_role("button", name="Change PIN").click(); pg.wait_for_selector("text=PIN saved")
    pin = [c for c in calls if c[0] == "PUT" and c[1].endswith("/pin")][-1]
    ck("PIN change sends pin and password", json.loads(pin[2]) == {"pin": "5555", "password": "password1"})
    b.close()
print("SPACES UI OK")
