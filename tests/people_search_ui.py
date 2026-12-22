import json
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
calls=[]
def route(r):
    q=r.request
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    u=q.url; calls.append((q.method,u))
    if "/people/search" in u: b=[{"username":"bola","name":"Bola Musa","kind":"company","verified":False,"about":["Company: Zenith Works Ltd"]}] if "zenith" in u else []
    elif "/conversations/open" in u: b={"id":"abc123abc123abc123abc123"}
    elif "/conversations" in u: b=[]
    else: b={}
    r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
with sync_playwright() as p:
    br=p.chromium.launch(); pg=br.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/messages"); pg.wait_for_timeout(800)
    pg.get_by_label("Search messages and people").fill("zenith"); pg.wait_for_timeout(900)
    ck("person found by company name", pg.get_by_text("Bola Musa").count()>=1 and pg.get_by_text("Company: Zenith Works Ltd",exact=False).count()>=1)
    pg.get_by_role("button",name="Message Bola Musa").click(); pg.wait_for_timeout(900)
    ck("chat opened", "/messages/abc123abc123abc123abc123" in pg.url)
    pg.goto("http://localhost:3100/messages"); pg.get_by_label("Search messages and people").fill("nobodyx"); pg.wait_for_timeout(900)
    ck("friendly none message", pg.get_by_text("Nobody on Officials matches").count()==1)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED",errs)
