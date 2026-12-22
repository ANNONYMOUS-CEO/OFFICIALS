import re
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json, sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
MODE={"m":"ok"}; SENT=[]
DOC=">> [Your address]\n>> 22 December 2026\n\nThe Managing Director\n[Company name]\n\nDear Sir/Madam,\n\n**__REQUEST FOR LEAVE__**\n\nI write to request leave to attend my sister's wedding next week.\n\n- Dates: [dates]\n- Contact: [phone]\n\nYours faithfully,\n\n______________________\n[Your name]"
def route(r):
    q=r.request; P=urlparse(q.url).path
    if "localhost:3100" in q.url: return r.continue_()
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    if P=="/docs/restructure":
        SENT.append(json.loads(q.post_data))
        if MODE["m"]=="off": return r.fulfill(status=503,headers=H,content_type="application/json",body=json.dumps({"detail":"The restructure helper is not switched on yet. Please try again later."}))
        return r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps({"text":DOC,"left_today":29}))
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
def ACC(pg):
    pg.get_by_role("button",name="✓ Accept this").wait_for(timeout=10000); pg.get_by_role("button",name="✓ Accept this").click(); pg.wait_for_selector(".sheet",state="detached",timeout=10000)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":860}); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.route("**/*",route)
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click()
    body=pg.locator(".paper .body"); body.click(); pg.keyboard.type("i want to go for my sister wedding next week pls write to my md")
    # not signed in
    pg.get_by_role("button",name="Restructure").first.click(); ck("sheet shows my own words", pg.get_by_text("sister wedding").count()>=1)
    pg.get_by_label("Who is it for?").fill("my MD"); pg.get_by_label("What is it?").select_option("letter")
    pg.get_by_role("dialog",name="Restructure").get_by_role("button",name="Restructure").click(); pg.wait_for_selector("[role=alert]:has-text('Sign in')",timeout=5000); ck("asks to sign in when not signed in", True)
    pg.evaluate("localStorage.setItem('token','t')")
    MODE["m"]="off"; pg.get_by_role("dialog",name="Restructure").get_by_role("button",name="Restructure").click(); pg.wait_for_selector("[role=alert]:has-text('not switched on')",timeout=5000); ck("shows the server's polite message when the helper is off", True)
    MODE["m"]="ok"; pg.get_by_role("dialog",name="Restructure").get_by_role("button",name="Restructure").click(); pg.get_by_role("button",name="✓ Accept this").wait_for(timeout=10000)
    ck("result is shown first and my page is still unchanged", "Dear Sir/Madam" not in body.inner_text() and "sister wedding" in body.inner_text() and pg.get_by_label("The restructured version").inner_text().count("Dear Sir/Madam")==1)
    pg.get_by_role("button",name="✗ Decline, keep mine").click(); pg.wait_for_selector(".sheet",state="detached",timeout=5000); ck("declining keeps my own words", "Dear Sir/Madam" not in body.inner_text() and "sister wedding" in body.inner_text())
    n0=len(SENT); pg.get_by_role("button",name="Restructure").first.click(); pg.get_by_role("dialog",name="Restructure").get_by_role("button",name="Restructure").click(); pg.get_by_role("button",name="↻ Try a different way").click()
    pg.get_by_label("How should I do it differently?").fill("shorter and more formal"); pg.get_by_role("button",name="Restructure again").click(); pg.wait_for_function("window.__x||true"); pg.wait_for_timeout(800)
    ck("a different way is asked for with my reason", len(SENT)==n0+2 and "shorter and more formal" in SENT[-1]["hint"] and "different" in SENT[-1]["hint"])
    ACC(pg)
    t=body.inner_text(); ck("page now has the structured letter", "Dear Sir/Madam" in t and "REQUEST FOR LEAVE" in t and "Yours faithfully" in t and "[Your name]" in t)
    ck("request carried my words, kind and who it is for", SENT[0]["kind"]=="letter" and SENT[0]["hint"]=="my MD" and "sister wedding" in SENT[0]["text"])
    ck("marks became real formatting (right-aligned, bold-underlined subject, bullets)", pg.evaluate("[...document.querySelectorAll('.paper .body div')].filter(d=>getComputedStyle(d).textAlign==='right').length")>=2 and pg.locator(".paper .body b u").count()==1 and pg.locator(".paper .body li").count()==2)
    ck("it says how many are left and how to undo", pg.get_by_text("29 restructures left today").count()==1)
    ck("still editable", body.get_attribute("contenteditable")!=None)
    body.click(position={"x":200,"y":30}); pg.keyboard.press("Control+End"); pg.keyboard.type(" EDITED"); ck("typing into the result works", "EDITED" in body.inner_text())
    pg.wait_for_timeout(700)
    pg.get_by_role("button",name="Undo").click(); pg.get_by_role("button",name="Undo").click(); pg.wait_for_timeout(300); ck("Undo brings back my own words", "i want to go for my sister wedding" in body.inner_text() and "Dear Sir/Madam" not in body.inner_text())
    # highlighted words only
    pg.evaluate("""()=>{const b=document.querySelector('.paper .body');b.innerHTML='<div>Keep this line exactly</div><div>rough words to fix</div>'}""")
    pg.evaluate("""()=>{const b=document.querySelector('.paper .body');const d=b.children[1];const r=document.createRange();r.selectNodeContents(d);const s=getSelection();s.removeAllRanges();s.addRange(r)}"""); pg.wait_for_timeout(400)
    pg.get_by_role("button",name="Restructure").first.click(); ck("highlighted words are what gets used", pg.get_by_text("Using the words you highlighted").count()==1)
    pg.get_by_role("dialog",name="Restructure").get_by_role("button",name="Restructure").click(); ACC(pg); t=body.inner_text()
    ck("only the highlighted part was replaced", "Keep this line exactly" in t and "rough words to fix" not in t and "Dear Sir/Madam" in t)
    # signature picture kept
    pg.evaluate("""()=>{const b=document.querySelector('.paper .body');b.innerHTML='<div>rough text here ok</div><div><img data-kind="signature" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABh6FO1AAAAABJRU5ErkJggg==" style="width:100px"></div>'}"""); pg.wait_for_timeout(300)
    pg.evaluate("getSelection().removeAllRanges()"); pg.locator(".paper .body").evaluate("e=>e.focus()"); pg.evaluate("getSelection().removeAllRanges()")
    pg.get_by_role("button",name="Restructure").first.click(); pg.get_by_role("dialog",name="Restructure").get_by_role("button",name="Restructure").click(); ACC(pg)
    ck("an inserted signature picture is kept", pg.locator(".paper .body img[data-kind=signature]").count()==1 and "Dear Sir/Madam" in body.inner_text())
    # --- closings on every template
    def tpl(label, answers):
        pg.evaluate("document.querySelector('.paper .body').innerHTML='<div><br></div>'")
        pg.get_by_role("button",name="Templates").click(); pg.get_by_role("button",name=re.compile("^▤ "+label)).click(); pg.get_by_role("button",name="Put the layout in, I will type").click(); pg.wait_for_timeout(300); return body.inner_text()
    m=tpl("Memorandum",0); ck("memo ends with Yours faithfully, a signature line and the sender", "Yours faithfully" in m and "Signed: ____" in m and "[Name and role]" in m)
    rep=tpl("Short report",0); ck("report ends with prepared by and a signature", "Prepared by" in rep.split("Recommendations")[-1] and "Signature: ____" in rep)
    mn=tpl("Meeting minutes",0); ck("minutes have secretary and chairman signature lines", mn.count("Signature: ____")==2 and "Chairman" in mn and "Minutes taken by" in mn)
    lt=tpl("Formal letter",0); ck("letter has a signature line above the name", "Yours faithfully" in lt and "______" in lt)
    ap=tpl("Job application",0); ck("application has a signature line", "______" in ap and "Yours faithfully" in ap)
    ck("no page errors", not errs); print(errs[:3]); b.close()
sys.exit(0 if ok else 1)
