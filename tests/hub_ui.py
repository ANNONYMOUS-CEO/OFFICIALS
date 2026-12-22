from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":800})
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs"); pg.wait_for_selector("text=Documentation")
    ck("ten kinds listed", pg.locator("a.tl").count()==10)
    pg.get_by_role("link",name="Scan and pack").first.click(); pg.wait_for_url("**/docs/pack"); ck("scan opens", True)
    pg.goto("http://localhost:3100/docs"); pg.get_by_role("link",name="Letter with letterhead").click(); pg.wait_for_selector("canvas",timeout=15000); ck("letter opens editor", "tpl=letterhead" in pg.url)
    pg.goto("http://localhost:3100/docs"); pg.get_by_role("link",name="Invoice with your letterhead").click(); pg.wait_for_selector("canvas",timeout=15000); ck("invoice opens editor", True)
    b.close()
sys.exit(0 if ok else 1)
