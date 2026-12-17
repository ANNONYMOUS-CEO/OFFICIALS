import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
MEMBERS=[{"username":"owner","full_name":"Olu Owner","status":"active","owner":True,"role":"admin"},
 {"username":"hrperson","full_name":"Hauwa HR","status":"active","owner":False,"role":"hr"},
 {"username":"apr","full_name":"Ade Approver","status":"active","owner":False,"role":"approver"}]
def run(role,admin):
    calls=[]
    def route(r):
        q=r.request; u=urlparse(q.url)
        if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
        calls.append((q.method,u.path,q.post_data))
        def ok(b): r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
        if u.path=="/companies/c1": return ok({"id":"c1","name":"Acme","stamp":None,"is_admin":admin,"my_role":role,"can_hire":role in("admin","hr"),"can_stamp":False,"members":MEMBERS})
        if u.path=="/companies/c1/letters": return ok([])
        if u.path=="/notifications/count": return ok({"notifications":0,"messages":0})
        ok({})
    ctx=b.new_context(viewport={"width":1100,"height":900}); pg=ctx.new_page(); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/company/c1"); pg.wait_for_selector("h1"); pg.wait_for_timeout(500)
    return pg,calls,ctx
def ck(n,c):
    print(("PASS " if c else "FAIL ")+n); c or sys.exit(1)
with sync_playwright() as p:
    b=p.chromium.launch()
    pg,calls,ctx=run("admin",True)
    ck("admin sees role pickers for others only",pg.locator("select[aria-label^='Role of']").count()==2)
    ck("role badges shown",pg.get_by_text("HR",exact=True).count()>=1 and pg.get_by_text("Approver",exact=True).count()>=1)
    ck("admin sees invite role + stamp + jobs",pg.get_by_label("Their role").count()==1 and pg.get_by_role("heading",name="Company stamp").count()==1 and pg.get_by_role("link",name="Jobs and hiring").count()==1)
    pg.locator("select[aria-label='Role of apr']").select_option("hr"); pg.wait_for_timeout(500)
    ck("changing role calls API",any(c[0]=="PUT" and c[1]=="/companies/c1/members/apr/role" and json.loads(c[2])=={"role":"hr"} for c in calls))
    pg.screenshot(path="/tmp/shot.png"); ctx.close()
    pg,calls,ctx=run("hr",False)
    ck("HR sees Jobs and hiring link",pg.get_by_role("link",name="Jobs and hiring").count()==1)
    ck("HR can invite but cannot pick roles",pg.get_by_text("Send invitation").count()==1 and pg.get_by_label("Their role").count()==0)
    ck("HR has no role pickers or stamp",pg.locator("select").count()==0 and pg.get_by_role("heading",name="Company stamp").count()==0)
    ctx.close()
    pg,calls,ctx=run("member",False)
    ck("member has no jobs, invite or stamp",pg.get_by_role("link",name="Jobs and hiring").count()==0 and pg.get_by_text("Send invitation").count()==0 and pg.get_by_role("heading",name="Company stamp").count()==0)
    b.close()
print("ROLE UI OK")
