from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
FAKE="""
window.SpeechRecognition=window.webkitSpeechRecognition=function(){this.start=()=>{window.__rec=this; setTimeout(()=>{const r=[{0:{transcript:'dear sir comma'},isFinal:true,length:1},{0:{transcript:' please find attached new line thank you full stop'},isFinal:true,length:1}];const rr=r; rr.forEach(x=>{x[0].confidence=1}); console.log("fire", typeof this.onresult); this.onresult({resultIndex:0,results:rr});},100)};this.stop=()=>{this.onend&&this.onend()}};
"""
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":800}); pg.add_init_script(FAKE)
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/studio/designs"); pg.locator(".tl",has_text="Blank page").first.click(); pg.wait_for_selector("canvas",timeout=15000)
    pg.get_by_role("button",name="Speak").click(); pg.wait_for_timeout(600)
    txt=pg.evaluate("""()=>{const t=document.querySelector('[role=tabpanel] textarea');return t?t.value:null}""")
    print(repr(txt)); ck("spoken words placed with punctuation", txt is not None and "Dear sir," in txt and "Thank you." in txt and "\n" in txt)
    ck("stop button shown", pg.get_by_role("button",name="Stop").count()==1)
    pg.get_by_role("button",name="Stop").click(); pg.wait_for_timeout(600); ck("back to speak", pg.get_by_role("button",name="Speak").count()==1)
    b.close()
sys.exit(0 if ok else 1)
