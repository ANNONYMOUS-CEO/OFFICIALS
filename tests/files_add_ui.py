from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/files"); pg.wait_for_timeout(600)
    pg.get_by_label("What is this file?").select_option("stamp")
    pg.get_by_label("Pick the file from my device").set_input_files("/tmp/stamp.png"); pg.wait_for_timeout(3500)
    ck("saved as main stamp", pg.get_by_text("Saved as your main").count()==1 and pg.get_by_role("button",name="Forget my stamp").count()==1)
    ck("no errors", not errs); print("ALL PASS" if ok else "SOME FAILED",errs)
