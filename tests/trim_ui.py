from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":800})
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs/pack"); pg.set_input_files("input[type=file][multiple]",["/tmp/table.jpg"]); pg.wait_for_selector("text=Your pages (1)",timeout=20000)
    pg.get_by_role("button",name="Edit page 1").click(); pg.wait_for_selector("[role=dialog] img")
    dim=lambda: pg.evaluate("(()=>{const i=document.querySelector('[role=dialog] img');return [i.naturalWidth,i.naturalHeight]})()")
    w0,h0=dim(); pg.get_by_role("button",name="Trim edges").click(); pg.wait_for_timeout(600); w1,h1=dim()
    print((w0,h0),(w1,h1)); ck("trim cuts the table off", (w1/h1)>(w0/h0)*1.08)
    ck("paper shape kept (~940x1140)", 0.78<w1/h1<0.88)
    pg.get_by_role("button",name="Undo trim").click(); pg.wait_for_timeout(600); w2,h2=dim(); ck("undo restores", (w2,h2)==(w0,h0))
    b.close()
sys.exit(0 if ok else 1)
