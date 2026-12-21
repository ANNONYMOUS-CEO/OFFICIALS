import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
FEED=[{"kind":"business","id":"ada-shop","title":"Ada Shop","subtitle":"Plumber","text":"Pipes","place":"Abuja","image":None,"likes":0,"views":1,"liked":False,"saved":False,"distance_km":None,"posted":"2026-12-17T08:00:00+00:00"},
      {"kind":"job","id":"j1","title":"Cleaner","subtitle":"Acme","text":"Clean","place":"Abuja","image":None,"likes":0,"views":1,"liked":False,"saved":True,"distance_km":None,"posted":"2026-12-17T07:00:00+00:00"}]
saved=[{**FEED[1],"saved":True}]; calls=[]; fail=[False]
def route(r):
    q=r.request; u=urlparse(q.url)
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    calls.append((q.method,u.path,q.post_data))
    def out(b,s=200): r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(b))
    if u.path in ("/feed","/discover"): return out({"items":FEED,"total":2,"next":None})
    if u.path=="/saves" and q.method=="GET": return out(saved)
    if u.path=="/saves":
        if fail[0]: return out({"detail":"Your saved list is full. Remove some first."},409)
        d=json.loads(q.post_data); on=d["id"]=="ada-shop"
        if d["id"]=="j1": saved.clear()
        return out({"saved":on})
    if u.path=="/me": return out({"username":"ada","photo":None,"account_type":"individual","profile":{"full_name":"Ada"},"email_verified":True,"verification_required":False})
    if u.path=="/notifications/count": return out({"notifications":0,"messages":0})
    out({"ok":True})
def ck(n,c):
    print(("PASS " if c else "FAIL ")+n); c or sys.exit(1)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":420,"height":900}); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/"); pg.wait_for_selector(".fcard, .cvc.business")
    ck("logged out: save goes to login", (pg.get_by_role("button",name="Save",exact=True).first.click() or True) and pg.wait_for_url("**/login?next=/") is None)
    pg.goto("http://localhost:3100/"); pg.evaluate("localStorage.setItem('token','t')"); pg.goto("http://localhost:3100/"); pg.wait_for_selector(".fcard, .cvc.business")
    ck("saved state shown from server", pg.get_by_role("button",name="Remove from saved").count()==1 and pg.get_by_role("button",name="Save",exact=True).count()==1)
    pg.get_by_role("button",name="Save",exact=True).click(); pg.wait_for_selector("text=Saved",state="visible")
    ck("save posts kind and id", json.loads([c for c in calls if c[1]=="/saves"][-1][2])=={"kind":"business","id":"ada-shop"} and pg.get_by_role("button",name="Remove from saved").count()==2)
    fail[0]=True; pg.get_by_role("button",name="Remove from saved").first.click(); pg.wait_for_selector("text=saved list is full")
    ck("failure rolls back and says why", pg.get_by_role("button",name="Remove from saved").count()==2); fail[0]=False
    pg.goto("http://localhost:3100/saved"); pg.wait_for_selector(".fcard, .cvc.business"); pg.screenshot(path="/tmp/shot.png")
    ck("saved page lists items", pg.locator(".fcard, .cvc.business").count()==1 and pg.get_by_text("Cleaner").count()==1)
    pg.get_by_role("button",name="Remove from saved").click(); pg.wait_for_selector("text=Nothing saved yet")
    ck("remove updates list to empty state", pg.locator(".fcard, .cvc.business").count()==0)
    pg.goto("http://localhost:3100/account"); pg.wait_for_selector(".tl"); pg.locator("details.more summary").click(); ck("account tile", pg.get_by_role("link",name="Saved").count()>=1)
    b.close()
print("SAVE UI OK")
