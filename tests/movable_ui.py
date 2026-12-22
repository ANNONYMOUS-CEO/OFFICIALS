"""Word-style movable boxes: bubble on highlight, drag/smaller/bigger/normal text/delete on the box, Clear all, Undo/Redo for all of it."""
from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
SEL="""(w)=>{const b=document.querySelector('.paper .body');const d=[...b.querySelectorAll('div')].find(x=>x.innerText.includes(w));const r=document.createRange();r.selectNodeContents(d);const s=getSelection();s.removeAllRanges();s.addRange(r);}"""
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":412,"height":860}); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.on("dialog", lambda d: d.accept())
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click()
    body=pg.locator(".paper .body"); body.click(); pg.keyboard.type("Plain first line"); pg.keyboard.press("Enter"); pg.keyboard.type("Move me please"); pg.keyboard.press("Enter"); pg.keyboard.type("Last line here"); pg.wait_for_timeout(700)
    ck("undo/redo always visible in the top bar", pg.get_by_role("button",name="Undo").is_visible() and pg.get_by_role("button",name="Redo").is_visible())
    pg.evaluate(SEL,"Move me"); pg.wait_for_selector(".wbubble",timeout=5000)
    ck("highlighting shows Movable box + Delete", pg.get_by_role("button",name="Movable box").count()==1 and pg.get_by_role("button",name="Delete").count()==1)
    pg.get_by_role("button",name="Movable box").click(); pg.wait_for_selector(".mv")
    mv=pg.locator(".mv")
    ck("box has drag, smaller, bigger, normal text, delete", all(mv.locator(f"[data-act={a}]").count()==1 for a in ["smaller","bigger","normal","del"]) and mv.locator(".mvd").count()==1)
    w0=mv.bounding_box()["width"]; f0=pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.mv > div:not(.mvh)')).fontSize)")
    mv.locator("[data-act=bigger]").click(); w1=mv.bounding_box()["width"]; f1=pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.mv > div:not(.mvh)')).fontSize)")
    ck(f"bigger enlarges box and text ({w0:.0f}->{w1:.0f}, {f0:.0f}->{f1:.0f})", w1>w0 and f1>f0)
    mv.locator("[data-act=smaller]").click(); mv.locator("[data-act=smaller]").click(); w2=mv.bounding_box()["width"]; ck("smaller reduces it", w2<w0)
    x0=mv.bounding_box(); h=mv.locator(".mvd").bounding_box(); pg.mouse.move(h["x"]+10,h["y"]+10); pg.mouse.down(); pg.mouse.move(h["x"]+90,h["y"]+80,steps=5); pg.mouse.up(); x1=mv.bounding_box()
    ck("drag handle moves it", abs(x1["x"]-x0["x"])>40 and abs(x1["y"]-x0["y"])>40)
    mv.locator("[data-act=normal]").click(); ck("Normal text puts it back in the text", pg.locator(".mv").count()==0 and "Move me please" in body.inner_text())
    # again, then delete on the box, then undo/redo
    pg.evaluate(SEL,"Move me"); pg.wait_for_selector(".wbubble"); pg.get_by_role("button",name="Movable box").click(); pg.wait_for_selector(".mv")
    pg.locator(".mv [data-act=del]").click(); ck("Delete on the box removes it and its words", pg.locator(".mv").count()==0 and "Move me" not in body.inner_text())
    pg.get_by_role("button",name="Undo").click(); pg.wait_for_timeout(300); ck("Undo brings the box back", pg.locator(".mv").count()==1)
    pg.get_by_role("button",name="Redo").click(); pg.wait_for_timeout(300); ck("Redo deletes it again", pg.locator(".mv").count()==0)
    # delete highlighted words
    pg.evaluate(SEL,"Last line"); pg.wait_for_selector(".wbubble"); pg.locator(".wbubble .del").click(); pg.wait_for_timeout(200)
    ck("Delete on highlighted words removes them", "Last line" not in body.inner_text())
    pg.get_by_role("button",name="Undo").click(); pg.wait_for_timeout(300); ck("Undo puts the words back", "Last line here" in body.inner_text())
    # typing undo
    body.click(); pg.keyboard.press("Control+End"); pg.keyboard.type(" EXTRA"); pg.wait_for_timeout(900); pg.keyboard.press("Control+z"); pg.wait_for_timeout(300)
    ck("Ctrl+Z also undoes typing", "EXTRA" not in body.inner_text() and "Last line here" in body.inner_text())
    # clear all + undo
    pg.get_by_role("button",name="Clear all").first.click(); pg.wait_for_timeout(300); ck("Clear all empties the page", body.inner_text().strip()=="")
    pg.get_by_role("button",name="Undo").click(); pg.wait_for_timeout(300); ck("Undo brings everything back after Clear all", "Plain first line" in body.inner_text() and "Last line here" in body.inner_text())
    ck("no page errors", not errs); print(errs[:3]); pg.screenshot(path="/tmp/mv.png"); b.close()
sys.exit(0 if ok else 1)
