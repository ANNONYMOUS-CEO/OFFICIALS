import re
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
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs"); pg.wait_for_timeout(500)
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("window.__m=1"); pg.wait_for_timeout(600)
    pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(400)
    ck("editor open", pg.get_by_role("button",name="＋ Insert").count()==1)
    pg.go_back(); pg.wait_for_timeout(500)
    ck("back from editor goes to the templates, still on the page", "/docs/write" in pg.url and pg.get_by_role("button",name="Blank page").count()==1 and pg.evaluate("window.__m")==1)
    pg.go_forward(); pg.wait_for_timeout(500)
    ck("forward swipe returns to the editor", pg.get_by_role("button",name="＋ Insert").count()==1 and pg.evaluate("window.__m")==1)
    pg.go_back(); pg.wait_for_timeout(500)
    ck("back goes to the templates page", pg.get_by_role("button",name="Blank page").count()==1)
    pg.go_back(); pg.wait_for_timeout(600)
    ck("back again finally leaves the page", "/docs/write" not in pg.url)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED", errs)
