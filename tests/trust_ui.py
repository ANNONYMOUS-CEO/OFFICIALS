import re
"""Browser test for verified badges, work requests and the admin queue (API mocked)."""
import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
BIZ = {"slug": "ada-shop", "name": "Ada Shop", "category": "Plumber", "description": "Pipes", "city": "Abuja", "state": "FCT", "address": "", "phone": "", "whatsapp": "", "email": None,
       "website": None, "instagram": "", "facebook": "", "tiktok": "", "x": "", "logo": None, "items": [], "verified": True, "jobs_done": 3, "lat": None, "lng": None}
state = {"reqs": [{"id": "r1", "text": "Fix my sink", "status": "pending", "at": "2026-12-17T08:00:00+00:00", "customer": "chi"}], "trust": [], "admin": [
    {"id": "t1", "kind": "c", "name": "Acme Ltd", "by": "ada", "rc_number": "RC 1234567", "note": "", "document": "https://img.example/c.jpg", "at": "2026-12-17T08:00:00+00:00"}]}
calls = []
def route(r):
    q = r.request; u = urlparse(q.url)
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, u.path, q.post_data))
    def out(b, s=200): r.fulfill(status=s, headers=H, content_type="application/json", body=json.dumps(b))
    P = u.path
    if P == "/b/ada-shop": return out(BIZ)
    if P == "/b/ada-shop/reviews": return out({"average": 4.5, "count": 2, "items": [
        {"id": "a", "rating": 5, "text": "Great", "at": "2026-12-17T08:00:00+00:00", "edited": False, "verified_job": True, "name": "Chi", "mine": False},
        {"id": "b", "rating": 3, "text": "Ok", "at": "2026-12-16T08:00:00+00:00", "edited": False, "verified_job": False, "name": "Bola", "mine": False}], "mine": None, "next": None})
    if P == "/b/ada-shop/requests" and q.method == "POST": return out({"id": "r9"})
    if P == "/businesses/ada-shop/requests": return out(state["reqs"])
    if P.startswith("/requests/") and P.endswith("/status"):
        st = json.loads(q.post_data)["status"]; state["reqs"][0]["status"] = st if P == "/requests/r1/status" else state["reqs"][0]["status"]; return out({"ok": True})
    if P == "/requests/mine": return out([{"id": "r2", "slug": "ada-shop", "business": "Ada Shop", "text": "Fix tap", "status": "done", "at": "2026-12-17T08:00:00+00:00"}])
    if P == "/trust/mine": return out(state["trust"])
    if P == "/trust/requests":
        state["trust"] = [{"id": "x", "kind": "b", "ref": "ada-shop", "status": "pending", "note": "", "at": "2026-12-17T09:00:00+00:00"}]; return out({"id": "x"})
    if P == "/admin/trust": return out(state["admin"])
    if P == "/admin/trust/decide": state["admin"] = []; return out({"ok": True})
    if P == "/admin/reports": return out([])
    if P == "/businesses/mine": return out([{"slug": "ada-shop", "name": "Ada Shop", "verified": False}])
    if P == "/jobs": return out([{"id": "j1", "title": "Cleaner", "description": "Clean", "status": "open", "company_name": "Acme Ltd", "company_verified": True, "city": "Abuja", "state": "FCT", "type": "gig", "pay": "1", "created": "2026-12-17T08:00:00+00:00"}])
    if P in ("/feed","/discover"): return out({"items": [{"kind": "business", "id": "ada-shop", "title": "Ada Shop", "subtitle": "Plumber", "text": "Pipes", "place": "Abuja", "image": None, "likes": 0, "views": 1, "liked": False, "saved": False, "distance_km": None, "posted": "2026-12-17T08:00:00+00:00", "verified": True},
                                          {"kind": "person", "id": "bola", "title": "Bola", "subtitle": "Welder", "text": "x", "place": "", "image": None, "likes": 0, "views": 1, "liked": False, "saved": False, "distance_km": None, "posted": "2026-12-17T08:00:00+00:00", "verified": False}], "total": 2, "next": None})
    if P == "/me": return out({"username": "ada", "photo": None, "account_type": "individual", "profile": {"full_name": "Ada"}, "email_verified": True, "verification_required": False, "verified": False})
    if P == "/spaces": return out({"spaces": [], "default": "personal"})
    if P == "/notifications/count": return out({"notifications": 0, "messages": 0})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 420, "height": 900}); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/"); pg.wait_for_selector(".fcard, .cvc.business")
    ck("feed shows badge only on the verified card", pg.locator(".fcard, .cvc.business", has_text="Ada Shop").get_by_text("Verified").count() == 1 and pg.locator(".fcard, .cvc.business", has_text="Bola").get_by_text("Verified").count() == 0)
    pg.goto("http://localhost:3100/jobs"); pg.wait_for_selector("text=Cleaner")
    ck("job list shows verified company", pg.get_by_text("Verified").count() == 1)
    pg.goto("http://localhost:3100/b/ada-shop"); pg.wait_for_selector("h1")
    ck("business page badge and jobs done", pg.locator("h1").get_by_text("Verified").count() == 1 and pg.get_by_text("3 jobs done through Officials").count() == 1)
    pg.get_by_role("tab", name=re.compile("Reviews")).click(); pg.wait_for_selector("text=Great")
    ck("review marked verified job only where true", pg.get_by_text("Verified job").count() == 1)
    pg.get_by_role("button", name="Request work").click()
    pg.get_by_label("What do you need done?").fill("Fix my kitchen sink")
    pg.get_by_role("button", name="Send request").click(); pg.wait_for_selector("text=Sent to Ada Shop")
    ck("request posted with text", json.loads([c for c in calls if c[1] == "/b/ada-shop/requests" and c[0] == "POST"][-1][2]) == {"text": "Fix my kitchen sink", "when": None})
    pg.goto("http://localhost:3100/requests"); pg.wait_for_selector("text=My requests")
    ck("my requests lists the done job with review link", pg.get_by_role("link", name="Leave a review").count() == 1)
    pg.goto("http://localhost:3100/business/ada-shop"); pg.wait_for_selector("text=Work requests")
    ck("owner inbox shows customer and actions", pg.get_by_text("Fix my sink").count() == 1 and pg.get_by_role("button", name="Accept").count() == 1)
    pg.get_by_role("button", name="Accept").click(); pg.wait_for_selector("button:has-text('Mark as done')")
    ck("accepting moves to mark as done", True)
    BIZ["verified"] = False; pg.reload(); pg.wait_for_selector("text=Get verified")
    pg.get_by_label("Anything else we should know").fill("Registered business")
    pg.get_by_role("button", name="Send for review").click(); pg.wait_for_selector("text=waiting for review")
    ck("verification request posted", json.loads([c for c in calls if c[1] == "/trust/requests"][-1][2])["kind"] == "b")
    pg.goto("http://localhost:3100/admin"); pg.wait_for_selector("text=Verification requests")
    ck("admin sees request with CAC number", pg.get_by_text("RC 1234567").count() == 1 and pg.get_by_text("Acme Ltd").count() == 1)
    pg.get_by_role("button", name="Approve").click(); pg.wait_for_selector("text=No requests waiting")
    ck("approve sends id and approve flag", json.loads([c for c in calls if c[1] == "/admin/trust/decide"][-1][2]) == {"id": "t1", "approve": True, "note": ""})
    b.close()
print("TRUST UI OK")
