import re
import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
st={"mine":None,"items":[{"id":"r1","rating":4,"text":"Good work, came on time","at":"2026-12-10T10:00:00+00:00","edited":False,"name":"Chi","mine":False}],"err":None}; calls=[]
def reviews():
    items=list(st["items"]); 
    if st["mine"]: items=[{"id":"mine","rating":st["mine"]["rating"],"text":st["mine"]["text"],"at":"2026-12-17T10:00:00+00:00","edited":False,"name":"Bola","mine":True}]+items
    allr=[i["rating"] for i in items]; return {"average":round(sum(allr)/len(allr),1) if allr else None,"count":len(allr),"items":items,"mine":({"id":"mine",**st["mine"],"hidden":False} if st["mine"] else None),"next":None}
def route(r):
    q=r.request; u=urlparse(q.url)
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    calls.append((q.method,u.path,q.post_data))
    def out(b,s=200): r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(b))
    if u.path=="/b/ada-shop/reviews":
        if q.method=="PUT":
            if st["err"]: return out({"detail":st["err"]},422)
            d=json.loads(q.post_data); st["mine"]={"rating":d["rating"],"text":d["text"]}; return out({"ok":True})
        if q.method=="DELETE": st["mine"]=None; return out({"ok":True})
        return out(reviews())
    if u.path=="/b/ada-shop": return out({"slug":"ada-shop","name":"Ada Shop","category":"Plumber","description":"We fix pipes","items":[],"city":"Abuja","state":"","rating":4.0,"rating_avg":4.0,"rating_count":1})
    if u.path in ("/feed","/discover"): return out({"items":[{"kind":"business","id":"ada-shop","title":"Ada Shop","subtitle":"Plumber","text":"x","place":"Abuja","image":None,"likes":0,"views":0,"liked":False,"saved":False,"distance_km":None,"posted":"2026-12-17T08:00:00+00:00","rating":4.5,"rating_count":12}],"total":1,"next":None})
    if u.path=="/notifications/count": return out({"notifications":0,"messages":0})
    out({"ok":True})
def ck(n,c):
    print(("PASS " if c else "FAIL ")+n); c or sys.exit(1)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":420,"height":900}); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/b/ada-shop"); pg.wait_for_selector(".ptabs"); pg.get_by_role("tab",name=re.compile("Reviews")).click(); pg.wait_for_selector("text=Good work")
    ck("logged out: sees reviews and a login prompt", pg.get_by_text("Good work, came on time").count()==1 and pg.get_by_role("link",name="Log in").count()>=1 and pg.get_by_role("button",name="Post review").count()==0)
    ck("stars summary accessible", pg.get_by_role("img",name="Rated 4 out of 5 from 1 review").count()>=1)
    pg.goto("http://localhost:3100/"); pg.evaluate("localStorage.setItem('token','t')"); pg.goto("http://localhost:3100/b/ada-shop"); pg.wait_for_selector(".ptabs"); pg.get_by_role("tab",name=re.compile("Reviews")).click(); pg.wait_for_selector("text=Post review")
    pg.get_by_role("button",name="Post review").click(); pg.wait_for_selector("text=Choose a star rating first"); ck("rating required",True)
    pg.get_by_role("button",name="5 stars").click(); pg.get_by_label("Tell others").fill("Great plumber"); pg.get_by_role("button",name="Post review").click(); pg.wait_for_selector("text=You rated this 5 out of 5")
    ck("posts rating and text", json.loads([c for c in calls if c[0]=="PUT"][-1][2])=={"rating":5,"text":"Great plumber"})
    ck("list shows mine as You, average updated", pg.get_by_text("Great plumber").count()==1 and pg.get_by_role("img",name="Rated 4.5 out of 5 from 2 reviews").count()>=1)
    pg.screenshot(path="/tmp/shot.png", full_page=True)
    ck("others' reviews have Report, mine does not", pg.get_by_role("button",name="Report this review").count()==1)
    pg.get_by_role("button",name="Edit").click(); pg.get_by_role("button",name="2 stars").click(); st["err"]="Please confirm your email first."; pg.get_by_role("button",name="Update review").click(); pg.wait_for_selector("text=confirm your email first")
    ck("server error shown", True); st["err"]=None; pg.get_by_role("button",name="Update review").click(); pg.wait_for_selector("text=You rated this 2 out of 5"); ck("edit works",True)
    pg.get_by_role("button",name="Delete").click(); pg.wait_for_selector("text=Post review"); ck("delete works, form back", pg.get_by_text("Great plumber").count()==0)
    pg.goto("http://localhost:3100/"); pg.wait_for_selector(".fcard, .cvc.business"); ck("feed card shows stars", pg.get_by_role("img",name="Rated 4.5 out of 5 from 12 reviews").count()==1); pg.screenshot(path="/tmp/shot.png")
    b.close()
print("REVIEW UI OK")
