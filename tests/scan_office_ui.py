import re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
with sync_playwright() as p:
    br=p.chromium.launch(); pg=br.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",lambda r: r.fulfill(status=204,headers=H) if r.request.method=="OPTIONS" else r.fulfill(status=200,headers=H,content_type="application/json",body="{}"))
    pg.goto("http://localhost:3100/studio/scan?tab=docs"); pg.wait_for_timeout(500)
    pg.get_by_label("Pick pictures or a PDF").set_input_files("/tmp/in_test.docx"); pg.wait_for_selector('img[alt^="Page 1 of"]',timeout=60000)
    n=pg.get_by_role("button",name=re.compile("^Page \\d+$")).count(); ck(f"a Word file becomes pages ({n})", n>=2)
    pg.screenshot(path="/tmp/office_docx.png")
    pg.get_by_role("button",name="＋ New PDF").click(); pg.get_by_label("Pick pictures or a PDF").set_input_files("/tmp/in_test.xlsx"); pg.wait_for_selector('img[alt^="Page 1 of"]',timeout=60000)
    ck("an Excel file becomes a page", pg.get_by_role("button",name=re.compile("^Page \\d+$")).count()>=1)
    pg.screenshot(path="/tmp/office_xlsx.png")
    pg.get_by_label("Pick pictures or a PDF").set_input_files("/tmp/in_test.docx"); pg.wait_for_timeout(100)
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED",errs)
