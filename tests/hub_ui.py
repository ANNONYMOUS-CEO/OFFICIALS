"""Browser test: company hub - announcements/memos with read receipts, channels, meetings and minutes (API mocked)."""
import json, sys, subprocess, tempfile, os
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
CID = "d" * 24
post = {"id": "p1", "kind": "memo", "title": "Works safety rules", "body": "Wear boots on site.", "department": "Works", "requires_ack": True, "by": "Ada Obi", "created": "2026-12-17T08:00:00+00:00", "read": False, "read_count": 1, "audience": 3, "unread_names": ["Bola Eze", "Fay Ade"]}
S = {"posts": [post], "msgs": [{"id": "m1", "text": "Good morning", "at": "2026-12-17T08:00:00+00:00", "username": "fay", "name": "Fay Ade", "mine": False}], "meets": [{"id": "t1", "title": "Weekly standup", "start": "2027-01-04T09:30", "minutes_long": 30, "place": "Boardroom", "link": "https://meet.example.com/x", "agenda": "Updates", "everyone": True, "invitees": [], "by": "Ada Obi", "mine": True,
        "status": "scheduled", "rsvp": {}, "my_rsvp": None, "minutes": None, "can_edit": True}]}
calls = []
def route(r):
    q = r.request; P = unquote(urlparse(q.url).path)
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, q.post_data))
    def out(b): r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(b))
    B = f"/companies/{CID}"
    if P == B + "/staff": return out({"items": [{"username": "ada", "name": "Ada Obi"}, {"username": "bola", "name": "Bola Eze"}], "can_edit": True, "company": "Acme Works Ltd"})
    if P == "/brand/company:" + CID: return out({"name": "Acme Works Ltd", "primary": "#0f6b56", "secondary": "#c99a2e", "font": "DM Sans", "logo": None, "address": "1 Wuse"})
    if P == B + "/profile": return out({"name": "Acme Works Ltd"})
    if P == B + "/posts" and q.method == "GET": return out(S["posts"])
    if P == B + "/posts": return out({"id": "p2", "told": 3})
    if P == B + "/posts/p1/read": S["posts"][0]["read"] = True; return out({"ok": True})
    if P == B + "/channels" and q.method == "GET": return out([{"id": "c1", "name": "general", "topic": ""}])
    if P == B + "/channels/c1/messages" and q.method == "GET": return out(S["msgs"])
    if P == B + "/channels/c1/messages": S["msgs"].append({"id": "m2", "text": json.loads(q.post_data)["text"], "at": "2026-12-17T09:00:00+00:00", "username": "ada", "name": "Ada Obi", "mine": True}); return out({"id": "m2"})
    if P == B + "/meetings" and q.method == "GET": return out(S["meets"])
    if P == B + "/meetings": return out({"id": "t2"})
    if P == B + "/meetings/t1/rsvp": S["meets"][0]["my_rsvp"] = json.loads(q.post_data)["answer"]; return out({"ok": True})
    if P == B + "/meetings/t1/minutes":
        d = json.loads(q.post_data); S["meets"][0].update(status="held", minutes={"text": d["text"], "actions": d["actions"], "at": "x", "by": "ada"}); return out({"ok": True})
    if P == "/me": return out({"username": "ada", "photo": None, "account_type": "company", "profile": {"full_name": "Ada"}, "email_verified": True, "verification_required": False})
    if P == "/spaces": return out({"spaces": [], "default": "personal"})
    if P == "/notifications/count": return out({"notifications": 0, "messages": 0})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 900}, accept_downloads=True); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto(f"http://localhost:3100/company/{CID}/hub"); pg.wait_for_selector("text=Works safety rules")
    ck("manager sees receipts and who has not read", pg.get_by_text("Read by 1 of 3. Not yet: Bola Eze, Fay Ade").count() == 1)
    pg.get_by_role("button", name="I have read this").click(); pg.wait_for_selector("text=Read", state="attached")
    ck("read confirmation sent", any(c[1].endswith("/posts/p1/read") for c in calls))
    with pg.expect_download() as d: pg.get_by_role("button", name="Download PDF").click()
    f = os.path.join(tempfile.mkdtemp(), "m.pdf"); d.value.save_as(f); t = subprocess.run(["pdftotext", "-layout", f, "-"], capture_output=True, text=True).stdout
    ck("memo PDF on letterhead", d.value.suggested_filename == "works-safety-rules.pdf" and "MEMO" in t and "Acme Works Ltd" in t and "Wear boots on site." in t and "Works department" in t)
    pg.get_by_role("button", name="New memo").click(); pg.get_by_label("Title").fill("New dress code"); pg.get_by_label("Message", exact=True).fill("Smart casual"); pg.get_by_role("button", name="Send to staff").click(); pg.wait_for_timeout(400)
    body = json.loads([c for c in calls if c[0] == "POST" and c[1].endswith("/posts")][-1][2])
    ck("memo posted with kind and read-confirmation", body == {"kind": "memo", "title": "New dress code", "body": "Smart casual", "department": None, "requires_ack": True, "to_members": False, "to_partners": False})
    pg.get_by_role("tab", name="Channels").click(); pg.wait_for_selector("text=Good morning")
    pg.get_by_label("Message", exact=True).fill("Hello team"); pg.get_by_role("button", name="Send", exact=True).click(); pg.wait_for_selector("text=Hello team")
    ck("chat message sent and shown", True)
    pg.get_by_role("tab", name="Meetings").click(); pg.wait_for_selector("text=Weekly standup")
    pg.get_by_role("button", name="I will come").click(); pg.wait_for_timeout(400)
    ck("rsvp sent", json.loads([c for c in calls if c[1].endswith("/rsvp")][-1][2]) == {"answer": "yes"})
    pg.get_by_role("button", name="Schedule a meeting").click(); pg.get_by_label("Title").fill("Site visit"); pg.get_by_label("Date and time").fill("2027-02-01T10:00")
    pg.get_by_role("button", name="Save and invite").click(); pg.wait_for_timeout(400)
    mb = json.loads([c for c in calls if c[0] == "POST" and c[1].endswith("/meetings")][-1][2])
    ck("meeting scheduled for everyone", mb["title"] == "Site visit" and mb["start"] == "2027-02-01T10:00" and mb["invitees"] == [])
    pg.get_by_role("button", name="Write minutes").click(); pg.get_by_label("What was discussed and decided").fill("We agreed to start Monday.")
    pg.get_by_label("Action 1").fill("Order boots"); pg.get_by_label("Owner 1").fill("Bola"); pg.get_by_role("button", name="Save minutes").click(); pg.wait_for_selector("text=Held")
    ck("minutes saved with action items", json.loads([c for c in calls if c[1].endswith("/minutes")][-1][2]) == {"text": "We agreed to start Monday.", "actions": [{"text": "Order boots", "owner": "Bola"}]})
    with pg.expect_download() as d2: pg.get_by_role("button", name="Download minutes PDF").click()
    f2 = os.path.join(tempfile.mkdtemp(), "mi.pdf"); d2.value.save_as(f2); t2 = subprocess.run(["pdftotext", "-layout", f2, "-"], capture_output=True, text=True).stdout
    ck("minutes PDF has actions", "MINUTES OF MEETING" in t2 and "Order boots" in t2 and "(Bola)" in t2)
    ck("no page errors", errs == [] or print(errs) is None and False)
    b.close()
