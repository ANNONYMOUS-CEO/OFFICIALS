import re, json
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
def OPEN(pg):
    b=pg.get_by_role("button",name="Open attach to your document")
    if b.count(): b.click(); pg.wait_for_timeout(200)
    b2=pg.get_by_role("button",name="Open My main ones")
    if b2.count(): b2.click(); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900},accept_downloads=True,has_touch=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.on("dialog", lambda d: d.accept())
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,headers={"Access-Control-Allow-Origin":"*"},body="{}"))
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click()
    body=pg.locator(".paper .body"); 
    def typeon(t):
        body.click(); pg.keyboard.press("Control+End"); pg.keyboard.type(t); pg.wait_for_timeout(250)
    def thumbs(): return pg.locator(".pgthumb")
    ck("starts with one page and an add button", thumbs().count()==1 and pg.get_by_role("button",name="Add page").count()==1)
    typeon("ONE first page")
    pg.get_by_role("button",name="Add page").click(); pg.wait_for_timeout(200)
    ck("add page makes page 2, empty and ready", thumbs().count()==2 and "ONE" not in body.inner_text() and pg.get_by_text("Page 2 of 2").count()>=1)
    typeon("TWO second page"); pg.get_by_role("button",name="Add page").click(); typeon("THREE third page"); pg.get_by_role("button",name="Add page").click(); typeon("FOUR fourth"); 
    ck("four pages", thumbs().count()==4)
    thumbs().nth(0).click(); pg.wait_for_timeout(200); ck("clicking a thumbnail opens that page for editing", "ONE" in body.inner_text() and "TWO" not in body.inner_text())
    ck("the thumbnail shows its page's words", "ONE" in thumbs().nth(0).inner_html())
    typeon(" edited"); thumbs().nth(2).click(); pg.wait_for_timeout(200); thumbs().nth(0).click(); pg.wait_for_timeout(200); ck("edits are kept when I leave and come back", "ONE first page edited" in body.inner_text())
    # swipe (touch pointer events)
    def swipe(dx):
        pg.evaluate("""(dx)=>{const el=document.querySelector('.paper');const r=el.getBoundingClientRect();const y=r.top+60;const x0=r.left+r.width/2;
          const mk=(t,x)=>new PointerEvent(t,{pointerType:'touch',bubbles:true,clientX:x,clientY:y,isPrimary:true});
          el.dispatchEvent(mk('pointerdown',x0)); el.dispatchEvent(mk('pointerup',x0+dx));}""",dx)
        pg.wait_for_timeout(250)
    swipe(-150); ck("swiping left goes to the next page", "TWO" in body.inner_text())
    swipe(-150); ck("again", "THREE" in body.inner_text())
    swipe(150); ck("swiping right goes back", "TWO" in body.inner_text())
    swipe(-40); ck("a tiny wobble does not change page", "TWO" in body.inner_text())
    # drag page 4 to place 2 (long press then drag)
    t4=thumbs().nth(3).bounding_box(); t2=thumbs().nth(1).bounding_box()
    pg.mouse.move(t4["x"]+10,t4["y"]+20); pg.mouse.down(); pg.wait_for_timeout(450); pg.mouse.move(t2["x"]+3,t2["y"]+20,steps=6); pg.mouse.up(); pg.wait_for_timeout(300)
    order=[]
    for i in range(4):
        thumbs().nth(i).click(); pg.wait_for_timeout(150); order.append(body.inner_text().split()[0])
    ck(f"dragging page 4 to place 2 reorders ({order})", order==["ONE","FOUR","TWO","THREE"])
    # a logo ticked on one page shows only on that page, unless it is for every page
    thumbs().nth(2).click(); pg.wait_for_timeout(200)
    pg.get_by_role("button",name=re.compile("Insert")).first.click()
    with pg.expect_file_chooser() as fc: pg.locator("button.qs-item",has_text="From my device").click()
    fc.value.set_files("/tmp/logo.png"); pg.get_by_role("button",name="It is a logo").click(); pg.wait_for_timeout(600)
    OPEN(pg)
    pg.get_by_label(re.compile("^Use the logo")).check(); pg.wait_for_timeout(300)
    ck("logo ticked on page 3 shows there", pg.locator(".lay[data-kind=logo]").count()==1)
    thumbs().nth(0).click(); pg.wait_for_timeout(200); ck("and not on page 1", pg.locator(".lay[data-kind=logo]").count()==0)
    pg.get_by_label(re.compile("^Use the logo")).check() if False else None
    thumbs().nth(2).click(); pg.wait_for_timeout(200); pg.get_by_label("On every page").check(); pg.wait_for_timeout(200)
    thumbs().nth(0).click(); pg.wait_for_timeout(200); ck("on every page puts it on page 1 too", pg.locator(".lay[data-kind=logo]").count()==1)
    # preview
    thumbs().nth(0).click(); pg.get_by_role("button",name="Preview and download").click(); pg.wait_for_selector("img[alt='Page 4']",timeout=60000)
    dlg=pg.get_by_role("dialog",name=re.compile("Preview"))
    ck("preview has all four pages", all(dlg.locator(f"img[alt='Page {i}']").count()==1 for i in (1,2,3,4)))
    ck("small boxes under the preview", dlg.get_by_role("tab").count()==4)
    dlg.get_by_role("tab",name="Go to page 3").click(); pg.wait_for_timeout(700)
    sl=pg.evaluate("(()=>{const e=document.querySelector('[data-swipe]');return Math.round(e.scrollLeft/e.clientWidth)})()"); ck(f"tapping a small box slides to that page ({sl})", sl==2)
    dlg.get_by_role("button",name="Scroll like a PDF").click(); pg.wait_for_timeout(300)
    ck("scroll mode rolls the pages out like a PDF", pg.locator("[data-swipe]").count()==0 and dlg.locator("img[alt='Page 2']").count()==1)
    with pg.expect_download() as d: dlg.get_by_role("button",name="Download PDF").click()
    data=open(d.value.path(),"rb").read(); n=len(re.findall(rb"/Type\s*/Page[^s]",data)); ck(f"PDF has four sheets ({n})", n==4)
    with pg.expect_download() as d: dlg.get_by_role("button",name="Download Word").click()
    import docx as D; dd=D.Document(d.value.path()); txt="\n".join(x.text for x in dd.paragraphs); ck("Word has all pages in order", txt.index("ONE")<txt.index("FOUR")<txt.index("TWO")<txt.index("THREE"))
    dlg.get_by_role("button",name="Close").click()
    # undo of delete
    pg.get_by_role("button",name="Delete this page").click(); pg.wait_for_timeout(300); ck("delete page", thumbs().count()==3)
    pg.get_by_role("button",name="Undo").click(); pg.wait_for_timeout(300); ck("Undo brings the page back", thumbs().count()==4)
    # reload keeps all pages
    pg.wait_for_timeout(2800); pg.reload(); pg.wait_for_timeout(500)
    if pg.get_by_role("button",name=re.compile("Continue my last draft")).count(): pg.get_by_role("button",name=re.compile("Continue my last draft")).click()
    ck("pages survive closing and reopening", thumbs().count()==4)
    ck("no page errors", not errs); print(errs)
    b.close()
print("ALL PASS" if ok else "SOME FAILED")
