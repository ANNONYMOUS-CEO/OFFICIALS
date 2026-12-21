import json, re, sys
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
KINDS=["business"]
ALL=[]
for n in range(20):
    k=KINDS[0]
    ALL.append({"kind":k,"id":f"id{n}","title":"Ada Plumbing Works"+f" {n}","subtitle":"plumber",
      "text":"Reliable service across Abuja with fast response and fair prices. Call or message to book today.","place":"Abuja, FCT","image":None,"likes":n%5,"views":n,"liked":False,"distance_km":(2.5 if n==0 else None),"posted":"2026-12-16T10:00:00+00:00"})
log=[]
def route(r):
    q=r.request; u=urlparse(q.url); qs=parse_qs(u.query)
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    log.append((q.method,u.path,{k:v[0] for k,v in qs.items()},q.post_data))
    def ok(b,s=200): r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(b))
    if u.path in ("/feed","/discover"):
        kind=qs.get("kind",["all"])[0]; text=qs.get("q",[""])[0].lower(); skip=int(qs.get("skip",["0"])[0]); lim=int(qs.get("limit",["12"])[0])
        rows=[i for i in ALL if True and (not text or text in i["title"].lower())]
        return ok({"items":rows[skip:skip+lim],"total":len(rows),"next":skip+lim if skip+lim<len(rows) else None})
    if u.path=="/feed/like": return ok({"liked":True,"likes":9})
    if u.path=="/register": return ok({"token":"tok"})
    if u.path=="/login":
        d=json.loads(q.post_data)
        return ok({"token":"tok"}) if d["password"]=="goodpass1" else ok({"detail":"Wrong email or password"},401)
    if u.path=="/me": return ok({"username":"ada","photo":None,"account_type":"business","profile":{"full_name":"Ada Obi","headline":"Plumber","listed":True}})
    if u.path=="/notifications/count": return ok({"notifications":2,"messages":1})
    return ok({})
def ck(name,c):
    print(("PASS " if c else "FAIL ")+name); 
    if not c: sys.exit(1)
