import json, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    q=r.request
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    u=q.url
    if u.endswith("/spaces"): b={"spaces":[{"id":"personal","kind":"personal","label":"Personal","sub":"","has_pin":False,"pin_required":False,"details":{}},{"id":"biz1","kind":"business","label":"Usti Ltd","sub":"","has_pin":False,"pin_required":False,"details":{}}]}
    elif "/designs?space=biz1" in u: b=[{"id":"d1","name":"Usti letterhead","size":"A4","thumb":None}]
    elif "/designs?space=" in u: b=[]
    elif "/designs/d1" in u:
        b={"w":210,"h":297,"name":"Usti letterhead","pages":[{"version":"6","objects":[]}]}
    else: b={}
    r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
with sync_playwright() as p:
    br=p.chromium.launch(); pg=br.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/files"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_timeout(1500)
    # a letterhead saved under the name "Usti" only
    pg.evaluate("""async()=>{const o=indexedDB.open('officials_files',3);await new Promise(r=>{o.onsuccess=r;o.onupgradeneeded=()=>{}});const db=o.result;const tx=db.transaction('shelf','readwrite');tx.objectStore('shelf').put({id:'s1',kind:'letterhead',label:'Usti',src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',w:1,h:1,created:1});await new Promise(r=>tx.oncomplete=r);}""")
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(800)
    pg.get_by_role("button",name="Open attach to your document").evaluate("e=>e.click()"); pg.get_by_role("button",name="Open My main ones").evaluate("e=>e.click()"); pg.wait_for_timeout(600)
    ck("names with a letterhead are offered in My main ones", pg.get_by_role("button",name="Make Usti my main letterhead").count()==1)
    pg.get_by_role("button",name="Attach my letterhead").evaluate("e=>e.click()"); d=pg.get_by_role("dialog",name=re.compile("Where is the letterhead from")); d.get_by_role("button",name="From my Studio").click(); pg.wait_for_timeout(1200)
    ck("studio design from another account is found", d.get_by_role("button",name=re.compile("Pick Usti letterhead")).count()==1)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED",errs)
