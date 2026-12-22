import json
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    q=r.request
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/studio/scan/mine?kind=stamp"); pg.wait_for_timeout(800)
    pg.get_by_label("Pick a picture").set_input_files("/tmp/stamp.png"); pg.wait_for_timeout(3000)
    pg.get_by_label("Whose is this one (shelf name)").fill("Mr Okoro"); pg.get_by_role("button",name="Put on my shelf under that name").click(); pg.wait_for_timeout(800)
    ck("put on shelf, main untouched", pg.get_by_text("Put on my shelf as “Mr Okoro”").count()==1 and pg.evaluate("JSON.parse(localStorage.getItem('officials_keepers')||'{}').stamp")==None)
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(500)
    pg.get_by_role("button",name="Open attach to your document").evaluate("e=>e.click()"); pg.get_by_role("button",name="Open Saved under a name").evaluate("e=>e.click()"); pg.wait_for_timeout(400)
    ck("shows on the typing page under its name", pg.get_by_role("button",name="Open Mr Okoro").count()==1)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED", errs)
