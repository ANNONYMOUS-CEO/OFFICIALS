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
    nb=lambda: pv.locator("[data-box]").count()
    pv.get_by_role("button",name="Write with a pen").click(); pad=pg.get_by_role("dialog",name="Write with a pen"); pad.wait_for(timeout=5000)
    cv=pad.get_by_label("Writing area").bounding_box()
    pg.mouse.move(cv["x"]+cv["width"]*0.55,cv["y"]+cv["height"]*0.80)
    pg.mouse.down()
    for i in range(1,16): pg.mouse.move(cv["x"]+cv["width"]*(0.55+i*0.02),cv["y"]+cv["height"]*(0.80+(0.03 if i%2 else -0.03)),steps=2)
    pg.mouse.up()
    pad.get_by_role("button",name="Undo the last line").click(); pad.get_by_role("button",name="Done, put it on the page").click(); pg.wait_for_timeout(300)
    ck("done with nothing written asks to write first", pad.get_by_text("Write something first").count()==1)
    pg.mouse.move(cv["x"]+cv["width"]*0.55,cv["y"]+cv["height"]*0.80); pg.mouse.down()
    for i in range(1,16): pg.mouse.move(cv["x"]+cv["width"]*(0.55+i*0.02),cv["y"]+cv["height"]*(0.80+(0.03 if i%2 else -0.03)),steps=2)
    pg.mouse.up(); pad.get_by_role("button",name="Done, put it on the page").click(); pg.wait_for_timeout(3500)
    ck("pad closed and the handwriting is on the preview as a movable box", pg.get_by_role("dialog",name="Write with a pen").count()==0 and nb()==1)
    b0=pv.locator("[data-box]").first.bounding_box(); ck("it sits where I wrote it (lower right of the page)", b0["y"]>pv.locator('[data-pg="0"] img').first.bounding_box()["y"]+pv.locator('[data-pg="0"] img').first.bounding_box()["height"]*0.6)
    ck("still one page", pv.locator('[role=tab]').count()==1)
    pv.get_by_role("button",name="Whole page").click(); pg.wait_for_timeout(500)
    pv.get_by_label("Hide the buttons at the bottom").click(); pg.wait_for_timeout(300)
    box=pv.locator("[data-box]").first.bounding_box(); pg.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2); pg.mouse.down(); pg.mouse.move(box["x"]+box["width"]/2-40,box["y"]+box["height"]/2-50,steps=6); pg.mouse.up(); pg.wait_for_timeout(3500)
    b1=pv.locator("[data-box]").first.bounding_box(); ck(f"handwriting dragged to a new place ({round(b1['x']-box['x'])},{round(b1['y']-box['y'])})", box["y"]-b1["y"]>20)
    pv.get_by_role("button",name="✥ Move things").click(); w0=pv.locator("[data-box]").first.bounding_box()["width"]
    pv.get_by_role("button",name="Make handwriting 1 bigger").click(); pg.wait_for_timeout(3500); w1=pv.locator("[data-box]").first.bounding_box()["width"]
    pv.get_by_role("button",name="Make handwriting 1 smaller").click(); pg.wait_for_timeout(3500); pv.get_by_role("button",name="Make handwriting 1 smaller").click(); pg.wait_for_timeout(3500); w2=pv.locator("[data-box]").first.bounding_box()["width"]
    ck(f"bigger and smaller work ({round(w0)}->{round(w1)}->{round(w2)})", w1>w0*1.1 and w2<w1*0.8)
    pv.get_by_role("button",name="Close preview").click(); pg.wait_for_timeout(600)
    ck("the writing is in the editor too, and can be moved there", pg.locator('.paper .lay[data-kind="pen"]').count()==1 or pg.locator('.paper .lay img[alt="Handwriting"]').count()==1)
    ck("handwriting cannot be 'saved for good' as a signature", pg.get_by_role("button",name=re.compile("Save Handwriting")).count()==0)
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
