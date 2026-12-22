import re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
SH="window.__shared=null;navigator.canShare=()=>true;navigator.share=async(d)=>{window.__shared=d.files.map(f=>f.name+':'+f.type+':'+f.size);};"
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.add_init_script(SH)
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(400)
    pg.locator(".paper .body").click(); pg.keyboard.type("Share me please, this is a short document."); pg.get_by_role("button",name=re.compile("Preview")).first.click(); pg.wait_for_timeout(1500)
    pg.get_by_role("button",name="Share",exact=True).click(); pg.get_by_role("button",name="Share as PDF").click(); pg.wait_for_timeout(2500)
    sh=pg.evaluate("window.__shared"); ck("phone share window opened with the PDF attached", bool(sh) and sh[0].endswith(".pdf:application/pdf:"+sh[0].split(":")[-1]) and int(sh[0].split(":")[-1])>500)
    pg.get_by_role("button",name="Share",exact=True).click(); pg.get_by_role("button",name="Share as a picture").click(); pg.wait_for_timeout(2500)
    ck("picture shared too", bool(pg.evaluate("window.__shared")) and ".jpg" in pg.evaluate("window.__shared")[0])
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED", errs)
