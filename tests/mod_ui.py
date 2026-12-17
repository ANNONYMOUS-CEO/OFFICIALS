import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
st={"admin":True,"rows":[{"kind":"b","ref":"bad-shop","title":"Bad Shop","count":2,"reasons":["Takes money","Fake"],"hidden":False},{"kind":"jobs","ref":"j1","title":"Fake job (Acme)","count":1,"reasons":["advance fee scam"],"hidden":False}],"rep_err":None}; calls=[]
def route(r):
    q=r.request; u=urlparse(q.url)
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    calls.append((q.method,u.path,q.post_data))
    def out(b,s=200): r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(b))
    if u.path=="/me": return out({"username":"ada","photo":None,"account_type":"individual","profile":{"full_name":"Ada"},"is_admin":st["admin"],"email_verified":True,"verification_required":False})
    if u.path=="/admin/reports": return out(st["rows"]) if st["admin"] else out({"detail":"Admins only"},403)
    if u.path=="/admin/reports/decide":
        d=json.loads(q.post_data); st["rows"]=[x for x in st["rows"] if x["ref"]!=d["ref"] or d["action"]=="hide"]
        for x in st["rows"]:
            if x["ref"]==d["ref"]: x["hidden"]=True
        return out({"ok":True})
    if u.path=="/reports": return out({"detail":st["rep_err"]},422) if st["rep_err"] else out({"ok":True})
    if u.path=="/b/bad-shop/reviews": return out({"average":None,"count":0,"items":[],"mine":None,"next":None})
    if u.path=="/b/bad-shop": return out({"slug":"bad-shop","name":"Bad Shop","category":"","description":"d","items":[],"city":"","state":""})
    if u.path=="/u/bola": return out({"username":"bola","profile":{"full_name":"Bola"},"photo":None})
    if u.path.startswith("/jobs/j1"): return out({"id":"j1","title":"Fake job","description":"x","city":"","state":"","type":"gig","pay":"","status":"open","company_name":"Acme"})
    if u.path=="/notifications/count": return out({"notifications":0,"messages":0})
    out({"ok":True})
def ck(n,c):
    print(("PASS " if c else "FAIL ")+n); c or sys.exit(1)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":420,"height":800}); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
    # logged out: report sends to login
    pg.goto("http://localhost:3100/b/bad-shop"); pg.wait_for_selector("h1"); pg.get_by_role("button",name="Report this page").click(); pg.wait_for_url("**/login?next=%2Fb%2Fbad-shop")
    ck("logged-out reporter sent to log in, then back",True)
    pg.goto("http://localhost:3100/"); pg.evaluate("localStorage.setItem('token','t')")
    for path,label,kind,ref in [("/b/bad-shop","Report this page","b","bad-shop"),("/u/bola","Report this person","u","bola"),("/jobs/j1","Report this job","jobs","j1")]:
        pg.goto("http://localhost:3100"+path); pg.wait_for_selector("h1"); pg.get_by_role("button",name=label).click()
        pg.get_by_label("What is wrong?").fill("This is a scam"); pg.get_by_role("button",name="Send report").click(); pg.wait_for_selector("text=Thank you. Our team")
        ck(f"report {kind} sent",json.loads([c for c in calls if c[1]=="/reports"][-1][2])=={"kind":kind,"ref":ref,"reason":"This is a scam"})
    st["rep_err"]="You cannot report yourself"; pg.goto("http://localhost:3100/u/bola"); pg.wait_for_selector("h1"); pg.get_by_role("button",name="Report this person").click()
    pg.get_by_label("What is wrong?").fill("test it"); pg.get_by_role("button",name="Send report").click(); pg.wait_for_selector("text=You cannot report yourself"); ck("server error shown",True)
    pg.goto("http://localhost:3100/account"); pg.wait_for_selector(".tl"); ck("admin link on account",pg.get_by_role("link",name="Review reports (admin)").count()==1)
    pg.goto("http://localhost:3100/admin"); pg.wait_for_selector("text=Bad Shop"); pg.screenshot(path="/tmp/shot.png")
    ck("both groups listed with counts",pg.get_by_text("2 reports").count()==1 and pg.get_by_text("1 report",exact=True).count()==1 and pg.get_by_text("advance fee scam").count()==1)
    pg.get_by_role("button",name="Hide it").first.click(); pg.wait_for_selector("text=Hidden"); ck("hide marks hidden, offers show again",pg.get_by_role("button",name="Show again").count()==1)
    pg.get_by_role("button",name="Dismiss").nth(1).click(); pg.wait_for_selector("text=Fake job",state="detached"); ck("dismiss removes group",pg.get_by_text("Fake job").count()==0)
    st["admin"]=False; pg.goto("http://localhost:3100/admin"); pg.wait_for_selector("text=moderators only"); ck("non-admin told",True)
    pg.goto("http://localhost:3100/account"); pg.wait_for_selector(".tl"); ck("no admin link for others",pg.get_by_role("link",name="Review reports (admin)").count()==0)
    b.close()
print("MOD UI OK")
