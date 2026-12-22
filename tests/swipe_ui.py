import sys
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
SW="""([sx,sy,ex,ey,sel])=>{const el=sel?document.querySelector(sel):document.elementFromPoint(sx,sy);const mk=(t,x,y)=>new Touch({identifier:1,target:el,clientX:x,clientY:y});
el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[mk('s',sx,sy)],changedTouches:[mk('s',sx,sy)]}));
el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[mk('e',ex,ey)]}));}"""
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900},has_touch=True,user_agent="Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/studio"); pg.wait_for_timeout(600); pg.goto("http://localhost:3100/studio/scan"); pg.wait_for_timeout(800)
    # a back link goes to exactly the last place
    n=pg.evaluate("history.length"); pg.get_by_role("link",name="← Studio").click(); pg.wait_for_timeout(700)
    ck("the Back link returns to the last place without adding a step", pg.url.endswith("/studio") and pg.evaluate("history.length")==n)
    pg.goto("http://localhost:3100/studio/scan"); pg.wait_for_timeout(600)
    # swipe right anywhere = back (Android, not only iPhone)
    pg.evaluate(SW,[150,500,320,510,None]); pg.wait_for_timeout(700); ck("a swipe right goes back on Android", pg.url.endswith("/studio"))
    pg.evaluate(SW,[320,500,150,505,None]); pg.wait_for_timeout(700); ck("a swipe left goes forward", "/studio/scan" in pg.url)
    # tab inside the page: back steps out of the tab first
    pg.get_by_role("tab",name=__import__("re").compile("Passport")).click(); pg.wait_for_timeout(500); ck("passport tab open", pg.get_by_role("button",name="🤳 Front camera").count()==1)
    pg.evaluate(SW,[150,300,330,305,None]); pg.wait_for_timeout(600); ck("swipe back closes the tab first, same page", "/studio/scan" in pg.url and pg.get_by_role("button",name="🤳 Front camera").count()==0)
    # not from inside things that slide or type
    pg.goto("http://localhost:3100/docs/write"); pg.wait_for_timeout(700); u=pg.url
    pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(500)
    b0=pg.locator(".paper .body").bounding_box(); pg.evaluate(SW,[b0["x"]+60,b0["y"]+100,b0["x"]+250,b0["y"]+105,".paper .body"]); pg.wait_for_timeout(500); ck("swiping on the page you are typing does not navigate", "/docs/write" in pg.url and pg.get_by_role("button",name="＋ Insert").count()==1)
    # laptop: two-finger swipe
    pg.goto("http://localhost:3100/studio"); pg.wait_for_timeout(500); pg.goto("http://localhost:3100/studio/scan"); pg.wait_for_timeout(600)
    pg.mouse.move(200,300); pg.mouse.wheel(-320,0); pg.wait_for_timeout(700); ck("a two-finger trackpad swipe goes back on a laptop", pg.url.endswith("/studio"))
    ck("no page errors", not errs); print(errs[:3]); b.close()
sys.exit(0 if ok else 1)
