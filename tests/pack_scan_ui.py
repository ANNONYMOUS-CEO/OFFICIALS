import re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900},accept_downloads=True).new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)[:120])); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/pack"); pg.wait_for_timeout(700)
    pg.get_by_label("Pick pictures or a PDF").first.set_input_files(["/tmp/t.pdf","/tmp/sig_photo.png"]); pg.wait_for_timeout(5000)
    n=pg.locator("text=/^Page \\d/").count(); ck(f"a PDF page and a picture became pages ({n})", n>=2)
    pg.get_by_role("button",name=re.compile("Edit|Page 2|Open")).first.click() if False else None
    pg.locator("li").filter(has_text="Page 2").first.click(); pg.wait_for_timeout(500)
    dlg=pg.get_by_role("dialog",name="Edit page")
    if dlg.count()==0: print("no edit dialog; trying thumb"); pg.locator("img").nth(1).click(); pg.wait_for_timeout(500); dlg=pg.get_by_role("dialog",name="Edit page")
    ck("edit page opens with brightness and magic filter", dlg.get_by_label("Brightness").count()==1 and dlg.get_by_role("button",name=re.compile("Magic")).count()==1)
    dlg.get_by_role("button",name=re.compile("Magic")).click(); pg.wait_for_timeout(800)
    dlg.get_by_label("Brightness").fill("20"); dlg.get_by_label("Brightness").dispatch_event("pointerup"); pg.wait_for_timeout(800)
    dlg.locator("summary").click(); dlg.get_by_label("Cut from the left").fill("10"); dlg.get_by_label("Cut from the left").dispatch_event("pointerup"); pg.wait_for_timeout(800)
    dlg.get_by_role("button",name=re.compile("Back to how I snapped it")).click(); pg.wait_for_timeout(800)
    ck("back to original resets the sliders", dlg.get_by_label("Brightness").input_value()=="0" and dlg.get_by_label("Cut from the left").input_value()=="0")
    dlg.get_by_role("button",name="Done").click(); pg.wait_for_timeout(300)
    pg.get_by_role("button",name="Save in My files").click(); pg.wait_for_selector("text=Saved in My files",timeout=20000)
    with pg.expect_download() as dl: pg.get_by_role("button",name="Download Word").click()
    ck("Word file made", dl.value.suggested_filename.endswith(".docx"))
    pg.goto("http://localhost:3100/files"); pg.wait_for_timeout(1000)
    ck("scanned document shows in My files", pg.get_by_role("heading",name="Scanned documents").count()==1 and pg.get_by_role("button",name=re.compile("Download scanned document")).count()==1)
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
