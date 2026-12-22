import json, base64, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
L="data:image/png;base64,"+base64.b64encode(open("/tmp/logo.png","rb").read()).decode()
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('officials_keepers', JSON.stringify({signature:{src:%r}}))"%L); pg.reload(); pg.wait_for_timeout(800)
    pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(500)
    pg.get_by_role("button",name="Open attach to your document").click(); pg.get_by_role("button",name="Open Use just this time").click()
    pg.get_by_role("button",name="Add a stamp for this time").click(); d=pg.get_by_role("dialog",name="Where is the stamp from?")
    with pg.expect_file_chooser() as fc: d.get_by_role("button",name="From my device files or gallery").click()
    fc.value.set_files("/tmp/stamp.png"); pg.wait_for_timeout(3500)
    ck("temporary stamp is on the page, not saved", pg.locator(".paper .lay").count()==1 and "stamp" not in pg.evaluate("localStorage.getItem('officials_keepers')"))
    pg.get_by_role("button",name="Open My main ones").click()
    ck("main signature listed", pg.get_by_label("Use my signature").count()==1)
    pg.get_by_role("button",name="Attach my logo").click(); d=pg.get_by_role("dialog",name="Where is the logo from?")
    with pg.expect_file_chooser() as fc: d.get_by_role("button",name="From my device files or gallery").click()
    fc.value.set_files("/tmp/logo.png"); pg.wait_for_timeout(3500)
    ck("logo saved as my main one and used", "logo" in pg.evaluate("localStorage.getItem('officials_keepers')") and pg.locator(".paper .lay").count()==2)
    pg.get_by_role("button",name="Forget my logo").click(); pg.wait_for_timeout(400)
    ck("forget removes it", "logo" not in pg.evaluate("localStorage.getItem('officials_keepers')"))
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED", errs)
