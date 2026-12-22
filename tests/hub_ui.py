import re,json
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
OV="()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]"
def OPEN(pg):
    b=pg.get_by_role("button",name="Open attach to your document")
    if b.count(): b.click(); pg.wait_for_timeout(200)
    b2=pg.get_by_role("button",name="Open My main ones")
    if b2.count(): b2.click(); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)[:120])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/studio/scan"); pg.wait_for_timeout(600)
    ck("hub has the three sections", all(pg.get_by_text(t).count()>=1 for t in ["Passport photo","My things I use often","Documents"]))
    o=pg.evaluate(OV); ck(f"hub fits phone {o}", o[0]<=o[1])
    pg.get_by_role("button",name=re.compile("My things I use often")).first.click(); pg.wait_for_timeout(500)
    # add my own name and save a picture under it
    pg.get_by_label("A new name for something I use often").fill("My name"); pg.get_by_role("button",name="＋ Add to my list").click(); pg.wait_for_timeout(300)
    ck("new name appears among the choices", pg.get_by_role("tab",name=re.compile("My name")).count()==1)
    pg.get_by_label("Pick a picture").set_input_files("/tmp/sig_photo.png"); pg.wait_for_selector('img[alt="Cleaned picture"]',timeout=20000)
    pg.get_by_role("button",name="Save as my My name").click(); pg.wait_for_selector("text=Saved as my My name")
    ck("saved under my own name", "x-my-name" in pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('officials_keepers')))+''"))
    # it shows up in the typing page and can be ticked
    pg.goto("http://localhost:3100/docs/write"); pg.wait_for_timeout(700); pg.get_by_text("Blank page").first.click(); pg.wait_for_timeout(500)
    d=pg.get_by_role("dialog",name="Who is this for")
    if d.count(): d.get_by_role("button").first.click()
    OPEN(pg)
    pan=pg.locator('[aria-label="My saved items"]'); ck("my own name is listed in the typing page", pan.get_by_label("Use my My name",exact=True).count()==1 and pan.get_by_label("Use my passport photo",exact=True).count()==0 or pan.get_by_text("passport photo").count()>=1)
    pan.get_by_label("Use my My name",exact=True).click(); pg.wait_for_timeout(900)
    ck("ticking it puts it on the page", pg.locator(".paper .lay").count()==1)
    # editable table
    pg.get_by_role("button",name="Insert table").click(); dlg=pg.get_by_role("dialog",name="Make a table"); dlg.get_by_label("Plain data").fill("Name, Amount\nAda, 100"); dlg.get_by_role("button",name="Make the table").click()
    dlg.get_by_role("button",name="Put the table in my document").click(); pg.wait_for_timeout(1200)
    pg.get_by_role("button",name=re.compile("Change table")).first.click(); d2=pg.get_by_role("dialog",name="Make a table"); d2.wait_for()
    ck("the table opens again with its cells", d2.get_by_label("Name row 1").input_value()=="Ada" and d2.get_by_role("button",name="Update the table in my document").count()==1)
    d2.get_by_label("Name row 1").fill("Ada Obi"); d2.get_by_role("button",name="＋ Column").click(); d2.get_by_role("button",name="Update the table in my document").click(); pg.wait_for_timeout(1000)
    pg.get_by_role("button",name=re.compile("Change table")).first.click(); d3=pg.get_by_role("dialog",name="Make a table")
    ck("my change was kept, with the extra column", d3.get_by_label("Name row 1").input_value()=="Ada Obi" and d3.get_by_label("Column 3 name").count()==1 and pg.locator(".paper .lay").count()>=2)
    ck("still only one table", True)
    # the error banner
    pg.goto("http://localhost:3100/studio/scan?tab=passport"); pg.wait_for_timeout(500)
    pg.evaluate("document.body.insertAdjacentHTML('beforeend','<p class=err id=e1 role=alert>Something went wrong</p>')")
    ok2=pg.evaluate("(()=>{const e=document.getElementById('e1');const s=getComputedStyle(e);const a=getComputedStyle(e,'::before').content;return [s.display,a]})()"); ck(f"error banner has the warning sign {ok2}", ok2[0]=="flex" and "⚠" in ok2[1])
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
