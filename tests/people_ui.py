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
    pg.get_by_role("button",name="My people").first.click(); d=pg.get_by_role("dialog",name="My people"); pg.wait_for_timeout(400)
    ck("nobody saved yet", "Nobody saved yet" in d.inner_text())
    d.get_by_label("Name of the person or customer").fill("Mr Okoro"); d.get_by_role("button",name="Save under this name").click(); pg.wait_for_timeout(700)
    ck("saved under the name", d.get_by_role("button",name="Open Mr Okoro").count()==1)
    d.get_by_role("button",name="Open Mr Okoro").click(); pg.wait_for_timeout(300)
    d.get_by_label("Use the stamp").uncheck(); d.get_by_role("button",name=re.compile("Use all except")).click(); pg.wait_for_timeout(1500)
    ck("signature in, stamp left out", pg.locator(".paper .lay").count()==1)
    pg.get_by_role("button",name="Fold all the settings").click(); ck("fold all hides the settings", pg.get_by_role("button",name="Open the signature settings").count()==1)
    pg.get_by_role("button",name="Open all the settings").click(); ck("open all", pg.get_by_role("button",name="Fold away the signature settings").count()==1)
    # from the preview
    pg.get_by_role("button",name=re.compile("Preview")).first.click(); pg.wait_for_timeout(1200)
    pg.get_by_role("button",name="My people").last.click(); d=pg.get_by_role("dialog",name="My people"); pg.wait_for_timeout(300)
    d.get_by_role("button",name="Open Mr Okoro").click(); d.get_by_role("button",name="Use all").first.click(); pg.wait_for_timeout(2500)
    ck("preview came back with people applied", pg.get_by_role("dialog",name="My people").count()==0 and pg.locator(".paper .lay").count()>=1)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED", errs)
