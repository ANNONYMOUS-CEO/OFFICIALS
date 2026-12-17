import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
state={"verified":False,"required":True,"verify_ok":True}; calls=[]
def route(r):
    q=r.request; u=urlparse(q.url)
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    calls.append((q.method,u.path,q.post_data))
    def out(b,s=200): r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(b))
    if u.path=="/me": return out({"username":"ada","photo":None,"account_type":"individual","profile":{"full_name":"Ada"},"email_verified":state["verified"],"verification_required":state["required"]})
    if u.path=="/email/verify": return out({"ok":True}) if state["verify_ok"] else out({"detail":"This link has expired or was already used. Ask for a new one from your account page."},400)
    if u.path=="/notifications/count": return out({"notifications":0,"messages":0})
    out({"ok":True})
def ck(n,c):
    print(("PASS " if c else "FAIL ")+n); c or sys.exit(1)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":420,"height":800}); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/account"); pg.wait_for_selector(".tl")
    ck("banner shown when required and unverified",pg.get_by_text("Confirm your email").count()==1)
    pg.get_by_role("button",name="Send the link again").click(); pg.wait_for_selector("text=Sent. Check your inbox")
    ck("resend calls the API",any(c[1]=="/email/resend" and c[0]=="POST" for c in calls)); pg.screenshot(path="/tmp/shot.png")
    pg.goto("http://localhost:3100/profile"); pg.wait_for_selector("text=Your profile"); ck("banner also on profile",pg.get_by_text("Confirm your email").count()==1)
    state["verified"]=True; pg.goto("http://localhost:3100/account"); pg.wait_for_selector(".tl"); ck("banner hidden once verified",pg.get_by_text("Confirm your email").count()==0)
    state["verified"]=False; state["required"]=False; pg.goto("http://localhost:3100/account"); pg.wait_for_selector(".tl"); ck("banner hidden when email is not set up",pg.get_by_text("Confirm your email").count()==0)
    pg.goto("http://localhost:3100/confirm-email?token="+"a"*43); pg.wait_for_selector("text=Email confirmed")
    ck("confirm posts the token",json.loads([c for c in calls if c[1]=="/email/verify"][-1][2])=={"token":"a"*43}); ck("secret removed from address bar",pg.url.endswith("/confirm-email"))
    pg.screenshot(path="/tmp/shot.png")
    state["verify_ok"]=False; pg.goto("http://localhost:3100/confirm-email?token="+"b"*43); pg.wait_for_selector("text=We could not confirm it")
    ck("expired link explained",pg.get_by_text("expired or was already used").count()==1)
    pg.goto("http://localhost:3100/confirm-email"); pg.wait_for_selector("text=We could not confirm it"); ck("missing token explained",pg.get_by_text("not complete").count()==1)
    b.close()
print("VERIFY UI OK")
