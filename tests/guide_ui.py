import json
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
SENT=[]
def route(r):
    q=r.request; P=q.url.split("8000")[1].split("?")[0]
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    b={}
    if P=="/docs/plan": SENT.append(json.loads(q.post_data)); b={"title":"Quit notice","sections":[{"label":"Landlord name","hint":"","long":False},{"label":"Reason","hint":"","long":True}]}
    r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
MIC="""window.SpeechRecognition=function(){this.start=function(){};this.stop=function(){};};"""
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.add_init_script(MIC)
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_timeout(800)
    pg.get_by_text("Ask for a guide").first.click(); pg.wait_for_timeout(300)
    ck("no sparkle sign", "✨" not in pg.content())
    ck("mic and language pickers", pg.get_by_role("button",name="Speak into what I want to write").count()==1 and pg.get_by_label("The language I speak").count()==1 and pg.get_by_label("The language of the result").count()==1)
    pg.get_by_role("button",name="Show me what it needs").click(); pg.wait_for_timeout(300)
    ck("empty click explains instead of doing nothing", pg.get_by_text("Say or type what you want to write first").count()==1)
    pg.get_by_label("What do you want to write?").fill("quit notice to my tenant"); pg.get_by_label("The language of the result").select_option("French")
    pg.get_by_role("button",name="Show me what it needs").click(); pg.wait_for_timeout(800)
    ck("result language sent", SENT and SENT[-1].get("out_lang")=="French")
    ck("sections shown", pg.get_by_label("Section 1 name").input_value()=="Landlord name")
    ck("no page errors", not errs); print("ALL PASS" if ok else "SOME FAILED", errs)
