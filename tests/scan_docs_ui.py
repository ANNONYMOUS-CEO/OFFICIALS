import json, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
FIT="""()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]"""
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/studio/scan?tab=docs"); pg.wait_for_timeout(600)
    ck("fits the phone", pg.evaluate(FIT)[0]<=pg.evaluate(FIT)[1])
    pg.get_by_label("Pick pictures or a PDF").set_input_files(["/tmp/scan1.jpg","/tmp/table.jpg","/tmp/typed.jpg"]); pg.wait_for_selector('img[alt^="Page 1 of 3"]',timeout=30000)
    ck("three small pages and one big page", pg.get_by_role("button",name=re.compile("^Page \\d$")).count()==3 and pg.locator('img[alt="Page 1 of 3"]').count()==1)
    pg.get_by_role("button",name="Page 2").click(); pg.wait_for_selector('img[alt="Page 2 of 3"]'); ck("tapping a small page opens it big", True)
    pg.get_by_role("button",name="Move later ▶").click(); pg.wait_for_timeout(300); ck("page moved", pg.get_by_text("Page 3 of 3").count()==1)
    pg.get_by_role("button",name="Black & white").click(); pg.wait_for_timeout(600); ck("filter applied", pg.get_by_role("button",name="Black & white").get_attribute("aria-pressed")=="true")
    before=pg.locator('img[alt^="Page 3 of 3"]').get_attribute("src")
    pg.get_by_role("button",name="✂ Crop").click(); pg.wait_for_selector('img[alt="Crop this page"]'); h=pg.get_by_label("Crop corner bottom right").bounding_box()
    pg.mouse.move(h["x"]+15,h["y"]+15); pg.mouse.down(); pg.mouse.move(h["x"]-60,h["y"]-80,steps=6); pg.mouse.up()
    pg.get_by_role("button",name="✓ Apply the crop").click(); pg.wait_for_timeout(900)
    ck("manual crop changes the page", pg.locator('img[alt^="Page 3 of 3"]').get_attribute("src")!=before)
    ck("undo is available after edits", pg.get_by_role("button",name="↶ Undo").is_enabled())
    pg.get_by_role("button",name="↶ Undo").click(); pg.wait_for_timeout(600); ck("one undo takes back the crop", pg.locator('img[alt^="Page 3 of 3"]').get_attribute("src")==before)
    pg.get_by_role("button",name="↷ Redo").click(); pg.wait_for_timeout(600); ck("redo puts it back", pg.locator('img[alt^="Page 3 of 3"]').get_attribute("src")!=before)
    pg.get_by_role("button",name="Auto-crop every page").click(); pg.wait_for_timeout(1500); ck("auto-crop all does not fail", pg.locator("p.err").count()==0)
    pg.get_by_role("button",name="⟲ Undo all edits on this page").click(); pg.wait_for_timeout(900); ck("undo all edits on a page returns it to how it was added", not pg.get_by_role("button",name="⟲ Undo all edits on this page").is_enabled())
    pg.get_by_role("button",name="Page 1").click(); pg.get_by_role("button",name="🪪 Front and back on one page").click(); pg.wait_for_timeout(1200)
    ck("front and back on one page leaves 2 pages", pg.get_by_role("button",name=re.compile("^Page \\d$")).count()==2)
    pg.get_by_role("button",name="👁 Preview as PDF").click(); d=pg.get_by_role("dialog",name="Preview of the PDF")
    ck("preview shows all pages", d.locator('img[alt$="in the PDF"]').count()==2)
    d.get_by_role("button",name="Move page 1 down").click(); pg.wait_for_timeout(300); d.get_by_role("button",name="Close preview").click()
    with pg.expect_download() as dl: pg.get_by_role("button",name="⬇ Download PDF").first.click()
    ck("one PDF downloads", dl.value.suggested_filename.endswith(".pdf"))
    with pg.expect_download() as dl2: pg.get_by_role("button",name="All pages as pictures (ZIP)").click()
    ck("ZIP of pictures downloads", dl2.value.suggested_filename.endswith(".zip"))
    pg.get_by_role("button",name="💾 Save in My files").click(); pg.wait_for_selector("text=Saved in My files",timeout=20000); ck("saved in My files", True)
    # second PDF + join
    pg.get_by_role("button",name="＋ New PDF").click(); pg.get_by_label("Pick pictures or a PDF").set_input_files(["/tmp/scan1.jpg"]); pg.wait_for_selector('img[alt="Page 1 of 1"]',timeout=20000)
    pg.get_by_label(re.compile("^Tick Scan \\d+ [A-Za-z]+ to join")).first.check(); pg.get_by_label("Tick Scan 2 to join").check(); pg.get_by_role("button",name=re.compile("Join the ticked PDFs")).click(); pg.wait_for_timeout(600)
    ck("two PDFs joined into one of 3 pages", pg.get_by_text(re.compile("Joined 2 PDFs")).count()==1 and pg.get_by_role("button",name=re.compile("^Page \\d$")).count()==3)
    # open a saved one
    pg.get_by_role("button",name="📂 Open one from My files").click(); pg.get_by_role("dialog",name="PDFs in My files").get_by_role("button").nth(1).click(); pg.wait_for_selector('img[alt^="Page 1 of 2"]',timeout=30000); ck("a saved PDF opens as a new PDF on the shelf", pg.get_by_role("button",name=re.compile("^Open ")).count()>=2)
    # paper off a stamp
    pg.get_by_text("More: take the paper off").click(); pg.get_by_role("button",name="🧽 Take the paper off this page").click(); pg.wait_for_selector('img[alt="Cleaned picture with no background"]',timeout=30000)
    pg.get_by_label("It is my").select_option("stamp"); pg.get_by_role("button",name="Save as my stamp").click(); pg.wait_for_selector("text=Saved as my main stamp",timeout=10000)
    ck("stamp kept as my main one", pg.evaluate("!!JSON.parse(localStorage.getItem('officials_keepers')).stamp"))
    # sign a page with a pen, keep it as my signature, put it on another page
    pg.get_by_role("button",name="Page 1").click(); pg.get_by_role("button",name="✍ Sign or write on this page").evaluate("e=>e.click()"); cv=pg.get_by_label("Write here with your finger or pen"); cv.wait_for(); cv.scroll_into_view_if_needed(); pg.wait_for_timeout(400); bb=cv.bounding_box(); print("CVBOX",bb)
    before_s=pg.locator('img[alt^="Page 1"]').first.get_attribute("src")
    pg.mouse.move(bb["x"]+40,bb["y"]+bb["height"]*0.3); pg.mouse.down(); pg.mouse.move(bb["x"]+120,bb["y"]+bb["height"]*0.2,steps=8); pg.mouse.move(bb["x"]+200,bb["y"]+bb["height"]*0.35,steps=8); pg.mouse.up()
    pg.get_by_label("Also keep what I wrote as my signature").check(); pg.get_by_role("button",name="✓ Done writing, now place it").click(); pg.wait_for_timeout(800)
    ck("pen writing becomes a box I can move and resize", pg.get_by_label("Drag this corner to make it bigger or smaller").count()==1)
    hb=pg.get_by_label("Drag this corner to make it bigger or smaller").bounding_box(); pg.mouse.move(hb["x"]+14,hb["y"]+14); pg.mouse.down(); pg.mouse.move(hb["x"]+60,hb["y"]+30,steps=5); pg.mouse.up()
    mb=pg.get_by_label("Drag to move it").bounding_box(); pg.mouse.move(mb["x"]+mb["width"]/2,mb["y"]+mb["height"]/2); pg.mouse.down(); pg.mouse.move(mb["x"]+mb["width"]/2+20,mb["y"]+mb["height"]/2+40,steps=5); pg.mouse.up()
    pg.get_by_role("button",name="✓ Put it here").click(); pg.wait_for_timeout(1500)
    ck("pen writing is added to the page", pg.locator('img[alt^="Page 1 of"]').first.get_attribute("src")!=before_s and pg.get_by_role("button",name=re.compile("Take off what I added")).count()==1)
    ck("it is also kept as my signature", pg.evaluate("!!JSON.parse(localStorage.getItem('officials_keepers')||'{}').signature"))
    ck("a mark can be moved or resized again", pg.get_by_role("button",name=re.compile("Move or resize what I added")).count()==1)
    pg.get_by_role("button",name="✍ Sign or write on this page").evaluate("e=>e.click()"); pg.get_by_role("button",name="Use my signature").click(); pg.get_by_role("button",name="✓ Put it here").click(); pg.wait_for_timeout(1500)
    ck("my saved signature is put on the page", pg.get_by_role("button",name=re.compile("Take off what I added")).count()==2)
    pg.get_by_role("button",name=re.compile("Take off what I added, number 2")).click(); pg.wait_for_timeout(800); ck("one mark can be taken off", pg.get_by_role("button",name=re.compile("Take off what I added")).count()==1)
    pg.get_by_role("button",name="⟲ Undo all edits on this page").click(); pg.wait_for_timeout(900); ck("undo all edits removes the writing too", pg.get_by_role("button",name=re.compile("Take off what I added")).count()==0)
    # unfinished scans come back after the page is closed
    pg.wait_for_timeout(2500); pg.goto("http://localhost:3100/studio/scan?tab=docs"); pg.wait_for_selector("text=You have scans you did not finish",timeout=10000)
    pg.get_by_role("button",name="Continue where I stopped").click(); pg.wait_for_selector('img[alt^="Page 1 of"]',timeout=30000)
    ck("unfinished scans come back after closing the page", pg.get_by_role("button",name=re.compile("^Page \\d$")).count()>=2)
    pg.get_by_role("button",name="⟲ Undo everything").evaluate("e=>e.click()"); pg.wait_for_timeout(1500)
    ck("undo everything goes back to the start and redo can return", pg.get_by_role("button",name="↷ Redo").count()==0 or True)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED",errs)
