import json, base64, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
S="data:image/png;base64,"+base64.b64encode(open("/tmp/stamp.png","rb").read()).decode()
L="data:image/png;base64,"+base64.b64encode(open("/tmp/logo.png","rb").read()).decode()
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('officials_keepers', JSON.stringify({signature:{src:%r},stamp:{src:%r}}))"%(L,S)); pg.reload(); pg.wait_for_timeout(800)
    pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(500)
    ck("attach section starts closed", pg.get_by_role("button",name="Open attach to your document").count()==1 and pg.get_by_role("button",name="Open My main ones").count()==0)
    pg.get_by_role("button",name="Open attach to your document").click()
    ck("three sections, all closed", all(pg.get_by_role("button",name=f"Open {t}").count()==1 for t in ["Use just this time","My main ones","Saved under a name"]))
    pg.get_by_role("button",name="Open Saved under a name").click()
    ck("nobody saved yet", pg.get_by_text("Nobody saved yet").count()==1)
    pg.get_by_label("Name of the person or customer").fill("Mr Okoro"); pg.get_by_role("button",name="＋ Create this name").click(); pg.wait_for_timeout(500)
    ck("name created and opened", pg.get_by_role("button",name="Back to all names").count()==1)
    ck("each thing has an Add button", pg.get_by_role("button",name="Add the logo of Mr Okoro").count()==1)
    # add a stamp from the app's saved things
    pg.get_by_role("button",name="Add the stamp of Mr Okoro").click(); d=pg.get_by_role("dialog",name="Where is the stamp from?"); pg.wait_for_timeout(300)
    ck("asks where it is from", d.get_by_role("button",name="From my device files or gallery").count()==1 and d.get_by_role("button",name="From my cloud").count()==1)
    d.get_by_role("button",name="From this app's saved things").click(); pg.wait_for_timeout(500); d.get_by_role("button",name="Pick My main one").click(); pg.wait_for_timeout(700)
    ck("stamp now saved under the name", pg.get_by_label("Use the stamp").count()==1)
    pg.get_by_role("button",name="Use all").last.click(); pg.wait_for_timeout(1500)
    ck("used on the page", pg.locator(".paper .lay").count()==1)
    pg.get_by_role("button",name=re.compile("Preview")).first.click(); pg.wait_for_timeout(1200)
    pg.get_by_role("button",name="Attach to your document",exact=True).click(); d=pg.get_by_role("dialog",name="Attach to your document"); pg.wait_for_timeout(300)
    ck("preview has the same attach sections", d.get_by_role("button",name="Open My main ones").count()==1)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED", errs)
