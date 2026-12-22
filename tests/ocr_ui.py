from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":800}); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
    ext=[]
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else (ext.append(r.request.url), r.fulfill(status=200,body="{}",content_type="application/json")))
    pg.goto("http://localhost:3100/docs/pack"); pg.set_input_files("input[type=file][multiple]",["/tmp/typed.jpg"]); pg.wait_for_selector("text=Your pages (1)",timeout=20000)
    pg.get_by_role("button",name="Edit page 1").click(); pg.get_by_role("button",name="Read the text").click()
    pg.wait_for_selector("textarea[aria-label='Text read from the page']",timeout=100000)
    t=pg.locator("textarea[aria-label='Text read from the page']").input_value(); print(repr(t))
    ck("reads typed words", "INVOICE" in t and "cement" in t and "340,000" in t)
    ck("nothing fetched from other sites", not ext); print(ext[:3])
    pg.get_by_role("link",name="Put in a letter").click(); pg.wait_for_selector("canvas",timeout=20000); pg.wait_for_timeout(1500)
    txt=pg.evaluate("(()=>{const t=document.querySelector('[role=tabpanel] textarea');return t?t.value:''})()")
    ck("read text lands in the letter as a box", "INVOICE" in txt and "cement" in txt)
    b.close()
sys.exit(0 if ok else 1)
