"""Browser test: portfolio editor, public portfolio, personal vault (API mocked)."""
import json, sys, base64, zlib, struct
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
def png(w=60, h=40):
    raw = b"".join(b"\x00" + bytes((15, 107, 86)) * w for _ in range(h)); ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")
S = {"port": [], "vault": [{"id": "v1", "title": "Driver licence", "kind": "licence", "issued": None, "expires": "2026-12-29", "status": "soon", "days_left": 12, "has_file": True}]}
calls = []
def route(r):
    q = r.request; P = unquote(urlparse(q.url).path)
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, q.post_data))
    def out(b): r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(b))
    if P == "/me/portfolio" and q.method == "GET": return out(S["port"])
    if P == "/me/portfolio": b = json.loads(q.post_data); S["port"].insert(0, {"id": "p1", "title": b["title"], "text": b["text"], "year": b["year"], "link": b["link"], "images": b["images"], "public": b["public"]}); return out({"id": "p1"})
    if P == "/u/ada/portfolio": return out([{"id": "p1", "title": "Shop website", "text": "Built for a client", "year": "2024", "link": "https://shop.example.com", "images": []}])
    if P == "/u/ada": return out({"username": "ada", "profile": {"full_name": "Ada Obi", "headline": "Designer"}, "photo": None, "verified": False})
    if P == "/me/vault" and q.method == "GET": return out(S["vault"])
    if P == "/me/vault": b = json.loads(q.post_data); S["vault"].append({"id": "v2", "title": b["title"], "kind": b["kind"], "issued": b["issued"], "expires": b["expires"], "status": "ok", "days_left": 900, "has_file": bool(b["file"])}); return out({"id": "v2"})
    if P == "/me/vault/v1" and q.method == "DELETE": S["vault"].pop(0); return out({"ok": True})
    if P == "/me": return out({"username": "ada", "photo": None, "account_type": "individual", "profile": {"full_name": "Ada"}, "email_verified": True, "verification_required": False})
    if P == "/spaces": return out({"spaces": [], "default": "personal"})
    if P == "/notifications/count": return out({"notifications": 0, "messages": 0})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 900}); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/portfolio"); pg.wait_for_selector("text=My portfolio")
    pg.get_by_role("button", name="Add a piece").click(); pg.get_by_label("Title").fill("Shop website"); pg.get_by_label("About this work").fill("Built for a client"); pg.get_by_label("Year").fill("2024")
    pg.get_by_label("Link (https, optional)").fill("https://shop.example.com")
    pg.set_input_files("input[type=file]", files=[{"name": "a.png", "mimeType": "image/png", "buffer": png()}]); pg.wait_for_selector("img[alt='Picture 1']")
    pg.get_by_role("button", name="Save", exact=True).click(); pg.wait_for_selector("text=Shop website")
    body = json.loads([c for c in calls if c[0] == "POST" and c[1] == "/me/portfolio"][-1][2])
    ck("piece saved with a shrunken picture and public by default", body["title"] == "Shop website" and body["year"] == "2024" and len(body["images"]) == 1 and body["images"][0].startswith("data:image/jpeg") and body["public"] is True)
    pg.goto("http://localhost:3100/u/ada"); pg.wait_for_selector(".ptabs"); pg.get_by_role("tab",name="Portfolio (1)").click(); pg.wait_for_selector("text=Shop website")
    ck("public page shows the portfolio with a safe link", pg.get_by_text("Shop website").count() == 1 and pg.get_by_role("link", name="View the work").get_attribute("rel") == "noreferrer nofollow")
    pg.goto("http://localhost:3100/vault"); pg.wait_for_selector("text=Needs attention")
    ck("vault warns about the expiring licence", pg.get_by_text("expires in 12 days").count() == 1)
    pg.get_by_role("button", name="Add document").click(); pg.get_by_label("Title").fill("BSc certificate")
    pg.set_input_files("input[type=file]", files=[{"name": "c.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4 test"}]); pg.wait_for_selector("text=File ready")
    pg.get_by_role("button", name="Save document").click(); pg.wait_for_selector("text=BSc certificate")
    vb = json.loads([c for c in calls if c[0] == "POST" and c[1] == "/me/vault"][-1][2])
    ck("document saved with pdf and no dates", vb["kind"] == "certificate" and vb["file"].startswith("data:application/pdf;base64,") and vb["expires"] is None)
    pg.once("dialog", lambda d: d.accept()); pg.locator(".card", has_text="Driver licence").get_by_role("button", name="Delete").click(); pg.wait_for_timeout(400)
    ck("delete sent", any(c[0] == "DELETE" and c[1] == "/me/vault/v1" for c in calls))
    ck("no page errors", errs == [] or print(errs) is None and False)
    b.close()
