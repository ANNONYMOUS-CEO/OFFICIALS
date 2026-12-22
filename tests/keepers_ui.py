import json, base64
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
L="data:image/png;base64,"+base64.b64encode(open("/tmp/logo.png","rb").read()).decode()
S="data:image/png;base64,"+base64.b64encode(open("/tmp/stamp.png","rb").read()).decode()
def route(r):
    P=r.request.url.split("8000")[1].split("?")[0]
    b={"name":"Acme","logo":L} if P.startswith("/brand/") else ({"signature":S} if P=="/me/signature" else {})
    r.fulfill(status=200,headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*"},content_type="application/json",body=json.dumps(b))
def OPEN(pg):
    b=pg.get_by_role("button",name="Open attach to your document")
    if b.count(): b.click(); pg.wait_for_timeout(200)
    b2=pg.get_by_role("button",name="Open My main ones")
    if b2.count(): b2.click(); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900}); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_timeout(800)
    if pg.get_by_role("button",name="Blank page").count(): pg.get_by_role("button",name="Blank page").first.click()
    pg.wait_for_timeout(500)
    if pg.get_by_role("dialog",name="Who is this for").count(): pg.get_by_role("dialog",name="Who is this for").get_by_role("button").first.click()
    pg.wait_for_selector(".paper .body"); pg.locator(".paper .body").click(); pg.keyboard.type("Dear Sir, this is my letter.\nYours faithfully")
    OPEN(pg)
    panel=pg.locator('[aria-label="My saved items"]'); pg.wait_for_timeout(600)
    ck("saved items panel is there", panel.count()==1)
    ck("saved logo and signature offered without importing", panel.get_by_label("Use my logo").count()==1 and panel.get_by_label("Use my signature").count()==1)
    ck("no letterhead yet, says how to save one", "No letterhead saved yet" in panel.inner_text())
    panel.get_by_label("Use my logo").click(); pg.wait_for_timeout(500)
    ck("logo appears on the page", pg.locator(".paper .lay").count()==1)
    panel.get_by_label("Use my signature").click(); pg.wait_for_timeout(500)
    ck("signature also on the page", pg.locator(".paper .lay").count()==2)
    panel.get_by_label("Use my logo").click(); pg.wait_for_timeout(300); ck("untick hides the logo", pg.locator(".paper .lay").count()==1)
    # save a letterhead for good via phone attach, then use it in a fresh doc
    pg.get_by_role("button",name="＋ Insert").click(); pg.wait_for_timeout(400)
    html=pg.content(); print("insert opened:", "From my device" in html or "phone" in html.lower())
    pg.evaluate("(l)=>localStorage.setItem('officials_keepers',JSON.stringify({letterhead:{src:l,w:600,h:800},stamp:{src:l}}))",S); pg.reload(); pg.wait_for_timeout(900)
    if pg.get_by_role("button",name="Continue").count(): pg.get_by_role("button",name="Continue").first.click()
    pg.wait_for_timeout(400)
    if pg.get_by_role("dialog",name="Who is this for").count(): pg.get_by_role("dialog",name="Who is this for").get_by_role("button").first.click()
    OPEN(pg)
    panel=pg.locator('[aria-label="My saved items"]'); ck("letterhead saved earlier is offered in a new visit", panel.get_by_label("Use my letterhead").count()==1)
    panel.get_by_label("Use my letterhead").click(); pg.wait_for_timeout(500); ck("letterhead ticked and attached", panel.get_by_label("Use my letterhead").is_checked())
    panel.get_by_label("Use my stamp").click(); pg.wait_for_timeout(500); ck("stamp used with one tick", panel.get_by_label("Use my stamp").is_checked())
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
