import json,base64,re
from playwright.sync_api import sync_playwright
S="data:image/png;base64,"+base64.b64encode(open("/tmp/stamp.png","rb").read()).decode()
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
def OPEN(pg):
    b=pg.get_by_role("button",name="Open attach to your document")
    if b.count(): b.click(); pg.wait_for_timeout(200)
    b2=pg.get_by_role("button",name="Open My main ones")
    if b2.count(): b2.click(); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("s=>localStorage.setItem('officials_keepers',JSON.stringify({logo:{src:s,w:100,h:100},signature:{src:s,w:100,h:50}}))",S); pg.reload(); pg.wait_for_timeout(700)
    pg.get_by_text("Blank page").first.click(); pg.wait_for_timeout(500)
    d=pg.get_by_role("dialog",name="Who is this for")
    if d.count(): d.get_by_role("button").first.click()
    OPEN(pg)
    pan=pg.locator('[aria-label="My saved items"]'); pan.get_by_label("Use my logo",exact=True).click(); pan.get_by_label("Use my signature",exact=True).click(); pg.wait_for_timeout(800)
    n=pg.get_by_label(re.compile(r"^Use (my|the) (logo|signature)")).count()
    print("tick boxes for logo/signature:",n, "PASS" if n==2 else "FAIL")
    pg.locator('[aria-label="My saved items"]').scroll_into_view_if_needed(); pg.screenshot(path="/tmp/nodup.png",full_page=False)
    b.close()
