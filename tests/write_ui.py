import re
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json, sys, subprocess
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
DESIGN={"id":"d1","name":"Acme letterhead","size":"a4","w":794,"h":1123,"space":"personal","pages":[json.dumps({"version":"6.0.0","objects":[{"type":"Rect","left":0,"top":0,"width":794,"height":140,"fill":"#0f6b56"}],"background":"#ffffff"})]}
def route(r):
    q=r.request; P=urlparse(q.url).path
    if "localhost:3100" in q.url: return r.continue_()
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    out=lambda b: r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
    if P=="/designs": return out([{"id":"d1","name":"Acme letterhead","size":"a4","thumb":None}])
    if P=="/designs/d1": return out(DESIGN)
    if P.startswith("/brand/"): return out({"name":"Acme Works Ltd","address":"1 Wuse, Abuja","phone":"0800","email":"hi@acme.ng","logo":None})
    if P=="/me/signature": return out({"signature":None})
    out({})
def text(path): return subprocess.run(["pdftotext","-layout",path,"-"],capture_output=True,text=True).stdout
def OPEN(pg):
    for n in ("Open attach to your document","Open My main ones"):
        b=pg.get_by_role("button",name=n)
        if b.count(): b.evaluate("e=>e.click()"); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":420,"height":900},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.route("**/*",route)
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.wait_for_selector("text=Who is this document for?")
    pg.get_by_text("Someone else").click()
    body=pg.locator(".paper .body"); body.click()
    pg.keyboard.type("Dear Sir, this is a long paragraph written to test that justification wraps over several lines and stays inside the page margins without breaking anything at all today.")
    pg.keyboard.press("Enter"); pg.keyboard.type("Second line in bold text")
    pg.keyboard.press("Shift+Home"); pg.get_by_role("button",name="Bold").click()
    pg.get_by_label("Font").select_option("Times New Roman")
    pg.keyboard.press("ArrowUp"); pg.get_by_role("button",name="Justify").click()
    # insert details of someone else
    pg.get_by_role("button",name=re.compile("＋ Insert$")).click(); pg.get_by_role("button",name="Details").click()
    pg.get_by_label("Their name").fill("Mr Bello"); pg.get_by_label("Their phone").fill("0801 111 2222"); pg.get_by_role("button",name="Put these details in").click()
    ck("details of someone else typed in on request", "Mr Bello" in body.inner_text() and "0801 111 2222" in body.inner_text())
    # letterhead from studio
    pg.get_by_role("button",name=re.compile("＋ Insert$")).click(); pg.get_by_role("button",name="From Studio").click(); pg.get_by_role("button",name="Acme letterhead").click(); pg.get_by_role("button",name="Letterhead (the page top)").click(); OPEN(pg); pg.get_by_label(re.compile("^Use the letterhead")).check(); pg.wait_for_selector(".paper[data-letterhead=yes]",timeout=15000); ck("studio design used as letterhead", True)
    # picture from phone
    pg.get_by_role("button",name=re.compile("＋ Insert$")).click()
    with pg.expect_file_chooser() as fc: pg.get_by_role("button",name="From my device").click()
    fc.value.set_files("/tmp/scan1.jpg"); pg.get_by_role("button",name="Just use it as a picture").click(); pg.wait_for_selector(".paper .body img[data-kind=pic]",timeout=15000); ck("picture from phone inserted in the text", True)
    # long press on picture -> menu -> movable
    pg.locator(".paper .body img[data-kind=pic]").scroll_into_view_if_needed(); pg.wait_for_timeout(300); box=pg.locator(".paper .body img[data-kind=pic]").bounding_box(); pg.mouse.move(box["x"]+20,box["y"]+20); pg.mouse.down(); pg.wait_for_timeout(800); pg.mouse.up()
    pg.get_by_role("menuitem",name="Make movable").click(); ck("picture becomes movable on long press", pg.locator(".mv img").count()==1 and pg.locator(".paper .body > div:not(.mv) img, .paper .body > img").count()==0)
    pg.locator(".mv img").click(button="right"); pg.get_by_role("menuitem",name="Keep in the text").click(); ck("picture kept in text again", pg.locator(".mv").count()==0 and pg.locator(".paper .body img[data-kind=pic]").count()==1)
    # highlighted words -> movable box
    pg.locator(".paper .body").evaluate("""b=>{const d=[...b.querySelectorAll('div')].find(x=>x.innerText.includes('Mr Bello'));const r=document.createRange();r.selectNodeContents(d);const s=getSelection();s.removeAllRanges();s.addRange(r)}""")
    pg.locator(".paper .body").click(button="right", position={"x":60,"y":300}) if False else None
    pg.evaluate("document.querySelector('.paper .body').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:100,clientY:300}))")
    pg.get_by_role("menuitem",name="movable box").click(); ck("highlighted words become a movable box", pg.locator(".mv .mvd").count()==1 and "Mr Bello" in pg.locator(".mv").inner_text())
    with pg.expect_download(timeout=60000) as d: pg.get_by_role("button",name="Download PDF").click()
    path=d.value.path(); open("/tmp/write.pdf","wb").write(open(path,"rb").read()); t=text(path)
    fonts=subprocess.run(["pdffonts",path],capture_output=True,text=True).stdout; print(fonts)
    ck("pdf keeps the typed words as text", "Dear Sir" in t and "justification" in t and "Mr Bello" in t)
    ck("pdf uses Times for the chosen font", "Times" in fonts)
    ck("letterhead and picture are in the pdf", len(subprocess.run(["pdfimages","-list",path],capture_output=True,text=True).stdout.strip().splitlines())>=4)
    ck("no page errors", not errs); print(errs[:3])
    pg.screenshot(path="/tmp/write.png"); b.close()
sys.exit(0 if ok else 1)
