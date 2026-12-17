"""Browser test: follow, announcements, booking day, quotes and invoices (API mocked)."""
import json, sys, subprocess, tempfile, os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
BIZ = {"slug": "ada-shop", "name": "Ada Shop", "category": "Plumber", "description": "Pipes", "city": "Abuja", "state": "FCT", "address": "", "phone": "", "whatsapp": "", "email": None, "website": None, "instagram": "", "facebook": "", "tiktok": "", "x": "",
       "logo": None, "items": [], "verified": False, "jobs_done": 0, "lat": None, "lng": None}
SELLER = {"name": "Ada Shop", "logo": None, "address": "1 Wuse, Abuja", "phone": "0801", "email": "", "primary": "#0f6b56", "secondary": "#c99a2e", "font": "DM Sans"}
def doc(i, kind, status, number):
    items = [{"desc": "Pipe", "qty": 3, "price": 1500.5}]
    return {"id": i, "slug": "ada-shop", "kind": kind, "number": number, "status": status, "customer_name": "Bola Eze", "customer_contact": "0802", "request": "r1", "items": items, "vat": 7.5, "notes": "Valid 14 days", "due": None, "created": "2026-12-17T08:00:00+00:00",
            "from_quote": None, "subtotal": 4501.5, "vat_amount": 337.61, "total": 4839.11}
S = {"follow": {"following": False, "count": 2}, "docs": [], "mydocs": [{**doc("q9", "quote", "sent", "QUO-0009"), "seller": SELLER}]}
calls = []
def route(r):
    from urllib.parse import unquote
    q = r.request; u = urlparse(q.url); P = unquote(u.path)
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, q.post_data))
    def out(b, s=200): r.fulfill(status=s, headers=H, content_type="application/json", body=json.dumps(b))
    if P == "/b/ada-shop": return out(BIZ)
    if P == "/b/ada-shop/follow" and q.method == "GET": return out(S["follow"])
    if P == "/b/ada-shop/follow": S["follow"] = {"following": q.method == "POST", "count": 3 if q.method == "POST" else 2}; return out({"ok": True})
    if P == "/b/ada-shop/announcements": return out([{"id": "a1", "text": "Half price on pipes", "at": "2026-12-17T08:00:00+00:00"}])
    if P == "/businesses/ada-shop/announcements": return out({"id": "a2", "told": 3})
    if P == "/b/ada-shop/requests": return out({"id": "r9"})
    if P == "/b/ada-shop/reviews": return out({"average": 0, "count": 0, "items": [], "mine": None, "next": None})
    if P == "/businesses/ada-shop/requests": return out([{"id": "r1", "text": "Fix my sink", "when": "2026-12-30", "status": "accepted", "at": "2026-12-17T08:00:00+00:00", "customer": "Bola Eze"}])
    if P == "/businesses/ada-shop/docs" and q.method == "GET": return out(S["docs"])
    if P == "/businesses/ada-shop/docs" and q.method == "POST":
        b = json.loads(q.post_data); S["docs"].insert(0, doc("q1", b["kind"], "draft", "QUO-0001")); return out({"id": "q1", "number": "QUO-0001"})
    if P == "/businesses/ada-shop/docs/q1" and q.method == "GET": return out({**S["docs"][0], "seller": SELLER})
    if P == "/businesses/ada-shop/docs/q1/status": S["docs"][0]["status"] = json.loads(q.post_data)["status"]; return out({"ok": True})
    if P == "/requests/mine": return out([{"id": "r1", "slug": "ada-shop", "business": "Ada Shop", "text": "Fix my sink", "when": "2026-12-30", "status": "accepted", "at": "2026-12-17T08:00:00+00:00"}])
    if P == "/requests/r1/docs": return out(S["mydocs"])
    if P == "/docs/q9/respond": S["mydocs"][0]["status"] = "accepted"; return out({"ok": True, "status": "accepted"})
    if P == "/trust/mine": return out([])
    if P == "/me": return out({"username": "ada", "photo": None, "account_type": "individual", "profile": {"full_name": "Ada"}, "email_verified": True, "verification_required": False, "verified": False})
    if P == "/spaces": return out({"spaces": [], "default": "personal"})
    if P == "/notifications/count": return out({"notifications": 0, "messages": 0})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
