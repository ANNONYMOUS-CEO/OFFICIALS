import re, json
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
SENT=[]; MINE=[]
DOC=">> 22 December 2026\n\n**__NOTICE TO QUIT__**\n\nTake notice that [Tenant name] must leave.\n\nYours faithfully,\n\n[Your name]"
def route(r):
    q=r.request; P=urlparse(q.url).path
    if "localhost:3100" in q.url: return r.continue_()
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    js=lambda o,s=200: r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(o))
    if P=="/docs/plan":
        SENT.append(("plan",json.loads(q.post_data))); return js({"title":"Quit notice","sections":[{"label":"Tenant's name","hint":"Who","long":False},{"label":"Reason","hint":"Why","long":True},{"label":"Date it takes effect","hint":"","long":False}]})
    if P=="/docs/restructure":
        SENT.append(("re",json.loads(q.post_data))); return js({"text":DOC,"left_today":28})
    if P=="/me/doc-templates" and q.method=="GET": return js({"items":MINE})
    if P=="/me/doc-templates" and q.method=="POST":
        b=json.loads(q.post_data); t={"id":"t1","name":b["name"],"sections":b["sections"]}; MINE.append(t); return js(t)
    if P.startswith("/me/doc-templates/") and q.method=="DELETE": MINE.clear(); return js({"ok":True})
    js({})
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":860}); pg=ctx.new_page(); errs=[]
    pg.on("dialog", lambda d: d.accept()); pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.route("**/*",route)
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload()
    ck("opens on a list, not the page", pg.get_by_text("Type a document").count()>=1 and pg.locator(".paper").is_hidden())
    names=["Formal letter","Informal letter","Job application","Covering letter","Memorandum","Tenancy agreement","Quit notice"]
    ck("list has the letters, memo, tenancy and quit notice", all(pg.get_by_role("button",name=re.compile("^▤ "+n)).count()==1 for n in names))
    ck("Create your own and Ask for a guide are there", pg.get_by_role("button",name=re.compile("Create your own template")).count()==1 and pg.get_by_role("button",name=re.compile("Ask for a guide")).count()==1)
    # create own
    pg.get_by_role("button",name=re.compile("Create your own template")).click()
    pg.get_by_placeholder("For example: Site visit report").fill("Site visit report")
    pg.get_by_label("Section 1 name").fill("Site name"); pg.get_by_role("button",name="＋ Add a section").click(); pg.get_by_label("Section 2 name").fill("What I saw")
    pg.get_by_role("button",name="Save for later").click(); pg.wait_for_timeout(500)
    ck("saved template appears in My templates", pg.get_by_role("button",name=re.compile("Site visit report")).count()>=1 and len(MINE)==1 and [s["label"] for s in MINE[0]["sections"]]==["Site name","What I saw"])
    # use it by asking
    pg.get_by_role("button",name=re.compile("Site visit report")).first.click()
    pg.get_by_role("button",name=re.compile("Ask me, one part at a time")).click()
    ck("first question is my own section", pg.get_by_text("Site name").count()>=1)
    pg.get_by_role("dialog").locator("textarea,input").first.fill("Gwarinpa plot 4"); pg.get_by_role("button",name="Next →").click()
    pg.get_by_role("dialog").locator("textarea,input").first.fill("A fenced plot"); pg.get_by_role("button",name=re.compile("Finish and preview|Next →")).click(); pg.wait_for_timeout(300)
    if pg.get_by_role("button",name=re.compile("Put them in as I wrote them")).count(): pg.get_by_role("button",name=re.compile("Put them in as I wrote them")).click()
    pg.wait_for_timeout(800)
    body=pg.locator(".paper .body"); t=body.inner_text()
    ck("answers land under my section names", "Site visit report" in t and "Site name" in t and "Gwarinpa plot 4" in t and "What I saw" in t and "A fenced plot" in t)
    ck("preview opens after finishing", pg.get_by_role("dialog",name=re.compile("Preview",re.I)).count()>=1)
    pg.get_by_role("dialog",name=re.compile("Preview",re.I)).get_by_role("button",name=re.compile("Close|Back|✕")).first.click(); pg.wait_for_timeout(300)
    # back to list, delete
    pg.get_by_role("button",name="Templates").click()
    pg.get_by_role("button",name=re.compile("Delete")).first.click(); pg.wait_for_timeout(400)
    ck("deleting removes it", len(MINE)==0 and pg.get_by_role("button",name=re.compile("Site visit report")).count()==0)
    # guide
    pg.get_by_role("button",name=re.compile("Ask for a guide")).click()
    pg.get_by_label("What do you want to write?").fill("I want to write a quit notice to my tenant")
    pg.get_by_role("button",name=re.compile("Show me what it needs")).click(); pg.wait_for_selector("text=What this document needs",timeout=5000)
    ck("guide sent my words and shows its sections", SENT[-1][0]=="plan" and "quit notice" in SENT[-1][1]["want"] and pg.get_by_label("Section 3 name").input_value()=="Date it takes effect")
    pg.get_by_role("button",name="Delete section 3").click(); pg.get_by_label("Section 2 name").fill("Reason for the notice")
    ck("I can delete and rename sections", pg.get_by_label("Section 3 name").count()==0 and pg.get_by_label("Section 2 name").input_value()=="Reason for the notice")
    pg.get_by_role("button",name="Use without saving").click()
    pg.get_by_role("button",name=re.compile("Ask me, one part at a time")).click()
    pg.get_by_role("dialog").locator("textarea,input").first.fill("Mr Bello"); pg.get_by_role("button",name="Next →").click()
    pg.get_by_role("dialog").locator("textarea,input").first.fill("Rent unpaid"); pg.get_by_role("button",name="Next →").click()
    ck("last step offers Write it properly", pg.get_by_role("button",name=re.compile("Write it properly")).count()==1)
    pg.get_by_role("button",name=re.compile("Write it properly")).click(); pg.wait_for_timeout(1200)
    re_=[s for s in SENT if s[0]=="re"][-1][1]
    ck("my details were sent to the helper", "Mr Bello" in re_["text"] and "Rent unpaid" in re_["text"])
    pg.get_by_role("dialog",name=re.compile("Preview",re.I)).get_by_role("button",name=re.compile("Close|Back|✕")).first.click(); pg.wait_for_timeout(300)
    ck("the finished document is on the page with a closing", "NOTICE TO QUIT" in pg.locator(".paper .body").inner_text() and "Yours faithfully" in pg.locator(".paper .body").inner_text())
    ck("no page errors", not errs); print(errs)
    b.close()
print("ALL PASS" if ok else "SOME FAILED")
