import re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
OV="()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)[:120])); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/docs/table"); pg.wait_for_timeout(700); o=pg.evaluate(OV); ck(f"table page fits the phone {o}", o[0]<=o[1])
    pg.goto("http://localhost:3100/docs/write"); pg.wait_for_timeout(700); pg.get_by_text("Blank page").first.click(); pg.wait_for_timeout(500)
    d=pg.get_by_role("dialog",name="Who is this for")
    if d.count(): d.get_by_role("button").first.click()
    pg.locator(".paper .body").click(); pg.keyboard.insert_text("Here is the list of what was paid.")
    pg.get_by_role("button",name="Insert table").click(); dlg=pg.get_by_role("dialog",name="Make a table"); dlg.wait_for()
    o=pg.evaluate(OV); ck(f"table sheet fits the phone {o}", o[0]<=o[1])
    ck("table sheet content not wider than sheet", dlg.evaluate("e=>{const i=e.querySelector('.sheet-in');return i.scrollWidth<=i.clientWidth+1}"))
    dlg.get_by_label("Plain data").fill("Name, Amount paid\nAda, 15000\nTunde, 20000"); dlg.get_by_role("button",name="Make the table").click(); pg.wait_for_timeout(300)
    ck("rows made from my words", dlg.get_by_label("Name row 2").input_value()=="Tunde")
    dlg.get_by_role("button",name="＋ Row").click(); dlg.get_by_label("Name row 3").fill("Obi"); dlg.get_by_label("Amount paid row 3").fill("5000")
    dlg.get_by_role("button",name="＋ Column").click(); ck("column added", dlg.get_by_label("Column 3 name").count()==1)
    dlg.get_by_role("button",name="Put the table in my document").click(); pg.wait_for_timeout(1200)
    ck("sheet closes and the table is attached and ticked", pg.get_by_role("dialog",name="Make a table").count()==0 and pg.locator('.paper .lay[data-kind="table"], .paper .lay img[alt="Table"]').count()>=1)
    pg.get_by_role("button",name="Preview",exact=False).first.click(); pv=pg.get_by_role("dialog",name="Preview"); pv.wait_for(timeout=20000); pg.wait_for_timeout(2500)
    ck("preview has one page with the table box", pv.locator('[role=tab]').count()==1 and pv.locator("[data-box]").count()>=1)
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