def text(path): return subprocess.run(["pdftotext", "-layout", path, "-"], capture_output=True, text=True).stdout
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 900}, accept_downloads=True); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/b/ada-shop"); pg.wait_for_selector("text=2 followers")
    ck("page shows followers and news", pg.get_by_text("Half price on pipes").count() == 1)
    pg.get_by_role("button", name="Follow", exact=True).click(); pg.wait_for_selector("text=3 followers")
    ck("follow sent and count updated", any(c[0] == "POST" and c[1] == "/b/ada-shop/follow" for c in calls) and pg.get_by_role("button", name="Following").count() == 1)
    pg.get_by_role("button", name="Following").click(); pg.wait_for_selector("text=2 followers")
    pg.get_by_role("button", name="Request work").click(); pg.get_by_label("What do you need done?").fill("Fix my kitchen sink"); pg.get_by_label("Day you would like it (optional)").fill("2027-01-05")
    pg.get_by_role("button", name="Send request").click(); pg.wait_for_selector("text=Sent to Ada Shop")
    ck("booking day sent with the request", json.loads([c for c in calls if c[1] == "/b/ada-shop/requests" and c[0] == "POST"][-1][2]) == {"text": "Fix my kitchen sink", "when": "2027-01-05"})
    pg.goto("http://localhost:3100/business/ada-shop"); pg.wait_for_selector("text=News for your followers")
    ck("owner inbox shows the wanted day", pg.get_by_text("Wanted 2026-12-30").count() == 1)
    pg.get_by_label("Post an announcement").fill("Open late on Friday"); pg.get_by_role("button", name="Post and notify followers").click(); pg.wait_for_selector("text=3 followers told")
    ck("announcement posted", json.loads([c for c in calls if c[1] == "/businesses/ada-shop/announcements" and c[0] == "POST"][-1][2]) == {"text": "Open late on Friday"})
    pg.goto("http://localhost:3100/business/ada-shop/docs"); pg.wait_for_selector("text=Quotes and invoices")
    pg.get_by_role("button", name="New quote").click(); pg.get_by_label("Customer name").fill("Bola Eze")
    pg.get_by_label("For a request on Officials (optional, so the customer sees it)").select_option("r1")
    pg.get_by_label("Item 1").fill("Pipe"); pg.get_by_label("Quantity").fill("3"); pg.get_by_label("Price each (NGN)").fill("1500.5"); pg.get_by_label("VAT percent (0 if none)").fill("7.5")
    pg.get_by_role("button", name="Save draft").click(); pg.wait_for_selector("text=QUO-0001")
    body = json.loads([c for c in calls if c[1] == "/businesses/ada-shop/docs" and c[0] == "POST"][-1][2])
    ck("quote posted with items, vat and linked request", body["kind"] == "quote" and body["request"] == "r1" and body["items"] == [{"desc": "Pipe", "qty": 3.0, "price": 1500.5}] and body["vat"] == 7.5)
    with pg.expect_download() as d: pg.get_by_role("button", name="Download PDF").click()
    f = os.path.join(tempfile.mkdtemp(), "q.pdf"); d.value.save_as(f); t = text(f); subprocess.run(["pdftoppm", "-r", "60", "-png", "-f", "1", "-l", "1", f, "/tmp/claude-0/s/009939970253/scratchpad/quote"])
    ck("PDF named by number and carries seller, customer, amounts", d.value.suggested_filename == "QUO-0001.pdf" and "QUOTATION" in t and "Ada Shop" in t and "Bola Eze" in t and "NGN 4,839.11" in t and "VAT (7.5%)" in t and "Valid 14 days" in t)
    pg.get_by_role("button", name="Mark as sent").click(); pg.wait_for_selector("text=Sent")
    ck("status change sent", json.loads([c for c in calls if c[1].endswith("/q1/status")][-1][2]) == {"status": "sent"})
    pg.goto("http://localhost:3100/requests"); pg.wait_for_selector("text=QUO-0009")
    ck("customer sees the sent quote and the wanted day", pg.get_by_text("Accept quote").count() == 1 and pg.get_by_text("Wanted 2026-12-30").count() == 1)
    pg.get_by_role("button", name="Accept quote").click(); pg.get_by_role("button", name="Accept quote").wait_for(state="detached")
    ck("accept sent", json.loads([c for c in calls if c[1] == "/docs/q9/respond"][-1][2]) == {"accept": True} and pg.get_by_role("button", name="Accept quote").count() == 0)
    ck("no page errors", errs == [] or print(errs) is None and False)
    b.close()
