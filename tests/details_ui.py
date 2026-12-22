from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json, sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    q=r.request; P=urlparse(q.url).path
    if "localhost:3100" in q.url: return r.continue_()
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    out=lambda b: r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
    if P.startswith("/brand/"): return out({"name":"Acme Works Ltd","address":"1 Wuse, Abuja","phone":"0800","email":"hi@acme.ng"})
    out({})
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":420,"height":900}); pg.route("**/*",route)
    pg.goto("http://localhost:3100/docs/table"); pg.wait_for_selector("text=Table maker")
    ck("table note starts empty (nothing auto-filled)", pg.get_by_label("Note under the title (optional)").input_value()=="")
    pg.get_by_role("button",name="Put my details in the note").click(); pg.wait_for_timeout(500)
    ck("table note filled only when asked", "Acme Works Ltd" in pg.get_by_label("Note under the title (optional)").input_value())
    pg.goto("http://localhost:3100/docs/project"); ck("project prepared-by starts empty", pg.get_by_label("Prepared by").input_value()=="")
    pg.get_by_role("button",name="Use my details").click(); pg.wait_for_timeout(500); ck("project filled on request", pg.get_by_label("Prepared by").input_value()=="Acme Works Ltd")
    pg.get_by_label("Prepared by").fill("Someone Else Ltd"); ck("can type someone else", pg.get_by_label("Prepared by").input_value()=="Someone Else Ltd")
    pg.goto("http://localhost:3100/docs/pack"); pg.get_by_role("button",name="Use my details").click(); pg.wait_for_timeout(500)
    ck("pack cover filled on request", pg.get_by_role("textbox",name="Title",exact=True).input_value()=="Acme Works Ltd documents")
    b.close()
sys.exit(0 if ok else 1)
