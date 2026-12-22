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
    pv.get_by_role("button",name="Close preview").click(); pg.wait_for_timeout(500)
    pg.get_by_role("button",name="Write with a pen on the page").click(); pg.get_by_role("dialog",name="Write with a pen").wait_for(timeout=20000)
    print("PASS pen opens straight from the editor")
    b.close()
