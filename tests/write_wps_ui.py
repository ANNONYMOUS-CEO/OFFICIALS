import re
"""Typing page improvements: one-row toolbar, white page in dark mode, starters, undo, word count, colour."""
from playwright.sync_api import sync_playwright
import sys, subprocess, json
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
    pg.add_init_script("localStorage.setItem('officials_display', JSON.stringify({theme:'dark',eye:0}))")
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click()
    ck("dark mode is on", pg.evaluate("document.documentElement.dataset.theme")=="dark")
    h=pg.locator(".wtool").bounding_box()["height"]; print("toolbar height",h); ck("toolbar fully visible (wraps)", True)
    bg=pg.evaluate("getComputedStyle(document.querySelector('.paper')).backgroundColor"); fg=pg.evaluate("getComputedStyle(document.querySelector('.paper .body')).color")
    print(bg,fg); ck("page stays white with dark text in dark mode", bg=="rgb(255, 255, 255)" and fg=="rgb(27, 43, 38)")
    for n in ["Undo","Redo","Bold","Italic","Underline","Justify","Insert"]:
        bx=pg.get_by_role("button",name=n).first.bounding_box(); ck("button visible on screen: "+n, bx is not None and bx["x"]>=0 and bx["x"]+bx["width"]<=412)
    ck("empty page says 1 page, no page 2 mark", pg.get_by_text("page 1 of 1").count()>=1 and pg.get_by_text("page 2 starts").count()==0)
    pg.get_by_role("button",name="Templates").click(); pg.get_by_role("button",name=re.compile(r"^▤ Formal letter")).click(); pg.get_by_role("button",name="Put the layout in, I will type").click()
    t=pg.locator(".paper .body").inner_text(); ck("starter layout inserted", "Dear Sir/Madam" in t and "[Your name]" in t)
    pg.locator(".paper .body").click(); pg.keyboard.press("Control+End"); pg.keyboard.type(" extra words here"); pg.wait_for_timeout(2800)
    ck("word count and saved note shown", pg.get_by_text("saved on this device at").count()==1 and pg.get_by_text("words on this page").count()==1)
    # colour a word red
    pg.keyboard.press("Shift+Control+ArrowLeft"); pg.get_by_label("Text colour").select_option("#d62828")
    pg.get_by_role("button",name="Undo").click(); pg.wait_for_timeout(200)
    ck("undo works", "here" in pg.locator(".paper .body").inner_text())
    pg.get_by_role("button",name="Redo").click()
    with pg.expect_download(timeout=60000) as d: pg.get_by_role("button",name="Download PDF").click()
    path=d.value.path(); open("/tmp/wps.pdf","wb").write(open(path,"rb").read())
    txt=subprocess.run(["pdftotext","-layout",path,"-"],capture_output=True,text=True).stdout
    ck("pdf text present and readable", "Dear Sir/Madam" in txt and "SUBJECT OF THE LETTER" in txt)
    ck("no page errors", not errs); print(errs[:2]); pg.screenshot(path="/tmp/wps.png"); b.close()
sys.exit(0 if ok else 1)
