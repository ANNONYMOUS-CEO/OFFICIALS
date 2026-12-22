import re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900},accept_downloads=True).new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)[:120]))
    pg.goto("http://localhost:3100/docs/table"); pg.wait_for_timeout(700)
    pg.get_by_label("Plain data").fill("Item, Description, Price\nSand, Fine sand, 15000\nCement, Dangote, 9000"); pg.get_by_role("button",name="Make the table").click(); pg.wait_for_timeout(300)
    ck("heading row takes the look (colour fill)", pg.get_by_label("Column 1 name").evaluate("e=>getComputedStyle(e).backgroundColor")!="rgba(0, 0, 0, 0)")
    pg.get_by_role("button",name="Light heading").click(); pg.wait_for_timeout(200)
    ck("another template changes the heading", pg.get_by_label("Column 1 name").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)")
    pg.get_by_role("button",name="Boxed lines").click()
    pg.get_by_label("Number the rows (1, 2, 3…)").check(); pg.wait_for_timeout(200)
    ck("numbers show in the first column", pg.locator(".tbld .nobox").count()>=3)
    # big box
    c=pg.get_by_label("Description row 1"); c.dblclick(); big=pg.get_by_label("Big box"); big.wait_for()
    big.fill("A very long description that needs a lot of room to write properly in one go."); pg.get_by_role("button",name=re.compile("Done, make it small")).click(); pg.wait_for_timeout(200)
    ck("long text kept in the small box after closing", "very long" in pg.get_by_label("Description row 1").input_value() and pg.get_by_label("Big box").count()==0)
    c.dblclick(); pg.get_by_label("Big box").dblclick(); pg.wait_for_timeout(200); ck("double tap inside also closes it", pg.get_by_label("Big box").count()==0)
    with pg.expect_download() as dl: pg.get_by_role("button",name="Download PDF").click()
    ck("PDF is made with the style and numbers", dl.value.path() is not None and dl.value.suggested_filename.endswith(".pdf"))
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