with sync_playwright() as p:
    b=p.chromium.launch()
    for label,vp in (("mobile",{"width":390,"height":844}),("desktop",{"width":1280,"height":820})):
        ctx=b.new_context(viewport=vp,device_scale_factor=1 if label=="desktop" else 2); ctx.add_init_script("localStorage.setItem('officials_mode','business')"); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        pg.goto("http://localhost:3100/"); pg.wait_for_selector(".fcard, .cvc.business"); pg.wait_for_timeout(500)
        pg.screenshot(path=f"feed_{label}.png")
        ck(f"{label}: feed shows 12 cards first",pg.locator(".fcard, .cvc.business").count()==12)
        ck(f"{label}: no page errors",not errs)
        if label=="mobile":
            # signed-out UI
            ck("signed-out hero CTA",pg.get_by_text("Create free account").count()>=1)
            ck("bottom nav visible, 5 items",pg.locator(".bnav").is_visible() and pg.locator(".bnav > *").count()==5)
            # infinite scroll
            pg.evaluate("window.scrollTo(0,document.body.scrollHeight)"); pg.wait_for_timeout(1200)
            ck("infinite scroll loaded the rest (20)",pg.locator(".fcard, .cvc.business").count()==20)
            ck("second page asked skip=12",any(l[1]=="/discover" and l[2].get("skip")=="12" for l in log))
            seeds={l[2].get("seed") for l in log if l[1]=="/discover"}; ck("one seed per visit",len(seeds)==1 and len(list(seeds)[0])>=6)
            # search
            pg.get_by_label("Search",exact=True).fill("works 1"); pg.wait_for_timeout(1000)
            ck("typing searches (debounced)",pg.locator(".fcard, .cvc.business").count()>0 and all("Works 1" in t for t in pg.locator(".ftitle").all_inner_texts()))
            ck("q sent to API",any(l[2].get("q")=="works 1" for l in log if l[1]=="/discover"))
            pg.get_by_label("Search",exact=True).fill("zzzz"); pg.wait_for_timeout(900)
            ck("empty state",pg.get_by_text("Nothing found").count()==1)
            pg.get_by_label("Search",exact=True).fill(""); pg.wait_for_timeout(800)
            # like signed-out -> login
            pg.get_by_role("button",name="Like").first.click(); pg.wait_for_url("**/login?next=/")
            ck("like when signed out goes to sign in",True)
            pg.screenshot(path="/tmp/shot.png")
            # sign-in wrong then right
            pg.fill("input[name=email]","a@b.co"); pg.fill("input[name=password]","badbadbad"); pg.get_by_role("button",name="Sign in").click(); pg.wait_for_selector(".err")
            ck("wrong password message",pg.locator(".err").inner_text()=="Wrong email or password")
            pg.fill("input[name=password]","goodpass1"); pg.get_by_role("button",name="Sign in").click(); pg.wait_for_url("http://localhost:3100/",timeout=8000)
            pg.wait_for_selector(".fcard, .cvc.business"); pg.locator("[aria-label=\"Quick start\"] button[aria-label=Close]").click(timeout=6000); pg.get_by_role("button",name="Not now").click(timeout=6000); ck("login returns to feed via ?next=/",pg.locator(".fcard, .cvc.business").count()>0)
            ck("signed-in footer offers Switch my CV on",pg.get_by_text("Switch my CV on").count()==1)
            pg.get_by_role("button",name="Like").first.click(); pg.wait_for_timeout(500)
            ck("like posts kind+id",any(l[1]=="/feed/like" and json.loads(l[3])=={"kind":"business","id":"id0"} for l in log))
            ck("like count updated from server (9)",pg.locator(".fact.liked").first.inner_text().strip()=="9")
            ck("header badges 1 and 2",pg.locator(".dot").all_inner_texts()==["1","2"])
            # back-navigation keeps place
            pg.evaluate("window.scrollTo(0,0)"); pg.evaluate("window.scrollTo(0,1400)"); y0=pg.evaluate("window.scrollY")
            pg.locator(".fmain, .cvc.business .cvwho").nth(5).evaluate("e=>{e.addEventListener('click',ev=>ev.preventDefault(),{once:true});e.click()}")
            n_before=pg.locator(".fcard, .cvc.business").count()
            pg.goto("http://localhost:3100/account"); pg.wait_for_selector(".tl"); pg.screenshot(path="/tmp/shot.png")
            pg.go_back(); pg.wait_for_selector(".fcard, .cvc.business"); pg.wait_for_timeout(800)
            ck("feed restored after coming back",pg.locator(".fcard, .cvc.business").count()==n_before and abs(pg.evaluate("window.scrollY")-y0)<300)
            # QR scan
            pg.locator(".bnav .qr").click(); ck("scanner opens",pg.get_by_role("dialog").is_visible())
            pg.get_by_label("Page address or username").fill("https://evil.example.com/b/shop"); pg.get_by_role("button",name="Open").click(); pg.wait_for_timeout(300)
            ck("foreign QR refused",pg.get_by_text("That is not an Officials page").count()==1 and pg.url=="http://localhost:3100/")
            pg.screenshot(path="/tmp/shot.png")
            pg.get_by_label("Page address or username").fill("http://localhost:3100/b/ada-plumb"); pg.get_by_role("button",name="Open").click(); pg.wait_for_url("**/b/ada-plumb")
            ck("same-site QR opens the page",True)
        else:
            ck("desktop header nav + no bottom nav",pg.locator(".hdr-nav").is_visible() and not pg.locator(".bnav").is_visible())
            ck("desktop wide grid: two cards per row",len({round(x) for x in [bx["x"] for bx in [pg.locator('.fcard, .cvc.business').nth(i).bounding_box() for i in range(4)]]})==2)
        ctx.close()
    # register flow (desktop + mobile)
    for label,vp in (("desktop",{"width":1280,"height":820}),("mobile",{"width":390,"height":844})):
        ctx=b.new_context(viewport=vp); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
        pg.goto("http://localhost:3100/register"); pg.wait_for_selector(".type"); pg.screenshot(path=f"register1_{label}.png")
        ck(f"{label}: register hides header/bottom nav",not pg.locator(".hdr").count() or not pg.locator(".hdr").is_visible())
        pg.get_by_role("radio",name=re.compile("Company")).click(); pg.get_by_role("button",name="Continue").click()
        pg.fill("input[autocomplete=name]","Zed Ltd Admin"); pg.fill("input[autocomplete=username]","Zed Admin!"); 
        ck(f"{label}: username auto-cleaned",pg.input_value("input[autocomplete=username]")=="zedadmin")
        pg.fill("input[type=email]","z@z.co"); pg.fill("input[autocomplete=new-password]","password1"); pg.screenshot(path=f"register2_{label}.png")
        pg.get_by_role("button",name="Create account").click(); pg.wait_for_url("**/welcome?go=%2Fcompany%2Fnew",timeout=8000); pg.get_by_role("button",name="Turn on quick start").wait_for(timeout=8000); ck(f"{label}: quick start question appears after sign-up",True); pg.get_by_role("button",name="Not now").click(); pg.get_by_role("button",name="Skip for now").click(); pg.wait_for_url("**/company/new",timeout=8000)
        body=[l for l in log if l[1]=="/register"][-1][3]; d=json.loads(body)
        ck(f"{label}: register sends account_type=company + full_name",d["account_type"]=="company" and d["full_name"]=="Zed Ltd Admin")
        ck(f"{label}: sign-up sends email only, and asks to stay signed in",d.get("email")=="z@z.co" and "phone" not in d and d.get("remember") is True)
        ctx.close()
    # open redirect protection
    ctx=b.new_context(); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/login?next=//evil.example.com"); pg.fill("input[name=email]","a@b.co"); pg.fill("input[name=password]","goodpass1"); pg.get_by_role("button",name="Sign in").click()
    pg.wait_for_url("**/account",timeout=8000); pg.locator("[aria-label=\"Quick start\"] button[aria-label=Close]").click(timeout=6000); pg.get_by_role("button",name="Not now").click(timeout=6000); ck("open-redirect next ignored",pg.url.startswith("http://localhost:3100/account"))
    # account hub for desktop
    pg.set_viewport_size({"width":1280,"height":820}); pg.wait_for_selector(".tl"); pg.screenshot(path="/tmp/shot.png")
    ck("business account: Business pages tool first",pg.locator(".tl b").first.inner_text() in ("Business pages",))
    # legacy page still fine
    pg.goto("http://localhost:3100/profile"); pg.wait_for_timeout(1000); pg.screenshot(path="/tmp/shot.png")
    ck("profile has listing checkbox",pg.get_by_text("Show me in the public feed").count()==1)
    b.close()
print("ALL UI PASSED")
