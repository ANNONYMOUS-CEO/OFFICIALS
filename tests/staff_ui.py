"""Browser test for the staff directory, org chart, ID card creation and the public card check (API mocked)."""
import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
CID = "b" * 24
ROWS = [{"username": "ada", "name": "Ada Obi", "photo": None, "position": "CEO", "department": "", "manager": None, "joined": "2024-01-01", "staff_no": "AWL-0001", "role": "admin", "card": None, "card_expires": None},
        {"username": "bola", "name": "Bola Eze", "photo": None, "position": "Engineer", "department": "Works", "manager": "ada", "joined": "2024-03-01", "staff_no": "AWL-0002", "role": "member", "card": "active", "card_expires": "2027-12-01"}]
BRAND = {"name": "Acme", "tagline": "", "address": "", "phone": "", "email": "", "website": "", "reg_no": "", "primary": "#0f6b56", "secondary": "#c99a2e", "font": "DM Sans", "logo": None}
calls = []
def route(r):
    from urllib.parse import unquote; q = r.request; u = urlparse(q.url); P = unquote(u.path)
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, q.post_data))
    def out(b, s=200): r.fulfill(status=s, headers=H, content_type="application/json", body=json.dumps(b))
    if P == f"/companies/{CID}/staff" and q.method == "GET": return out({"items": ROWS, "can_edit": True, "company": "Acme Works Ltd"})
    if P.startswith(f"/companies/{CID}/staff/") and P.endswith("/card/revoke"): ROWS[1]["card"] = "revoked"; return out({"ok": True})
    if P.startswith(f"/companies/{CID}/staff/") and P.endswith("/card"): return out({"token": "tok123abc456", "expires": "2027-12-17", "staff_no": "AWL-0002", "name": "Bola Eze", "position": "Engineer", "photo": None})
    if P.startswith(f"/companies/{CID}/staff/") and q.method == "PUT": return out({"ok": True})
    if P == f"/companies/{CID}/cards/bulk": return out({"items": [{"username": r_["username"], "name": r_["name"], "position": r_["position"], "staff_no": r_["staff_no"], "token": "t" + r_["username"] * 4, "expires": "2027-12-17", "photo": None} for r_ in ROWS]})
    if P == f"/brand/company:{CID}": return out(BRAND)
    if P == f"/companies/{CID}": return out({"stamp": None})
    if P == "/me/signature": return out({"signature": None})
    if P == "/verify/card/good": return out({"valid": True, "reason": None, "company": "Acme Works Ltd", "company_verified": True, "staff_no": "AWL-0002", "expires": "2027-12-17", "name": "Bola Eze", "position": "Engineer", "department": "Works", "photo": None, "company_page": None})
    if P == "/verify/card/bad": return out({"valid": False, "reason": "revoked", "company": "Acme Works Ltd", "company_verified": False, "staff_no": "AWL-0002", "expires": "2027-12-17"})
    if P == "/me": return out({"username": "ada", "photo": None, "account_type": "company", "profile": {"full_name": "Ada"}, "email_verified": True, "verification_required": False})
    if P == "/spaces": return out({"spaces": [], "default": "personal"})
    if P == "/notifications/count": return out({"notifications": 0, "messages": 0})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 800}); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto(f"http://localhost:3100/company/{CID}/staff"); pg.wait_for_selector("text=Bola Eze")
    ck("directory shows staff with numbers and manager", pg.get_by_text("AWL-0002").count() == 1 and pg.get_by_text("reports to Ada Obi").count() == 1)
    pg.get_by_label("Search staff").fill("engineer"); ck("search filters", pg.locator(".card").count() == 1 and pg.locator(".card", has_text="Bola Eze").count() == 1)
    pg.get_by_label("Search staff").fill("")
    pg.locator(".card", has_text="Bola Eze").get_by_role("button", name="Edit").click(); pg.get_by_label("Position").fill("Senior engineer")
    pg.get_by_role("button", name="Save", exact=True).click(); pg.wait_for_timeout(400)
    body = json.loads([c for c in calls if c[0] == "PUT" and c[1].endswith("/staff/bola")][-1][2])
    ck("edit saved", body == {"position": "Senior engineer", "department": "Works", "manager": "ada", "joined": "2024-03-01"})
    pg.get_by_role("tab", name="Org chart").click(); pg.wait_for_selector("text=No position yet", state="detached") if False else None
    ck("org chart nests bola under ada", pg.locator(".card").count() == 2 and pg.locator("div[style*=\"border-left\"] .card", has_text="Bola Eze").count() == 1)
    pg.get_by_role("tab", name="Directory").click()
    pg.once("dialog", lambda d: d.accept()); pg.locator(".card", has_text="Bola Eze").get_by_role("button", name="Cancel card").click(); pg.wait_for_selector("text=Card revoked")
    ck("revoke shows state", True)
    pg.locator(".card", has_text="Bola Eze").get_by_role("button", name="Make ID card").click(); pg.wait_for_url("**/studio/editor**"); pg.wait_for_selector("canvas.upper-canvas"); pg.wait_for_timeout(1500)
    ck("ID card opens in the editor with the person's name and QR", pg.evaluate("sessionStorage.getItem('officials_cards')").count("tok123abc456") == 1 and pg.get_by_text("ID card (portrait)").count() >= 1)
    saved = pg.evaluate("1")
    pg.goto(f"http://localhost:3100/company/{CID}/staff"); pg.wait_for_selector("text=Bola Eze")
    pg.get_by_role("button", name="ID cards for everyone").click(); pg.wait_for_url("**/studio/editor**"); pg.wait_for_selector("canvas.upper-canvas"); pg.wait_for_timeout(2500)
    ck("bulk makes one page per person", pg.get_by_text("Page 1 of 2").count() == 1)
    pg.get_by_role("tab", name="Pages").click(); pg.get_by_role("button", name="Page 2", exact=True).click(); pg.wait_for_timeout(600)
    ck("page 2 is the second person", pg.get_by_text("Page 2 of 2").count() == 1)
    pg.get_by_label("Design name").fill("Cards"); pg.get_by_role("button", name="Save", exact=True).click(); pg.wait_for_timeout(600)
    post = [c for c in calls if c[0] == "POST" and c[1] == "/designs"]
    pj = json.loads(post[-1][2])["pages"] if post else []
    ck("saved as a 2-page ID card design with each person's name and own QR", len(pj) == 2 and "Bola Eze" in pj[1] and "Ada Obi" in pj[0] and "Ada Obi" not in pj[1] and [o["src"] for o in json.loads(pj[0])["objects"] if o.get("role") == "qr"] != [o["src"] for o in json.loads(pj[1])["objects"] if o.get("role") == "qr"])
    pg.goto("http://localhost:3100/v/good"); pg.wait_for_selector("text=Valid staff ID")
    ck("good card page shows name and company", pg.get_by_role("heading", name="Bola Eze").count() == 1 and pg.get_by_text("Acme Works Ltd").count() == 1)
    pg.goto("http://localhost:3100/v/bad"); pg.wait_for_selector("text=Not valid")
    ck("revoked card page says cancelled and hides the person", pg.get_by_text("This card has been cancelled").count() == 1 and pg.get_by_text("Bola Eze").count() == 0)
    ck("no page errors", errs == [] or print(errs) is None and False)
    b.close()
