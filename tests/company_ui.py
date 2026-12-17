"""Browser test for the company profile, document vault and public company page (API mocked)."""
import json, sys, base64
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
CID = "a" * 24
PROFILE = {"slug": None, "public": False, "tagline": "", "about": "", "mission": "", "vision": "", "founded": "", "industry": "", "size": "", "rc_number": "", "address": "", "city": "", "state": "", "phone": "", "email": "", "website": "",
           "leaders": [], "services": [], "projects": [], "awards": [], "clients": [], "logo": None, "cover": None, "name": "Acme Ltd", "verified": True, "can_edit": True}
docs = [{"id": "d1", "title": "Tax clearance", "kind": "tax_clearance", "visibility": "private", "number": "", "issued": None, "expires": "2026-12-27", "status": "soon", "days_left": 10, "has_file": True, "file_type": "image/png"},
        {"id": "d2", "title": "Old licence", "kind": "operating_licence", "visibility": "staff", "number": "L1", "issued": None, "expires": "2026-12-01", "status": "expired", "days_left": -16, "has_file": False, "file_type": None}]
PUB = {"slug": "acme", "name": "Acme Ltd", "tagline": "We build", "industry": "Construction", "city": "Abuja", "state": "FCT", "logo": None, "verified": True, "about": "Builders", "mission": "", "vision": "", "founded": "2019", "size": "11-50", "rc_number": "RC1",
       "address": "", "phone": "0800", "email": "", "website": "", "leaders": [{"name": "Ada", "role": "CEO"}], "services": [{"title": "Roads", "text": "Tarring"}], "projects": [], "awards": [], "clients": ["FCTA"], "cover": None,
       "documents": [{"id": "p1", "title": "CAC certificate", "kind": "cac_certificate", "visibility": "public", "number": "RC1", "status": "ok", "has_file": True}]}
calls = []
def route(r):
    q = r.request; u = urlparse(q.url); P = u.path
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, q.post_data))
    def out(b, s=200): r.fulfill(status=s, headers=H, content_type="application/json", body=json.dumps(b))
    if P == f"/companies/{CID}/profile": return out(PROFILE) if q.method == "GET" else out({"ok": True, "logo": None, "cover": None})
    if P == f"/companies/{CID}/vault" and q.method == "GET": return out({"items": docs, "can_edit": True})
    if P == f"/companies/{CID}/vault" and q.method == "POST": return out({"id": "d9"})
    if P == f"/companies/{CID}/vault/d1" and q.method == "DELETE": docs.pop(0); return out({"ok": True})
    if P == "/c" : return out([{"slug": "acme", "name": "Acme Ltd", "tagline": "We build", "industry": "Construction", "city": "Abuja", "state": "FCT", "logo": None, "verified": True}])
    if P == "/c/acme": return out(PUB)
    if P == "/me": return out({"username": "ada", "photo": None, "account_type": "company", "profile": {"full_name": "Ada"}, "email_verified": True, "verification_required": False})
    if P == "/spaces": return out({"spaces": [], "default": "personal"})
    if P == "/notifications/count": return out({"notifications": 0, "messages": 0})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
PDF = base64.b64encode(b"%PDF-1.4 test").decode()
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 800}); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto(f"http://localhost:3100/company/{CID}/profile"); pg.wait_for_selector("text=Public page")
    ck("profile form shows verified badge", pg.locator("h1").get_by_text("Verified").count() == 1)
    pg.get_by_label("Tagline").fill("We build"); pg.get_by_label("Industry").fill("Construction"); pg.get_by_label("CAC (RC) number").fill("RC 1")
    pg.get_by_role("button", name="Add").first.click(); pg.get_by_label("Name").fill("Ada Obi"); pg.get_by_label("Position").fill("CEO")
    pg.get_by_role("button", name="Save profile").click(); pg.wait_for_selector("role=status >> text=Saved")
    body = json.loads([c for c in calls if c[0] == "PUT" and c[1].endswith("/profile")][-1][2])
    ck("profile saved with fields and a leader", body["tagline"] == "We build" and body["leaders"] == [{"name": "Ada Obi", "role": "CEO"}] and "can_edit" not in body and "name" not in body)
    pg.get_by_role("tab", name="Documents").click(); pg.wait_for_selector("text=Needs attention")
    ck("attention box lists soon and expired", pg.get_by_text("expires in 10 days").count() == 1 and pg.get_by_text("Old licence: expired").count() == 1)
    pg.get_by_role("button", name="Add document").click(); pg.get_by_label("Title").fill("CAC certificate")
    pg.get_by_label("Expiry date (we remind you 30 days before)").fill("2027-05-01")
    pg.set_input_files("input[type=file]", files=[{"name": "c.pdf", "mimeType": "application/pdf", "buffer": base64.b64decode(PDF)}])
    pg.wait_for_selector("text=File ready"); pg.get_by_role("button", name="Save document").click(); pg.wait_for_timeout(400)
    d = json.loads([c for c in calls if c[0] == "POST" and c[1].endswith("/vault")][-1][2])
    ck("document posted with pdf, date and private default", d["file"].startswith("data:application/pdf;base64,") and d["expires"] == "2027-05-01" and d["visibility"] == "private" and d["kind"] == "cac_certificate")
    pg.get_by_role("button", name="Delete").first.click() if False else None
    pg.once("dialog", lambda dl: dl.accept()); pg.locator(".card", has_text="Tax clearance").get_by_role("button", name="Delete").click(); pg.wait_for_timeout(400)
    ck("delete sent", any(c[0] == "DELETE" and c[1].endswith("/vault/d1") for c in calls))
    pg.goto("http://localhost:3100/c/acme"); pg.wait_for_selector("h1")
    ck("public page shows sections and document", pg.get_by_text("Roads").count() == 1 and pg.get_by_text("CAC certificate").count() >= 1 and pg.locator("h1").get_by_text("Verified").count() == 1)
    ck("empty sections hidden", pg.get_by_role("heading", name="Projects done").count() == 0 and pg.get_by_role("heading", name="Awards").count() == 0)
    pg.goto("http://localhost:3100/c"); pg.wait_for_selector("text=Acme Ltd")
    ck("directory lists company", pg.get_by_role("link", name="Acme Ltd").count() == 1)
    ck("no page errors", errs == [] or print(errs) is None and False)
    b.close()
