import json, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    q=r.request; P=q.url.split("8000")[1].split("?")[0]
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    b={}
    if P=="/docs/restructure": b={"text":"**Request for leave**\n\nI would like to request leave from the 8th to the 20th of October.","left_today":5}
    r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900}); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_timeout(800)
    pg.get_by_text("Formal letter").first.click(); pg.wait_for_timeout(400)
    dlg=pg.get_by_role("dialog",name="Templates"); dlg.get_by_text("Ask me, one part at a time").click()
    dlg.locator("textarea").first.fill("I live at number 90 Wuse Zone 2 Abuja"); dlg.get_by_role("button",name="Next →").click(); pg.wait_for_timeout(200)
    sug=dlg.get_by_role("group",name="Suggestion"); ck("card shown", sug.count()==1 and "90 Wuse Zone 2 Abuja" in sug.inner_text())
    dlg.get_by_role("button",name="No, keep mine").click(); pg.wait_for_timeout(300)
    ck("moved on without the card", dlg.get_by_role("group",name="Suggestion").count()==0)
    dlg.get_by_role("button",name="← Back").last.click(); pg.wait_for_timeout(200)
    ck("my own words stayed in the box", dlg.locator("textarea").first.input_value()=="I live at number 90 Wuse Zone 2 Abuja")
    dlg.get_by_role("button",name="Next →").click(); pg.wait_for_timeout(200)
    ck("not asked again for the same words", dlg.get_by_role("group",name="Suggestion").count()==0)
    # whole-document check from the preview
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.wait_for_timeout(500)
    ed=pg.locator("[contenteditable=true]").first; ed.click(); pg.keyboard.type("i want leave from 8 to 20 october because my sister is getting married and i will come back after that")
    pg.get_by_role("button",name=re.compile("Preview")).first.click(); pg.wait_for_timeout(800)
    btn=pg.get_by_role("button",name="Check the suggested output"); ck("button in the preview", btn.count()==1 and "AI" not in btn.inner_text())
    btn.click(); pg.wait_for_timeout(800)
    d=pg.get_by_role("dialog",name="Suggested output"); print("DBG",1); ck("suggested words shown", "Request for leave" in d.inner_text())
    d.get_by_role("button",name="Mine",exact=True).click(); ck("can switch to mine", "i want leave" in d.inner_text())
    d.get_by_role("button",name="No, keep mine").click(); pg.wait_for_timeout(500)
    ck("keeping mine leaves the text", "i want leave" in ed.inner_text() and "Request for leave" not in ed.inner_text())
    pg.get_by_role("button",name="Check the suggested output").click(); pg.wait_for_timeout(800)
    pg.get_by_role("dialog",name="Suggested output").get_by_role("button",name="✓ Use the suggested").click(); pg.wait_for_timeout(800)
    ck("suggested text is now in the document", "Request for leave" in pg.locator("[contenteditable=true]").first.inner_text())
    ck("no page errors", not errs)
    print("ALL PASS" if ok else "SOME FAILED", errs)
