import json
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    q=r.request
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    u=q.url
    if "/conversations/abc" in u: b={"title":"Bola","blocked":False,"i_blocked":False,"messages":[{"id":"m1","mine":True,"text":"hello","created":"2026-12-22T18:49:00"}]}
    else: b={}
    r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
with sync_playwright() as p:
    br=p.chromium.launch(); pg=br.new_context(viewport={"width":412,"height":900},timezone_id="Africa/Lagos").new_page(); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/messages/abc123abc123abc123abc123"); pg.wait_for_timeout(1200)
    t=pg.inner_text("body"); ck("18:49 UTC shows as 7:49 PM in Lagos", "07:49" in t or "7:49" in t)
    print("ALL PASS" if ok else "SOME FAILED")
