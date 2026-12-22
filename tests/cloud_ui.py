import json, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
STORE={}
def route(r):
    q=r.request
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    P=q.url.split("8000")[1].split("?")[0]; js=lambda o,s=200: r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(o))
    if P=="/cloud/files": return js({"items":[{"kind":k,"id":i,"name":v["name"],"updated":"2026-12-22T12:00:00Z","size":len(v["data"])} for (k,i),v in STORE.items()],"used":sum(len(v["data"]) for v in STORE.values()),"quota":50*1024*1024})
    m=re.match(r"/cloud/files/(doc|clip)/(\w+)$",P)
    if m:
        key=(m.group(1),m.group(2))
        if q.method=="PUT": STORE[key]=json.loads(q.post_data); return js({"ok":True,"used":1000,"quota":50*1024*1024})
        if q.method=="GET": return js({"data":STORE[key]["data"],"name":STORE[key]["name"]})
        if q.method=="DELETE": STORE.pop(key,None); return js({"ok":True})
    js({})
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900}); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_timeout(800)
    pg.get_by_text("Blank page").first.click(); pg.wait_for_timeout(500)
    if pg.get_by_role("dialog",name="Who is this for").count(): pg.get_by_role("dialog",name="Who is this for").get_by_role("button").first.click()
    pg.locator(".paper .body").click(); pg.keyboard.insert_text("Sales agreement for the Kubwa plot"); pg.wait_for_timeout(5200)
    pg.goto("http://localhost:3100/files"); pg.wait_for_selector("text=Cloud storage"); pg.wait_for_timeout(800)
    ck("cloud button is there", pg.get_by_role("button",name="☁ Save my files in the cloud").count()==1)
    ck("space bar shows the free allowance", "of 50 MB free space" in pg.content())
    ck("file shows it is only on this device", "Only on this device" in pg.content())
    pg.get_by_role("button",name="☁ Save my files in the cloud").click(); pg.wait_for_selector("text=Saved 1 file"); pg.wait_for_timeout(500)
    ck("saved to the cloud", len(STORE)==1 and "Sales agreement" in list(STORE.values())[0]["name"])
    ck("file now says In the cloud", "In the cloud" in pg.content())
    pg.get_by_role("button",name=re.compile("^Delete Sales")).click(); pg.wait_for_timeout(600)
    ck("deleted from this device", pg.get_by_text("No documents yet").count()==1)
    pg.get_by_role("button",name="Get my files from the cloud").click(); pg.wait_for_selector("text=Brought 1 file"); pg.wait_for_timeout(500)
    ck("the file came back from the cloud", pg.get_by_text("Sales agreement for the Kubwa plot").count()>=1)
    pg.get_by_role("button",name=re.compile("Remove Sales.*from the cloud")).click(); pg.wait_for_timeout(600); ck("removed from the cloud", len(STORE)==0)
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
