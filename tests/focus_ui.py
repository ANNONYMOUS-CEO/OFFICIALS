import json
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",lambda r:r.fulfill(status=200,headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*"},content_type="application/json",body="{}"))
    pg.goto("http://localhost:3100/docs/write"); pg.wait_for_timeout(800)
    pg.get_by_role("button",name="Blank page").first.click() if pg.get_by_role("button",name="Blank page").count() else None
    pg.wait_for_timeout(500)
    if pg.get_by_role("dialog",name="Who is this for").count():
        pg.get_by_role("dialog",name="Who is this for").get_by_role("button").first.click(); pg.wait_for_timeout(300)
    pg.wait_for_selector(".paper .body",timeout=8000)
    vis=lambda s: pg.locator(s).first.is_visible()
    ck("toolbar visible at first", vis(".wstick"))
    pg.get_by_role("button",name="Focus on the page").click(); pg.wait_for_timeout(300)
    ck("toolbar hidden in focus", not vis(".wstick")); ck("page strip hidden", not vis(".pgbar")); ck("page title hidden", not pg.get_by_role("heading",name="Type a document").is_visible())
    ck("top bar and bottom nav hidden", not (pg.locator(".hdr").count() and pg.locator(".hdr").first.is_visible()) and not (pg.locator(".bnav").count() and pg.locator(".bnav").first.is_visible()))
    ck("paper still shown", vis(".paper .body"))
    pg.locator(".paper .body").click(); pg.keyboard.type("Typed by hand"); ck("can type by hand", "Typed by hand" in pg.locator(".paper .body").inner_text())
    ck("exit button shown", pg.get_by_role("button",name="✕ Show everything").is_visible())
    pg.get_by_role("button",name="✕ Show everything").click(); pg.wait_for_timeout(300)
    ck("everything back", vis(".wstick") and vis(".pgbar")); ck("text kept", "Typed by hand" in pg.locator(".paper .body").inner_text())
    pg.get_by_role("button",name="Focus on the page").click(); pg.keyboard.press("Escape"); pg.wait_for_timeout(200); ck("Escape also exits", vis(".wstick"))
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
