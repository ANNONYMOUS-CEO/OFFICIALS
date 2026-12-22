import json, base64, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    q=r.request
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900}); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_timeout(800)
    pg.get_by_text("Blank page").first.click(); pg.wait_for_timeout(500)
    if pg.get_by_role("dialog",name="Who is this for").count(): pg.get_by_role("dialog",name="Who is this for").get_by_role("button").first.click()
    pg.locator(".paper .body").click(); pg.keyboard.insert_text("Lease notes for the Garki shop"); pg.wait_for_timeout(5200)
    pg.goto("http://localhost:3100/files"); pg.wait_for_selector("text=Documents"); pg.wait_for_timeout(800)
    ck("the document was kept in My files by itself", pg.get_by_text("Lease notes for the Garki shop").count()>=1)
    ck("My files icon in the top bar", pg.locator('a[aria-label="My files"]').count()==1)
    pg.get_by_role("link",name="Open",exact=True).first.click(); pg.wait_for_selector(".paper .body"); pg.wait_for_timeout(800)
    ck("Open brings the document back to carry on", "Lease notes for the Garki shop" in pg.locator(".paper .body").inner_text())
    pg.locator(".paper .body").click(); pg.keyboard.press("Control+End"); pg.keyboard.insert_text(" more"); pg.wait_for_timeout(5200)
    pg.goto("http://localhost:3100/files"); pg.wait_for_timeout(800)
    ck("carrying on updates the same file, no duplicate", pg.get_by_role("link",name="Open",exact=True).count()==1)
    # copy a page as a picture, paste in another document
    pg.get_by_role("link",name="Open",exact=True).first.click(); pg.wait_for_selector(".paper .body"); pg.wait_for_timeout(500)
    pg.get_by_role("button",name="Preview").first.click(); pv=pg.get_by_role("dialog",name="Preview"); pv.wait_for(); pg.wait_for_timeout(2500)
    pv.get_by_role("button",name="📋 Copy this page as a picture").click(); pg.wait_for_timeout(800)
    ck("page copied as a picture", pv.get_by_text("Copied.").count()==1)
    pv.get_by_role("button",name="Close preview").click(); pg.wait_for_timeout(300)
    pg.get_by_role("button",name="Clear all").click(); pg.wait_for_timeout(400)
    pg.locator(".paper .body").click(); pg.get_by_role("button",name="＋ Insert").click(); pg.get_by_text("My copied pictures").click(); pg.wait_for_timeout(500)
    pg.locator(".sheet button.qs-item",has_text="page 1").first.click(); pg.wait_for_timeout(600)
    ck("pasted as a picture in another document", pg.locator(".paper .body img").count()==1)
    pg.goto("http://localhost:3100/files"); pg.wait_for_timeout(800)
    ck("copied picture is listed in My files", pg.get_by_text("Copied pictures").count()>=1 and pg.get_by_role("button",name=re.compile("Delete copied picture")).count()==1)
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
