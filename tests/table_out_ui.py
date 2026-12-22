from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":860},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs/table")
    pg.get_by_label("Item row 1").fill("Cement bags"); pg.get_by_label("Quantity row 1").fill("10"); pg.get_by_label("Unit price row 1").fill("9500")
    pg.get_by_role("button",name="＋ Add a row").click(); pg.get_by_label("Item row 2").fill("Sand"); pg.get_by_label("Quantity row 2").fill("3"); pg.get_by_label("Unit price row 2").fill("20000")
    pg.get_by_role("button",name="Preview and download").click(); pg.wait_for_selector("img[alt='Page 1']",timeout=60000); dlg=pg.get_by_role("dialog",name="Preview")
    ck("preview of the table", True); ck("Excel and Word offered", dlg.get_by_role("button",name="Download Excel").count()==1 and dlg.get_by_role("button",name="Download Word").count()==1)
    with pg.expect_download(timeout=60000) as d: dlg.get_by_role("button",name="Download Excel").click()
    import openpyxl; d.value.save_as("/tmp/t.xlsx"); wb=openpyxl.load_workbook("/tmp/t.xlsx"); ws=wb.active; rows=[[c.value for c in r] for r in ws.iter_rows()]; print(rows)
    ck("xlsx opens and has the items", any("Cement bags" in str(c) for r in rows for c in r))
    ck("totals are live formulas", any(str(c).startswith("=SUM") for r in rows for c in r))
    ck("amount numbers are numbers", any(isinstance(c,(int,float)) and c==95000 for r in rows for c in r))
    with pg.expect_download(timeout=60000) as d: dlg.get_by_role("button",name="Download Word").click()
    import docx; dd=docx.Document(d.value.path()); t=dd.tables[0]; cells=[[c.text for c in r.cells] for r in t.rows]; print(cells)
    ck("docx table has header, rows and total", cells[0][0]=="Item" and cells[1][0]=="Cement bags" and cells[-1][0]=="Total")
    ck("no page errors", not errs); b.close()
sys.exit(0 if ok else 1)
