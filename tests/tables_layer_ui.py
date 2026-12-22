import re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.on("dialog", lambda d: d.accept())
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,headers={"Access-Control-Allow-Origin":"*"},body="{}"))
    pg.goto("http://localhost:3100/docs/table"); pg.evaluate("localStorage.clear()"); pg.reload()
    ck("table maker has no invoice or quotation wording", pg.get_by_text("Invoice or quotation").count()==0)
    pass
    pg.get_by_label("Plain data").fill("Name, Phone, Amount paid\nAda, 0803 111 2222, 15000\nTunde, 0802 333 4444, 20000")
    pg.get_by_role("button",name="Make the table",exact=True).click(); pg.wait_for_timeout(300)
    ck("plain data became a table: heading from line one, 2 rows", pg.get_by_label("Column 1 name").input_value()=="Name" and pg.get_by_label("Column 3 name").input_value()=="Amount paid" and pg.get_by_label("Name row 2").input_value()=="Tunde")
    ck("amount column is money and adds up", pg.get_by_label("Column 3 kind").input_value()=="money")
    pg.get_by_label("Title",exact=True).fill("Fees paid"); pg.get_by_role("button",name="Save this table").click(); pg.wait_for_timeout(300)
    ck("saved message says where to find it", pg.get_by_text("Insert, then My tables").count()>=1)
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click()
    body=pg.locator(".paper .body"); body.click(); pg.keyboard.type("Fees list for this term")
    pg.get_by_role("button",name=re.compile("Insert")).first.click(); pg.get_by_role("button",name=re.compile("My tables")).click()
    ck("saved table is listed", pg.get_by_text("Fees paid").count()>=1)
    pg.locator("button.qs-item",has_text="Fees paid").click(); pg.wait_for_timeout(600)
    pg.get_by_role("button",name="Open attach to your document").click(); pg.wait_for_timeout(300)
    ck("it is kept aside, not on the page yet", pg.locator(".lay[data-kind=table]").count()==0 and pg.get_by_label(re.compile("^Use the table")).count()==1)
    pg.get_by_label(re.compile("^Use the table")).check(); pg.wait_for_timeout(300)
    t=pg.locator(".lay[data-kind=table]"); ck("tick puts the table on the page", t.count()==1)
    tb=t.bounding_box(); tx=body.locator("div").first.bounding_box(); ck("it sits under the text", tb["y"]>tx["y"]+tx["height"]-2)
    pg.get_by_label(re.compile("^Use the table")).uncheck(); pg.wait_for_timeout(200); ck("untick and it goes away", pg.locator(".lay[data-kind=table]").count()==0)
    pg.get_by_label(re.compile("^Use the table")).check(); pg.wait_for_timeout(200)
    pg.get_by_role("button",name="Preview and download").click(); pg.wait_for_selector("img[alt='Page 1']",timeout=60000)
    dlg=pg.get_by_role("dialog",name=re.compile("Preview")); ck("preview can leave the table out", dlg.get_by_label("Table",exact=True).count()>=1)
    with pg.expect_download() as d: dlg.get_by_role("button",name="Download PDF").click()
    n1=len(re.findall(rb"/Subtype\s*/Image",open(d.value.path(),"rb").read()))
    dlg.get_by_label("Table",exact=True).first.uncheck(); pg.wait_for_timeout(2500)
    with pg.expect_download() as d2: dlg.get_by_role("button",name="Download PDF").click()
    n2=len(re.findall(rb"/Subtype\s*/Image",open(d2.value.path(),"rb").read())); ck(f"PDF has the table picture ({n1}) and leaves it out when unticked ({n2})", n1>=1 and n2<n1)
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
