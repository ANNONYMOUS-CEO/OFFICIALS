from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":800})
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs"); pg.wait_for_selector("text=Documentation")
    ck("six writing-and-arranging items, no design items", pg.locator("a.qs-item").count()==6 and not any(w in " ".join(pg.locator("a.qs-item b").all_inner_texts()) for w in ("Certificate","Letterhead","Cover page","Blank")))
    pg.get_by_role("link",name="Scan and pack").first.click(); pg.wait_for_url("**/docs/pack"); ck("scan opens", True)
    pg.goto("http://localhost:3100/docs"); pg.get_by_role("link",name="Studio").first.click(); pg.wait_for_url("**/studio"); ck("studio link works", True)
    pg.goto("http://localhost:3100/docs"); pg.get_by_role("link",name="Company or tender pack").click(); pg.wait_for_selector("text=Your pages (0)",timeout=8000); ck("tender pack starts with its sections", pg.get_by_role("textbox",name="Section name").count()==10)
    b.close()
sys.exit(0 if ok else 1)
