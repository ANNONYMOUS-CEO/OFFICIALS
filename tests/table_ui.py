from playwright.sync_api import sync_playwright
import sys, subprocess
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":390,"height":800},accept_downloads=True); pg=ctx.new_page()
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs/table"); pg.wait_for_selector("text=Table maker")
    pg.get_by_label("Item row 1").fill("Cement bags"); pg.get_by_label("Quantity row 1").fill("20"); pg.get_by_label("Unit price row 1").fill("17500")
    ck("amount fills itself", pg.get_by_label("Amount row 1").input_value()=="350000")
    pg.get_by_role("button",name="Add a row").click()
    pg.get_by_label("Item row 2").fill("Sand trips"); pg.get_by_label("Quantity row 2").fill("3"); pg.get_by_label("Unit price row 2").fill("45000.50")
    ck("total row adds up, unit price not summed", "₦485,001.50" in pg.locator("tfoot").inner_text() and "62,500" not in pg.locator("tfoot").inner_text())
    with pg.expect_download() as d: pg.get_by_role("button",name="Download PDF").click()
    t=subprocess.run(["pdftotext","-layout",d.value.path(),"-"],capture_output=True,text=True).stdout; print(t[:400])
    ck("pdf has items and total", "Cement bags" in t and "NGN 485,001.50" in t and "Total" in t and "62,500" not in t)
    with pg.expect_download() as d2: pg.get_by_role("button",name="Download for Excel").click()
    c=open(d2.value.path(),encoding="utf-8-sig").read(); ck("csv rows", c.splitlines()[0]=='"Item","Quantity","Unit price","Amount"' and "Sand trips" in c)
    b.close()
sys.exit(0 if ok else 1)
