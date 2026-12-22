import json, sys
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900}); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click()
    body=pg.locator(".paper .body"); body.click()
    rough="<div>request for leave</div><div>i want to go for my sister wedding next week and i will be back after the wedding is done so please approve it</div><div><br></div><div><br></div><div><br></div><div style='font-size:9px;text-align:left'>thank you sir for your time and for reading this</div>"
    para="<div>"+("This is a long paragraph of rough words that fills lines in the page. "*22)+"</div>"
    pg.evaluate("h=>{document.querySelector('.paper .body').innerHTML=h}", rough+para+para); pg.wait_for_timeout(300); body.evaluate("e=>e.focus()"); pg.keyboard.press("Control+End"); pg.keyboard.type(" "); pg.wait_for_timeout(1200)
    pg.get_by_role("button",name="Arrange the whole document").evaluate("e=>e.click()"); pg.get_by_label("Text size").select_option("16"); pg.get_by_role("button",name="✓ Arrange it").click(); pg.wait_for_timeout(6000)
    n16=pg.locator(".pgthumb, [aria-label^='Go to page'], [aria-label^='Page ']").count()
    pgs=pg.evaluate("JSON.parse(localStorage.getItem('officials_write_draft')||localStorage.getItem('officials_draft')||'{}')")
    cnt=lambda: pg.evaluate("(()=>{for(const k of Object.keys(localStorage)){try{const j=JSON.parse(localStorage[k]);if(j&&Array.isArray(j.pages)&&j.pages.length&&typeof j.pages[0]==='string'&&k!=='officials_write_prev')return j.pages.length}catch(e){}}return 0})()")
    c16=cnt(); print("pages at 16:",c16); ck("size 16 makes the document run to several pages", c16>=2)
    pg.get_by_role("button",name="Arrange the whole document").evaluate("e=>e.click()"); pg.get_by_label("Text size").select_option("fit"); pg.get_by_role("button",name="✓ Arrange it").click(); pg.wait_for_timeout(6000)
    c=cnt(); print("pages after fit:",c); ck("Fit the page brings it back to 1 page", c==1)
    ck("lines are justified and the title is centred", pg.evaluate("(()=>{const d=[...document.querySelectorAll('.paper .body > div')];return d.some(x=>getComputedStyle(x).textAlign==='justify')&&getComputedStyle(d[0]).textAlign==='center'})()"))
    ck("blank lines were collapsed to one", pg.evaluate("[...document.querySelectorAll('.paper .body > div')].filter(x=>!x.textContent.trim()).length")<=1)
    ck("words are untouched", "sister wedding" in body.inner_text() and "thank you sir" in body.inner_text())
    for _ in range(8):
        if pg.evaluate("document.querySelectorAll('.paper .body > div').length")>=5: break
        pg.get_by_role("button",name="Undo").evaluate("e=>e.click()"); pg.wait_for_timeout(500)
    ck("Undo brings back the rough layout", pg.evaluate("document.querySelectorAll('.paper .body > div').length")>=5)
    ck("no page errors", not errs); print(errs[:3]); b.close()
sys.exit(0 if ok else 1)
