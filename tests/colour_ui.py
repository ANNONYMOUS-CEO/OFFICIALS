import json, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept("Ada hand"))
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(500)
    pg.get_by_role("button",name="Insert table").click(); dlg=pg.get_by_role("dialog",name="Make a table"); dlg.get_by_label("Plain data").fill("Name, Amount\nAda, 100"); dlg.get_by_role("button",name="Make the table").click()
    dlg.get_by_role("button",name="Put the table in my document").click(); pg.wait_for_timeout(1200)
    pg.get_by_role("button",name="Open attach to your document").click()
    pg.get_by_role("button",name="Open Saved from my documents").click(); pg.wait_for_timeout(400)
    ck("inserted table is saved in the fourth section", pg.get_by_role("button",name=re.compile("^Insert the saved table")).count()==1)
    pg.get_by_role("button",name=re.compile("Show the colours for")).first.click()
    ck("table can be made plain", pg.get_by_role("button",name="Make it a plain table (no colour)").count()==1)
    pg.get_by_role("button",name="Make it a plain table (no colour)").click(); pg.wait_for_timeout(500)
    # a stamp for this time, then colour it
    pg.get_by_role("button",name="Open Use just this time").click(); pg.get_by_role("button",name="Add a stamp for this time").click(); d=pg.get_by_role("dialog",name="Where is the stamp from?")
    with pg.expect_file_chooser() as fc: d.get_by_role("button",name="From my device files or gallery").click()
    fc.value.set_files("/tmp/stamp.png"); pg.wait_for_timeout(3500)
    before=pg.locator(".paper .lay[data-kind=stamp] img").first.get_attribute("src")
    pg.get_by_role("button",name=re.compile("Show the colours for Temporary stamp")).click(); pg.get_by_role("button",name="Colour it Red").click(); pg.wait_for_timeout(700)
    after=pg.locator(".paper .lay[data-kind=stamp] img").first.get_attribute("src")
    ck("colouring changes the picture", before!=after)
    pg.get_by_role("button",name="Its own colours").click(); pg.wait_for_timeout(600)
    ck("own colours brings it back", pg.locator(".paper .lay[data-kind=stamp] img").first.get_attribute("src")==before)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED", errs)
