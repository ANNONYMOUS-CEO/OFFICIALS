import json, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
CALLS=[]
def route(r):
    q=r.request
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    if "/docs/transcribe" in q.url:
        CALLS.append(json.loads(q.post_data)["out_lang"])
        b={"title":"Invoice","blocks":[{"t":"h","text":"INVOICE 2041"},{"t":"p","text":"Supply of cement to site"},{"t":"table","rows":[["Item","Qty","Price"],["Cement","20","4,500"],["Sand","3","12,000"]]}]}
    else: b={}
    r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
with sync_playwright() as p:
    br=p.chromium.launch(args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]); ctx=br.new_context(viewport={"width":412,"height":900},accept_downloads=True,permissions=["camera"]); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/studio/scan?tab=convert"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_timeout(600)
    ck("convert tab has no PDF shelf", pg.get_by_label("My PDFs").count()==0)
    # many pages
    pg.get_by_role("button",name="Open the camera").click(); cam=pg.get_by_role("dialog",name="Camera: many pages"); cam.wait_for(); pg.wait_for_timeout(3000)
    for i in range(3): cam.get_by_role("button",name="Snap this page").click(); pg.wait_for_timeout(900)
    ck("snapped pages are counted", cam.get_by_role("button",name=re.compile("Done \\(\\d\\)")).count()==1)
    cam.get_by_role("button",name=re.compile("Done \\(")).click(); pg.wait_for_selector('img[alt^="Page 1 of 3"]',timeout=30000)
    ck("all three come back as pages", pg.get_by_role("button",name=re.compile("^Page \\d$")).count()==3)
    # one page mode
    pg.get_by_role("button",name="One page",exact=True).click(); pg.get_by_role("button",name="Open the camera").click(); c1=pg.get_by_role("dialog",name="Camera: one page"); c1.wait_for(); pg.wait_for_timeout(1500)
    c1.get_by_role("button",name="Snap this page").click(); pg.wait_for_selector('img[alt^="Page 4 of 4"]',timeout=30000)
    ck("one-page mode closes after one picture and adds it", c1.count()==0 and pg.get_by_role("button",name=re.compile("^Page \\d$")).count()==4)
    # Word
    pg.get_by_label("Write the result in").select_option("Hausa")
    with pg.expect_download(timeout=60000) as dl: pg.get_by_role("button",name="📝 Word (.docx)").click()
    d=dl.value; path=d.path(); d.save_as("/tmp/conv_test.docx"); ck("Word file downloads", d.suggested_filename.endswith(".docx") and open(path,"rb").read(2)==b"PK")
    ck("every page was read, in the language asked", len(CALLS)==4 and set(CALLS)=={"Hausa"})
    # cached: Excel does not read again
    with pg.expect_download(timeout=60000) as dx: pg.get_by_role("button",name="📊 Excel (.xlsx)").click()
    dx.value.save_as("/tmp/conv_test."+("xlsx" if dx.value.suggested_filename.endswith("xlsx") else "zip"))
    ck("Excel downloads without reading again", dx.value.suggested_filename.endswith((".xlsx",".zip")) and len(CALLS)==4)
    pg.get_by_role("button",name="🔤 Just the text").click(); pg.wait_for_selector('textarea[aria-label="The text I read"]')
    ck("text shows what was read", "Supply of cement" in pg.get_by_label("The text I read").input_value())
    pg.get_by_role("button",name="✍ Open in the typing page").click(); pg.wait_for_url("**/docs/write**",timeout=20000); pg.wait_for_timeout(1500)
    t=pg.locator(".paper .body").inner_text(); ck("typing page opens with the scanned words", "Supply of cement" in t and "Cement" in t)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED",errs)
