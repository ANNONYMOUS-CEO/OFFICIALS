from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json, sys, base64
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
PNG="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
state={"sig":None,"space":"personal"}
def route(r):
    q=r.request; P=urlparse(q.url).path
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    out=lambda b: r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
    if P=="/me/signature": return out({"signature":state["sig"]})
    if P.startswith("/brand/"): return out({"name":"Acme","logo":PNG,"primary":"#0f6b56","secondary":"#c99a2e","font":"Fraunces","tagline":"","address":"","phone":"","email":"","website":"","reg_no":""})
    if P.startswith("/companies/") and P.count("/")==2: return out({"stamp":PNG,"name":"Acme Works"})
    if P=="/businesses/mine": return out([])
    if P=="/spaces": return out({"spaces":[],"default":"personal"})
    if P=="/me": return out({"username":"ada","photo":None,"account_type":"individual","profile":{"full_name":"Ada"},"email_verified":True,"verification_required":False})
    out({"ok":True})
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":420,"height":900}); pg.route("http://localhost:8000/**",route)
    pg.goto("http://localhost:3100/login"); pg.evaluate("localStorage.setItem('token','t')")
    pg.goto("http://localhost:3100/studio/quick"); pg.wait_for_selector("text=My signature, logo and stamp",timeout=15000)
    ck("signature tile says not set yet and offers to make it", pg.locator('[data-asset="Signature"]').get_by_text("Not set yet").count()==1 and pg.get_by_role("link",name="Draw or snap it").count()==1)
    ck("logo shown from brand kit", pg.locator('[data-asset="Logo"] img').count()==1)
    ck("no stamp tile for a personal account", pg.locator('[data-asset="Company stamp"]').count()==0)
    state["sig"]=PNG; pg.reload(); pg.wait_for_selector('[data-asset="Signature"] img',timeout=15000); ck("saved signature shown with Change it", pg.locator('[data-asset="Signature"]').get_by_role("link",name="Change it").count()==1)
    pg.evaluate("localStorage.setItem('officials_space','company:abc123')"); pg.reload(); pg.wait_for_timeout(1500)
    print("stamp tile:", pg.locator('[data-asset="Company stamp"]').count())
    pg.screenshot(path="/tmp/assets.png"); b.close()
sys.exit(0 if ok else 1)
