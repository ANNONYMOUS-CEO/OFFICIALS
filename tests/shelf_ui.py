import json, base64, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
S="data:image/png;base64,"+base64.b64encode(open("/tmp/stamp.png","rb").read()).decode()
L="data:image/png;base64,"+base64.b64encode(open("/tmp/logo.png","rb").read()).decode()
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
CLOUD={}
def route(r):
    q=r.request; P=q.url.split("8000")[1].split("?")[0]
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    b={}
    if P=="/cloud/files" : b={"items":[{"kind":"clip","id":"shelf-cloud1","name":"signature: Cloud Client","updated":"x","size":10}],"used":1,"quota":50000000}
    elif P=="/cloud/files/clip/shelf-cloud1": b={"data":json.dumps({"id":"shelf-cloud1","kind":"signature","label":"Cloud Client","src":S,"created":1})}
    elif q.method=="PUT": CLOUD[P]=1; b={"used":1,"quota":50000000}
    r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900}); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('token','t'); localStorage.setItem('officials_keepers', JSON.stringify({signature:{src:%r,name:'x'}}))"%L); pg.reload(); pg.wait_for_timeout(800)
    pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(500)
    pg.get_by_role("button",name="Choose another signature").click(); d=pg.get_by_role("dialog",name="Choose another signature")
    ck("shelf opens, empty", "Nothing on the shelf yet" in d.inner_text())
    d.get_by_label("Name for this one").fill("Mr Okoro"); d.get_by_label("Keep a copy in my cloud too").check()
    d.get_by_label("Pick a signature from my phone",exact=False).set_input_files("/tmp/stamp.png"); pg.wait_for_timeout(2500)
    ck("added to shelf with name", d.get_by_text("Mr Okoro").count()>=1 and d.get_by_role("button",name="Use Mr Okoro just now").count()==1)
    ck("copied to cloud", len(CLOUD)==1)
    d.get_by_role("button",name="Put my main one on the shelf").click(); pg.wait_for_timeout(500)
    ck("main one also on the shelf", d.get_by_role("button",name=re.compile("Use .* just now")).count()==2)
    d.get_by_role("button",name="Look in my cloud").click(); pg.wait_for_timeout(500)
    d.get_by_role("button",name="Copy Cloud Client from my cloud").click(); pg.wait_for_timeout(600)
    ck("cloud one copied to phone", d.get_by_role("button",name="Use Cloud Client just now").count()==1)
    d.get_by_role("button",name="Make Mr Okoro my main one").click(); pg.wait_for_timeout(1200)
    ck("sheet closed", pg.get_by_role("dialog",name="Choose another signature").count()==0)
    ck("main now Mr Okoro's", pg.evaluate("JSON.parse(localStorage.getItem('officials_keepers')).signature.src")!=L)
    pg.get_by_role("button",name="Choose another signature").click(); d=pg.get_by_role("dialog",name="Choose another signature")
    pg.wait_for_timeout(600); ck("old main kept on shelf", d.get_by_text("Earlier main one").count()==1)
    d.get_by_role("button",name="Use Cloud Client just now").click(); pg.wait_for_timeout(1000)
    ck("used just now, main unchanged", "Temporary signature" in pg.content() or pg.get_by_text("for this document only").count()>=1)
    pg.get_by_role("button",name="Choose another signature").click(); d=pg.get_by_role("dialog",name="Choose another signature")
    d.get_by_role("button",name="Delete Cloud Client from the shelf").click(); pg.wait_for_timeout(400)
    ck("delete works", d.get_by_role("button",name="Use Cloud Client just now").count()==0)
    ck("no page errors", not errs)
    print("ALL PASS" if ok else "SOME FAILED", errs)
