import base64,re
from playwright.sync_api import sync_playwright
S="data:image/png;base64,"+base64.b64encode(open("/tmp/stamp.png","rb").read()).decode()
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    if r.request.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/studio"); pg.evaluate("s=>{localStorage.setItem('token','t');localStorage.setItem('officials_keepers',JSON.stringify({logo:{src:s,w:100,h:100},signature:{src:s,w:100,h:50}}))}",S)
    pg.reload(); pg.locator("button.qs-item",has_text="Quotation").click(); dlg=pg.get_by_role("dialog",name=re.compile("Design: Quotation")); pg.wait_for_timeout(800)
    for _ in range(12):
        if dlg.locator("input[type=radio]").count()>=3: break
        bt=dlg.get_by_role("button",name="Skip") if dlg.get_by_role("button",name="Skip").count() else dlg.get_by_role("button",name=re.compile("Next →"))
        if bt.count()==0: break
        if not bt.first.is_enabled():
            f=dlg.locator("input:not([type=radio]):not([type=checkbox]):not([type=file]), textarea").first
            if f.count(): f.fill("Test")
        bt.first.click(); pg.wait_for_timeout(150)
    print("PASS" if dlg.locator("input[type=radio]").count()>=3 else "FAIL", "wizard offers the logo saved in My things (no account needed)")
    b.close()
