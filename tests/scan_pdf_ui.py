import re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
with sync_playwright() as p:
    br=p.chromium.launch(); pg=br.new_context(viewport={"width":412,"height":900},accept_downloads=True).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",lambda r: r.fulfill(status=204,headers=H) if r.request.method=="OPTIONS" else r.fulfill(status=200,headers=H,content_type="application/json",body="{}"))
    pg.goto("http://localhost:3100/studio/scan?tab=docs"); pg.get_by_label("Pick pictures or a PDF").set_input_files(["/tmp/typed.jpg"]); pg.wait_for_selector('img[alt^="Page 1 of 1"]',timeout=30000)
    with pg.expect_download() as d0: pg.get_by_role("button",name="⬇ Download PDF").first.click()
    d0.value.save_as("/tmp/plain.pdf")
    pg.get_by_label("Password for the PDF").fill("secret123")
    with pg.expect_download() as d1: pg.get_by_role("button",name="⬇ Download PDF").first.click()
    d1.value.save_as("/tmp/locked.pdf"); raw=open("/tmp/locked.pdf","rb").read()
    ck("plain PDF has no lock", b"/Encrypt" not in open("/tmp/plain.pdf","rb").read())
    ck("password PDF is locked", b"/Encrypt" in raw)
    pg.get_by_label("Password for the PDF").fill("")
    pg.get_by_label(re.compile("Make the PDF searchable")).check()
    with pg.expect_download(timeout=120000) as d2: pg.get_by_role("button",name="⬇ Download PDF").first.click()
    d2.value.save_as("/tmp/search.pdf")
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED",errs)
