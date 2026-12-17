"""Browser test: invitations inbox, member home, company members/partners page (API mocked)."""
import json, sys
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
CID = "a" * 24
S = {"mine": [{"id": "l1", "type": "member", "status": "invited", "number": "ATA-M0001", "label": "Gold", "org": "", "dues": "none", "dues_until": None, "username": "ada", "company_id": CID, "company": "Ata Club"}],
     "co": []}
calls = []
def route(r):
    q = r.request; P = unquote(urlparse(q.url).path)
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, q.post_data))
    def out(b): r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(b))
    if P == "/links/mine": return out(S["mine"])
    if P == "/links/l1/respond": S["mine"][0]["status"] = "active" if json.loads(q.post_data)["accept"] else "declined"; return out({"ok": True})
    if P == "/links/l1/home": return out({**S["mine"][0], "company_name": "Ata Club", "company_slug": "ata-club", "tagline": "Together", "logo": None, "phone": "", "email": "", "address": "", "dues": "owing", "dues_until": "2027-01-31",
        "posts": [{"id": "p1", "kind": "announcement", "title": "AGM date", "body": "Saturday 10am", "by": "Chair", "created": "2026-12-01T10:00:00", "read": False}],
        "docs": [{"id": "d1", "title": "Constitution", "kind": "other", "has_file": True}]})
    if P == "/links/l1/posts/p1/read": return out({"ok": True})
    if P == f"/companies/{CID}/links" and q.method == "GET": return out(S["co"])
    if P == f"/companies/{CID}/links": b = json.loads(q.post_data); S["co"].append({"id": "l2", "type": b["type"], "status": "invited", "number": "ATA-P0001", "label": b["label"], "org": b["org"], "dues": "none", "dues_until": None, "username": b["username"], "company_id": CID, "company": "Ata"}); return out({"id": "l2"})
    if P == "/me": return out({"username": "ada", "photo": None, "account_type": "individual", "profile": {"full_name": "Ada"}, "email_verified": True, "verification_required": False})
    if P == "/spaces": return out({"spaces": [], "default": "personal"})
    if P == "/notifications/count": return out({"notifications": 0, "messages": 0})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={"width": 390, "height": 900}).new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept())
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/links"); pg.wait_for_selector("text=Invited as member")
    ck("inbox shows the invitation", pg.get_by_text("ATA-M0001").count() == 1)
    pg.get_by_role("button", name="Accept").click(); pg.wait_for_selector("text=Leave")
    ck("accept sent with accept true", json.loads([c for c in calls if c[1] == "/links/l1/respond"][-1][2]) == {"accept": True})
    pg.goto("http://localhost:3100/link/l1"); pg.wait_for_selector("text=AGM date")
    ck("member home shows number, tier and dues", pg.get_by_text("ATA-M0001").count() >= 1 and pg.get_by_text("Gold").count() >= 1 and pg.get_by_text("Owing").count() == 1 and pg.get_by_text("2027-01-31").count() >= 1)
    pg.get_by_role("button", name="Mark as read").click(); pg.wait_for_timeout(400)
    ck("read receipt sent", any(c[1] == "/links/l1/posts/p1/read" for c in calls))
    ck("document is listed", pg.get_by_text("Constitution").count() == 1)
    pg.goto(f"http://localhost:3100/company/{CID}/links"); pg.wait_for_selector("text=Members and partners")
    pg.get_by_label("Their username").fill("@bola"); pg.get_by_label("They are a").select_option("partner")
    pg.get_by_label("Role (optional, like Supplier)").fill("Supplier"); pg.get_by_label("Their firm").fill("Bola Ltd")
    pg.get_by_role("button", name="Send invitation").click(); pg.wait_for_selector("text=Waiting for reply")
    body = json.loads([c for c in calls if c[0] == "POST" and c[1] == f"/companies/{CID}/links"][-1][2])
    ck("invite sent cleaned", body == {"username": "bola", "type": "partner", "label": "Supplier", "org": "Bola Ltd"})
    ck("no page errors", not errs)
    b.close()
