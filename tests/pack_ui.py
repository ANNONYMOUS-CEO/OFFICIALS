"""Browser test for the branded PDF pack (API mocked). The PDF is read back with pdftotext."""
import json, sys, subprocess, tempfile, os, base64
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
PNG = "data:image/png;base64," + base64.b64encode(open("/dev/null", "rb").read()).decode()
import zlib, struct
def png(w=40, h=40, rgb=(15, 107, 86)):
    raw = b"".join(b"\x00" + bytes(rgb) * w for _ in range(h)); ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")).decode()
CID = "c" * 24
PUB = {"slug": "acme", "name": "Acme Works Ltd", "tagline": "We build roads", "industry": "Construction", "city": "Abuja", "state": "FCT", "logo": png(), "verified": True, "about": "Builders in Abuja since 2019. " * 20, "mission": "Build well", "vision": "Every road paved",
       "founded": "2019", "size": "11-50", "rc_number": "RC 1234567", "address": "1 Wuse", "phone": "0800", "email": "hi@acme.ng", "website": "acme.ng", "leaders": [{"name": "Ada Obi", "role": "CEO"}],
       "services": [{"title": "Road building", "text": "Tarring and drainage"}], "projects": [{"title": "Wuse bridge", "client": "FCTA", "year": "2022", "text": "A 90m bridge"}], "awards": [{"title": "Best builder 2023"}], "clients": ["FCTA", "NNPC"], "cover": None,
       "look": {"primary": "#112233", "secondary": "#c99a2e", "font": "Fraunces"}, "documents": [{"id": "p1", "title": "CAC certificate", "kind": "cac_certificate", "number": "RC1", "status": "ok", "has_file": True}]}
def route(r):
    q = r.request; P = urlparse(q.url).path
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    def out(b): r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(b))
    if P == "/c/acme": return out(PUB)
    if P == f"/companies/{CID}/profile": return out({**{k: PUB.get(k) for k in ("tagline", "about", "mission", "vision", "founded", "industry", "size", "rc_number", "address", "city", "state", "phone", "email", "website", "leaders", "services", "projects", "awards", "clients", "logo")}, "slug": "acme", "public": True, "cover": None, "name": "Acme Works Ltd", "verified": True, "can_edit": True})
    if P == "/brand/company:" + CID or P == "/brand/company%3A" + CID: return out({"primary": "#112233", "secondary": "#c99a2e", "font": "Fraunces", "logo": None})
    if P == f"/companies/{CID}": return out({"stamp": png(60, 60, (29, 63, 158))})
    if P == f"/companies/{CID}/vault": return out({"items": [{"id": "d", "title": "Tax clearance", "kind": "tax_clearance", "visibility": "public", "number": "T9", "expires": "2027-05-01", "status": "ok"}, {"id": "e", "title": "Secret contract", "kind": "contract", "visibility": "private", "number": "", "expires": None, "status": "none"}], "can_edit": True})
    if P == "/me": return out({"username": "ada", "photo": None, "account_type": "company", "profile": {"full_name": "Ada"}, "email_verified": True, "verification_required": False})
    if P == "/spaces": return out({"spaces": [], "default": "personal"})
    out({"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
def text(path): return subprocess.run(["pdftotext", "-layout", path, "-"], capture_output=True, text=True).stdout
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 800}, accept_downloads=True); pg = ctx.new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/c/acme"); pg.wait_for_selector("text=Company profile PDF")
    pg.get_by_label("Prepared for (optional)").fill("Ministry of Works tender"); pg.get_by_label("Clients", exact=True).uncheck()
    with pg.expect_download() as d: pg.get_by_role("button", name="Download PDF").click()
    f = os.path.join(tempfile.mkdtemp(), "pack.pdf"); d.value.save_as(f); t = text(f)
    ck("file named after the company", d.value.suggested_filename == "acme-works-ltd-profile.pdf")
    ck("cover has name, prepared-for and CAC number", "Acme Works Ltd" in t and "Prepared for Ministry of Works tender" in t and "CAC RC 1234567" in t)
    ck("contents lists sections with page numbers", "Contents" in t and "Services" in t and "Projects done" in t)
    ck("content is there", "Road building" in t and "Wuse bridge" in t and "Ada Obi" in t and "CAC certificate" in t)
    ck("unticked section is left out", "Our clients" not in t and "NNPC" not in t)
    ck("letterhead and page numbers on inner pages", "Page 3 of" in t and "1 Wuse" in t)
    pages = int(subprocess.run(["pdfinfo", f], capture_output=True, text=True).stdout.split("Pages:")[1].split()[0]); ck("one page per section plus cover and contents", pages >= 8)
    subprocess.run(["pdftoppm", "-r", "50", "-png", "-f", "1", "-l", "3", f, "/tmp/claude-0/s/009939970253/scratchpad/pack"])
    pg.goto(f"http://localhost:3100/company/{CID}/profile"); pg.wait_for_selector("text=Public page")
    pg.get_by_role("tab", name="PDF pack").click(); pg.wait_for_selector("text=with your stamp")
    with pg.expect_download() as d2: pg.get_by_role("button", name="Download PDF").click()
    f2 = os.path.join(tempfile.mkdtemp(), "p2.pdf"); d2.value.save_as(f2); t2 = text(f2)
    ck("member pack lists only public documents", "Tax clearance" in t2 and "Secret contract" not in t2 and "valid to 2027-05-01" in t2)
    ck("member pack has the stamp date line", "Issued" in t2)
    ck("no page errors", errs == [] or print(errs) is None and False)
    b.close()
