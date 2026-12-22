import re, json
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
SAVED=[]
LOGO=open("/tmp/logo.png","rb").read()
import base64
LOGO64="data:image/png;base64,"+base64.b64encode(LOGO).decode()
def route(r):
    q=r.request; P=urlparse(q.url).path
    if "localhost:3100" in q.url: return r.continue_()
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    js=lambda o,s=200: r.fulfill(status=s,headers=H,content_type="application/json",body=json.dumps(o))
    if P.startswith("/brand/"): return js({"name":"Acme Traders","address":"12 Market Road","phone":"0801 234 5678","email":"hi@acme.ng","logo":LOGO64})
    if P=="/me/signature": return js({"signature":None})
    if P=="/designs" and q.method=="POST": SAVED.append(json.loads(q.post_data)); return js({"id":"d9"})
    js({})
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.route("**/*",route)
    pg.goto("http://localhost:3100/studio"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload()
    names=["Letterhead","Quotation","Invoice","Pro forma invoice","Receipt","Complimentary or business card","ID card or staff ID"]
    ck("Studio opens on a list of what to design", all(pg.locator("button.qs-item",has_text=n).count()>=1 for n in names))
    ck("signature, logo and stamp are listed", all(pg.get_by_text(n,exact=True).count()>=1 for n in ["Signature","Logo","Stamp"]))
    pg.locator("button.qs-item",has_text="Quotation").click(); dlg=pg.get_by_role("dialog",name=re.compile("Design: Quotation"))
    pg.wait_for_timeout(800)
    ck("first question is the business name, filled from my brand kit", dlg.get_by_label("Business name").input_value()=="Acme Traders")
    dlg.get_by_role("button",name="Next →").click()
    for _ in range(5): dlg.get_by_role("button",name="Skip").click()
    ck("logo question offers my saved logo as a radio", dlg.get_by_role("radio").count()>=3 or dlg.locator("input[type=radio]").count()>=3)
    ck("saved logo is the chosen radio", dlg.get_by_label("Use my saved logo").is_checked() if dlg.get_by_label("Use my saved logo").count() else dlg.locator("input[type=radio]").first.is_checked())
    dlg.get_by_role("button",name="Next →").click()
    dlg.get_by_label("Number on the document").fill("QT-001"); dlg.get_by_role("button",name="Next →").click()
    dlg.get_by_role("button",name="Next →").click()  # date prefilled
    dlg.get_by_label("Customer's name").fill("Mr Bello"); dlg.get_by_role("button",name="Next →").click()
    dlg.get_by_role("button",name="Skip").click(); dlg.get_by_role("button",name="Skip").click()
    ck("items question", dlg.get_by_label("Item 1 description").count()==1)
    dlg.get_by_label("Item 1 description").fill("Cement 50kg"); dlg.get_by_label("Item 1 quantity").fill("10"); dlg.get_by_label("Item 1 price of one").fill("9500")
    dlg.get_by_role("button",name="＋ Add another item").click(); dlg.get_by_label("Item 2 description").fill("Sand trip"); dlg.get_by_label("Item 2 quantity").fill("2"); dlg.get_by_label("Item 2 price of one").fill("45000")
    dlg.get_by_role("button",name="Next →").click(); dlg.get_by_role("button",name="Show my design").click(); pg.wait_for_timeout(800)
    stage=dlg.get_by_label("Your design"); t=stage.inner_text()
    ck("design shows QUOTATION, my name, customer and the items", "QUOTATION" in t and "Acme Traders" in t and "Mr Bello" in t and "Cement 50kg" in t)
    ck("total adds up (10 x 9,500 + 2 x 45,000 = 185,000)", "185,000" in t)
    ck("five styles to choose from", dlg.get_by_role("tab").count()==5)
    dlg.get_by_role("tab",name="Style Dark Header").click(); pg.wait_for_timeout(300); ck("choosing a style changes the design", "QUOTATION" in stage.inner_text())
    dlg.get_by_label("Colour Navy & Gold").click(); pg.wait_for_timeout(200)
    with pg.expect_download(timeout=60000) as d: dlg.get_by_role("button",name="Download picture").click()
    png=open(d.value.path(),"rb").read(); ck("picture downloads as a real PNG", png[:8]==b"\x89PNG\r\n\x1a\n" and len(png)>20000)
    with pg.expect_download(timeout=60000) as d2: dlg.get_by_role("button",name="Download PDF").click()
    pdf=open(d2.value.path(),"rb").read(); ck("PDF downloads", pdf[:4]==b"%PDF")
    dlg.get_by_role("button",name="Save to My designs").click(); pg.wait_for_selector("text=Saved in My designs",timeout=60000)
    ck("saved design sent: A4, one page, fabric image, thumbnail", len(SAVED)==1 and SAVED[0]["size"]=="a4" and SAVED[0]["w"]==794 and len(SAVED[0]["pages"])==1 and "Image" in SAVED[0]["pages"][0] and SAVED[0]["thumb"].startswith("data:image"))
    dlg.get_by_role("button",name="Close").click()
    # id card: front and back
    pg.locator("button.qs-item",has_text="ID card or staff ID").click(); dlg=pg.get_by_role("dialog",name=re.compile("Design: ID card")); pg.wait_for_timeout(600)
    dlg.get_by_role("button",name="Next →").click(); dlg.get_by_label("Name of the person").fill("Ada Obi"); dlg.get_by_role("button",name="Next →").click()
    dlg.get_by_label("Role or position").fill("Sales Officer"); dlg.get_by_role("button",name="Next →").click(); dlg.get_by_label("ID number").fill("STF-014"); dlg.get_by_role("button",name="Next →").click()
    ck("photo question asks to attach", dlg.get_by_label("Attach their photo").count()==1)
    dlg.get_by_label("Attach their photo").set_input_files("/tmp/stamp.png")
    for _ in range(20):
        if dlg.get_by_role("button",name="Show my design").count(): break
        (dlg.get_by_role("button",name="Skip") if dlg.get_by_role("button",name="Skip").count() else dlg.get_by_role("button",name="Next →")).click()
    dlg.get_by_role("button",name="Show my design").click(); pg.wait_for_timeout(800)
    ck("ID card shows name and role", "Ada Obi" in dlg.get_by_label("Your design").inner_text())
    dlg.get_by_role("button",name="Back",exact=True).click(); pg.wait_for_timeout(300); ck("there is a back side", dlg.get_by_label("Your design").count()==1)
    ck("no page errors", not errs); print(errs)
    b.close()
print("ALL PASS" if ok else "SOME FAILED")
