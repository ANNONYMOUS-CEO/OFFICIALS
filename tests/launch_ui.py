import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
calls=[]; st={"bad":False}
def route(r):
    q=r.request; u=urlparse(q.url)
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    calls.append((q.method,u.path,q.post_data))
    def out(b,s=200): r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(b))
    if u.path=="/me" and q.method=="DELETE": return out({"detail":"That password is not right"},403) if st["bad"] else out({"ok":True})
    if u.path=="/me": return out({"username":"ada","photo":None,"account_type":"individual","profile":{"full_name":"Ada"},"email_verified":True,"verification_required":False})
    if u.path in ("/feed","/discover"): return out({"items":[],"total":0,"next":None})
    if u.path=="/notifications/count": return out({"notifications":0,"messages":0})
    out({"ok":True})
def ck(n,c):
    print(("PASS " if c else "FAIL ")+n); c or sys.exit(1)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":420,"height":900}); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
    for path,head in [("/terms","Terms of use"),("/privacy","Privacy policy"),("/about","How Officials works")]:
        pg.goto("http://localhost:3100"+path); pg.wait_for_selector("h1"); ck(f"{path} renders",pg.get_by_role("heading",name=head,level=1).count()==1)
        ck(f"{path} has footer links",pg.get_by_role("link",name="Privacy").count()>=1 and pg.get_by_role("link",name="Terms").count()>=1)
    pg.goto("http://localhost:3100/privacy"); pg.screenshot(path="/tmp/shot.png")
    ck("privacy mentions delete + draft banner",pg.get_by_text("Delete your account").count()>=1 and pg.get_by_text("Draft.").count()==1)
    pg.goto("http://localhost:3100/register"); pg.wait_for_selector(".type"); pg.locator(".type").first.click(); pg.get_by_role("button",name="Continue").click()
    pg.wait_for_selector("text=By creating an account you agree"); ck("register shows consent links",pg.get_by_role("link",name="Terms").count()>=1 and pg.get_by_role("link",name="Privacy Policy").count()==1)
    pg.goto("http://localhost:3100/"); pg.evaluate("localStorage.setItem('token','t')"); pg.goto("http://localhost:3100/profile"); pg.wait_for_selector("text=Delete my account")
    pg.get_by_role("button",name="Delete my account").click(); pg.wait_for_selector("text=This cannot be undone")
    ck("button disabled until password typed",pg.get_by_role("button",name="Delete everything").is_disabled())
    pg.get_by_label("Type your password to confirm").fill("wrongpass1"); st["bad"]=True; pg.get_by_role("button",name="Delete everything").click(); pg.wait_for_selector("text=That password is not right")
    ck("wrong password explained, still signed in",pg.evaluate("localStorage.getItem('token')")=="t")
    st["bad"]=False; pg.get_by_role("button",name="Delete everything").click(); pg.wait_for_url("http://localhost:3100/")
    ck("delete sends password, then signs out",json.loads([c for c in calls if c[0]=="DELETE"][-1][2])=={"password":"wrongpass1"} and pg.evaluate("localStorage.getItem('token')") is None)
    pg.goto("http://localhost:3100/profile"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_selector("text=Delete my account"); pg.get_by_role("button",name="Delete my account").click(); pg.get_by_role("button",name="Keep my account").click()
    ck("can back out",pg.get_by_text("This cannot be undone").count()==0)
    b.close()
print("LAUNCH UI OK")
