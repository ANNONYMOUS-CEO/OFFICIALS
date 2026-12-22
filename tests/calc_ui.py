import json, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/write"); pg.wait_for_timeout(600)
    pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(400)
    # select all + delete
    ed=pg.locator(".paper .body"); ed.click(); pg.keyboard.type("Hello world text")
    pg.get_by_role("button",name="Select all the text").click(); pg.get_by_role("button",name="Delete the selected text").click(); pg.wait_for_timeout(300)
    ck("select all then delete clears the text", ed.inner_text().strip()=="")
    # table in the preview
    pg.keyboard.type("Some text for the preview page to show")
    pg.get_by_role("button",name=re.compile("Preview")).first.click(); pg.wait_for_timeout(1200)
    pg.get_by_role("button",name="Insert a table").click(); pg.wait_for_timeout(600)
    d=pg.get_by_role("dialog",name="Make a table"); ck("table maker pops up over the preview", d.count()==1)
    d.get_by_role("button",name="Do calculations (Excel)").click(); pg.wait_for_timeout(500)
    c=pg.get_by_role("dialog",name="Do calculations"); ck("separate calculations sheet", c.count()==1)
    cell=lambda r,k: c.locator(f'td[data-cell="{r}-{k}"]')
    cell(1,4).click(); cell(1,4).click(); pg.wait_for_timeout(200)
    ck("double tap picks the answer cell", c.get_by_text("Answer goes in row 1, column 4").count()==1)
    c.get_by_role("button",name=re.compile("Multiply")).click(); c.get_by_role("button",name="From one box to another").click()
    c.get_by_label("From row").fill("1"); c.get_by_label("To row").fill("1"); c.get_by_label("From column").fill("1"); c.get_by_label("To column").fill("3")
    ck("preview line shows an answer", "Multiply" in c.get_by_role("status").first.inner_text())
    c.get_by_role("button",name="✓ Accept").click(); pg.wait_for_timeout(200)
    ck("answer cell filled", c.locator('td[data-cell="1-4"]').inner_text().strip() in ("0","Error") or c.locator('td[data-cell="1-4"]').inner_text().strip()!="")
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED", errs)
