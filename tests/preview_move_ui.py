import json, base64, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
L="data:image/png;base64,"+base64.b64encode(open("/tmp/logo.png","rb").read()).decode()
S="data:image/png;base64,"+base64.b64encode(open("/tmp/stamp.png","rb").read()).decode()
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    q=r.request
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    P=q.url.split("8000")[1].split("?")[0]
    b={"name":"Acme","logo":L} if P.startswith("/brand/") else ({"signature":S} if P=="/me/signature" else {})
    r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
SCAN="""()=>{const W=document.documentElement.clientWidth;return [document.documentElement.scrollWidth,W]}"""
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900}); pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/write")
    # an old signature saved far below the page (the old bug) must not make extra pages
    old=json.dumps([{"id":"old1","kind":"signature","name":"From my device","orig":S,"src":S,"nw":100,"nh":50,"on":True,"z":"front","shape":"none","x":30,"y":640,"w":42,"pg":0,"all":False,"placed":True}])
    pg.evaluate("""([l,s])=>{localStorage.setItem('token','t');localStorage.setItem('officials_write_layers',l);localStorage.setItem('officials_keepers',JSON.stringify({letterhead:{src:s,w:600,h:848}}))}""",[old,S]); pg.reload(); pg.wait_for_timeout(800)
    pg.get_by_text("Formal letter").first.click(); pg.wait_for_timeout(300); dlg=pg.get_by_role("dialog",name="Templates"); dlg.get_by_text("Ask me, one part at a time").click()
    for a in ["Number 15 Opoku close","The MD","Yesterday Ltd","Request for leave","I want leave for my sister's wedding.","Ada Obi"]:
        dlg.locator("textarea").first.fill(a); dlg.get_by_role("button",name=re.compile("Next →|Finish and preview")).click()
    if dlg.count() and dlg.get_by_text("That is everything").count(): dlg.get_by_text("Put them in as I wrote them").click()
    pv=pg.get_by_role("dialog",name="Preview"); pv.wait_for(timeout=20000); pg.wait_for_timeout(3000)
    pv.get_by_label("Signature",exact=True).click(); pg.wait_for_timeout(3500)
    ck("an old low signature does not make extra pages", pv.locator('[role=tab]').count()==1)
    ck("signature box is on the preview and can be dragged", pv.locator("[data-box]").count()==1)
    pv.get_by_role("button",name="Whole page").click(); pg.wait_for_timeout(500)
    pv.get_by_role("button",name="✥ Move things").click(); pg.wait_for_timeout(300)
    pv.get_by_label("Hide the buttons at the bottom").click(); pg.wait_for_timeout(400)
    box=pv.locator("[data-box]").first.bounding_box(); x0=box["x"]; y0=box["y"]
    pg.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2); pg.mouse.down(); pg.mouse.move(box["x"]+box["width"]/2+60,box["y"]+box["height"]/2-40,steps=6); pg.mouse.up(); pg.wait_for_timeout(3500)
    b2=pv.locator("[data-box]").first.bounding_box(); ck(f"dragging the signature in the preview moves it ({round(b2['x']-x0)},{round(b2['y']-y0)})", b2["x"]-x0>30 and y0-b2["y"]>20)
    ck("still one page", pv.locator('[role=tab]').count()==1)
    pv.get_by_label("Letterhead",exact=True).click(); pg.wait_for_timeout(3000)
    pv.get_by_role("button",name="Move Letter text down").click(); pv.get_by_role("button",name="Move Letterhead right").click(); pg.wait_for_timeout(3000)
    ck("arrows for letter text and letterhead are there and the preview still has one page", pv.locator('[role=tab]').count()==1)
    ck("bottom buttons were hidden to see the page", pv.get_by_role("button",name="Download PDF").count()==0)
    pv.get_by_label("Show the buttons at the bottom").click(); pg.wait_for_timeout(300)
    ck("options on top are shown at first", pv.get_by_role("button",name="Zoom in").count()==1 and pv.get_by_role("button",name="Download PDF").count()==1)
    hb=lambda: pv.locator('[data-pg="0"] img').first.bounding_box()["height"]
    pv.get_by_label("Hide the options at the top").click(); pv.get_by_label("Hide the buttons at the bottom").click(); pg.wait_for_timeout(500)
    ck("both option bars can be switched off, page stays and Close stays", pv.get_by_role("button",name="Zoom in").count()==0 and pv.get_by_role("button",name="Download PDF").count()==0 and pv.get_by_role("button",name="Close preview").count()==1 and pv.locator('[data-pg="0"] img').count()==1)
    pv.get_by_label("Show the options at the top").click(); pv.get_by_label("Show the buttons at the bottom").click(); pg.wait_for_timeout(400)
    ck("and switched on again", pv.get_by_role("button",name="Zoom in").count()==1 and pv.get_by_role("button",name="Download PDF").count()==1)
    ck("nothing sticks out sideways in the preview", pg.evaluate(SCAN)[0]<=pg.evaluate(SCAN)[1])
    pv.get_by_role("button",name="Close preview").click(); pg.wait_for_timeout(400)
    ck("page strip can be hidden", pg.locator(".pgstrip").first.is_visible()); pg.get_by_role("button",name="Fold away the pages bar").click(); pg.wait_for_timeout(200); ck("hidden", not pg.locator(".pgstrip").first.is_visible()); pg.get_by_role("button",name="Open the pages bar").click()
    pg.locator(".paper .body").click(position={"x":20,"y":10})
    ck("shift kept: the letter text moved down in the editor", pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.paper .body')).paddingTop)")>20*3.78+5)
    # attach a signature and check the Attached panel fits the phone
    pg.locator('[aria-label="My saved items"]').scroll_into_view_if_needed()
    ck("nothing sticks out sideways in the editor", pg.evaluate(SCAN)[0]<=pg.evaluate(SCAN)[1])
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
