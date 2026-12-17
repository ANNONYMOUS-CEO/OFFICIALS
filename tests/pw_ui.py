import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
calls=[]; reset_ok=[True]
def route(r):
    q=r.request; u=urlparse(q.url)
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    calls.append((q.method,u.path,q.post_data))
    def out(b,s=200): r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(b))
    if u.path=="/password/reset": return out({"ok":True}) if reset_ok[0] else out({"detail":"This link has expired or was already used. Ask for a new one."},400)
    if u.path=="/me/password":
        d=json.loads(q.post_data); return out({"token":"newtok"}) if d["current"]=="oldpass123" else out({"detail":"Your current password is wrong"},403)
    if u.path=="/me": return out({"username":"ada","photo":None,"account_type":"individual","profile":{"full_name":"Ada"}})
    if u.path=="/notifications/count": return out({"notifications":0,"messages":0})
    out({"ok":True})
def ck(n,c):
    print(("PASS " if c else "FAIL ")+n); c or sys.exit(1)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":420,"height":800}); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/login"); pg.get_by_role("link",name="Forgot password?").click(); pg.wait_for_url("**/forgot")
    ck("forgot page has no site header",not pg.locator(".hdr").count())
    pg.fill("input[name=email]","ada@x.com"); pg.get_by_role("button",name="Send me the link").click(); pg.wait_for_selector("text=If that email has an Officials account")
    ck("forgot posts the email",any(c[1]=="/password/forgot" and json.loads(c[2])=={"email":"ada@x.com"} for c in calls))
    ck("message does not reveal if account exists","If that email" in pg.inner_text(".auth-card"))
    pg.screenshot(path="/tmp/shot.png")
    pg.goto("http://localhost:3100/reset?token="+"a"*43); pg.wait_for_selector("input[name=password]")
    ck("secret removed from address bar",pg.url=="http://localhost:3100/reset")
    pg.fill("input[name=password]","newpassword1"); pg.fill("input[name=again]","different123"); pg.get_by_role("button",name="Save new password").click()
    ck("mismatch caught before sending",pg.locator(".err").inner_text().startswith("The two passwords")) 
    ck("nothing sent on mismatch",not any(c[1]=="/password/reset" for c in calls))
    pg.fill("input[name=again]","newpassword1"); pg.evaluate("localStorage.setItem('token','old')"); pg.get_by_role("button",name="Save new password").click(); pg.wait_for_selector("text=Your password is changed")
    d=json.loads([c for c in calls if c[1]=="/password/reset"][-1][2]); ck("reset sends token and password",d=={"token":"a"*43,"password":"newpassword1"})
    ck("old session token cleared on this device",pg.evaluate("localStorage.getItem('token')") is None)
    pg.screenshot(path="/tmp/shot.png")
    reset_ok[0]=False
    pg.goto("http://localhost:3100/reset?token="+"b"*43); pg.wait_for_selector("input[name=password]"); pg.fill("input[name=password]","newpassword1"); pg.fill("input[name=again]","newpassword1"); pg.get_by_role("button",name="Save new password").click(); pg.wait_for_selector(".err")
    ck("expired link shows message and a way to get a new one",pg.get_by_role("link",name="Get a new link").count()==1)
    pg.goto("http://localhost:3100/reset"); pg.wait_for_selector(".err"); ck("missing token explained",pg.get_by_text("This link is not complete").count()==1)
    # change password inside the account
    pg.goto("http://localhost:3100/"); pg.evaluate("localStorage.setItem('token','tok1')"); pg.goto("http://localhost:3100/profile"); pg.wait_for_selector("text=Change password")
    btn=pg.get_by_role("button",name="Change password"); ck("change button disabled until filled",btn.is_disabled())
    pg.get_by_label("Current password").fill("wrongwrong"); pg.get_by_label("New password").fill("brandnew123"); btn.click(); pg.wait_for_timeout(500)
    ck("wrong current shows message",pg.get_by_text("Your current password is wrong").count()==1 and pg.evaluate("localStorage.getItem('token')")=="tok1")
    pg.get_by_label("Current password").fill("oldpass123"); btn.click(); pg.wait_for_timeout(500)
    ck("success stores the fresh token",pg.evaluate("localStorage.getItem('token')")=="newtok" and pg.get_by_text("Password changed").count()==1)
    ck("password fields cleared",pg.get_by_label("Current password").input_value()=="")
    b.close()
print("PASSWORD UI OK")
