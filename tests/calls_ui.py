"""Browser test: a real WebRTC call between two browser pages (fake microphone/camera), signalling through a mocked API."""
import json, sys, time
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
ST = {"call": None}  # one call at a time: {id, kind, status, offer, answer, ice_caller, ice_callee, caller, callee}
def mk(me):
    def route(r):
        q = r.request; P = unquote(urlparse(q.url).path)
        if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
        def out(b): r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(b))
        body = json.loads(q.post_data) if q.post_data else {}; c = ST["call"]
        if P == "/calls/config": return out({"ice_servers": [], "relay": False})
        if P == "/conversations/c1/call": ST["call"] = {"id": "k1", "kind": body["kind"], "status": "ringing", "offer": body["sdp"], "answer": None, "ice_caller": [], "ice_callee": [], "caller": me}; return out({"id": "k1"})
        if P == "/calls/incoming":
            return out({"call": {"id": "k1", "conv": "c1", "kind": c["kind"], "from": "Ada Obi"}} if c and c["status"] == "ringing" and c["caller"] != me else {"call": None})
        if P == "/calls/k1" and q.method == "GET":
            mine = c["caller"] == me; theirs = c["ice_callee" if mine else "ice_caller"]; n = int(q.url.split("ice=")[1] or 0) if "ice=" in q.url else 0
            return out({"status": c["status"], "kind": c["kind"], "caller": mine, "conv": "c1", "offer": None if mine else c["offer"], "answer": c["answer"] if mine else None, "ice": theirs[n:], "ice_next": len(theirs)})
        if P == "/calls/k1/answer": c["answer"] = body["sdp"]; c["status"] = "active"; return out({"ok": True})
        if P == "/calls/k1/ice": c["ice_caller" if c["caller"] == me else "ice_callee"].append(body["candidate"]); return out({"ok": True})
        if P == "/calls/k1/decline": c["status"] = "declined"; return out({"ok": True})
        if P == "/calls/k1/end": c["status"] = "cancelled" if c["status"] == "ringing" else "ended"; return out({"ok": True})
        if P == "/conversations/c1": return out({"title": "Ada Obi" if me == "b" else "Bola", "blocked": False, "i_blocked": False, "messages": []})
        if P == "/me": return out({"username": me, "photo": None, "account_type": "individual", "profile": {"full_name": me}, "email_verified": True, "verification_required": False})
        if P == "/spaces": return out({"spaces": [], "default": "personal"})
        if P == "/notifications/count": return out({"notifications": 0, "messages": 0})
        out({"ok": True})
    return route
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
def page(ctx, me):
    pg = ctx.new_page(); pg.route("http://localhost:8000/**", mk(me)); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')"); return pg
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
    mkctx = lambda: b.new_context(permissions=["microphone", "camera"]); A = page(mkctx(), "a"); B = page(mkctx(), "b")
    A.goto("http://localhost:3100/messages/c1"); A.get_by_role("button", name="Video call").wait_for()
    B.goto("http://localhost:3100/messages/c1"); B.wait_for_timeout(500)
    A.get_by_role("button", name="Video call").click(); A.wait_for_selector("text=Calling…")
    ck("caller sees Calling", A.get_by_role("dialog").count() == 1)
    B.wait_for_selector("text=Incoming video call", timeout=9000)
    ck("callee sees the incoming call with the callers name", B.get_by_text("Ada Obi").count() >= 1)
    B.get_by_role("button", name="Answer").click()
    A.wait_for_function("document.querySelector('[data-testid=call-status]') && /^\\d+:\\d\\d$/.test(document.querySelector('[data-testid=call-status]').textContent)", timeout=15000)
    B.wait_for_function("document.querySelector('[data-testid=call-status]') && /^\\d+:\\d\\d$/.test(document.querySelector('[data-testid=call-status]').textContent)", timeout=15000)
    ck("both sides connected (real peer connection)", True)
    ok_media = lambda pg: pg.evaluate("(()=>{const v=document.querySelectorAll('video')[0];return !!v.srcObject && v.srcObject.getTracks().length>0})()")
    ck("remote media is attached on both sides", ok_media(A) and ok_media(B))
    A.get_by_role("button", name="Mute").click(); ck("mute toggles", A.get_by_role("button", name="Unmute").count() == 1)
    A.get_by_role("button", name="Camera off").click(); ck("camera toggles", A.get_by_role("button", name="Camera on").count() == 1)
    B.get_by_role("button", name="End call").click()
    A.wait_for_selector("text=Call ended", timeout=9000); ck("other side is told the call ended and the screen closes", A.get_by_role("dialog").count() == 0 and B.get_by_role("dialog").count() == 0)
    ck("server marked it ended", ST["call"]["status"] == "ended")
    # decline
    ST["call"] = None; A.get_by_role("button", name="Voice call").click(); B.wait_for_selector("text=Incoming voice call", timeout=9000)
    B.get_by_role("button", name="Decline").click(); A.wait_for_selector("text=Call declined", timeout=9000)
    ck("decline reaches the caller", ST["call"]["status"] == "declined" and A.get_by_role("dialog").count() == 0)
    # caller cancels while ringing
    ST["call"] = None; A.get_by_role("button", name="Voice call").click(); B.wait_for_selector("text=Incoming voice call", timeout=9000)
    A.get_by_role("button", name="End call").click(); B.wait_for_selector("role=dialog", state="detached", timeout=9000)
    ck("cancelling clears the ringing screen on the other side", ST["call"]["status"] == "cancelled")
    print(A.errs, B.errs); ck("no page errors", not A.errs and not B.errs)
    b.close()
