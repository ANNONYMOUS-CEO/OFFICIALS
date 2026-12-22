"""The phone sends each phrase again with more words added, and stops after every pause. The text must come out once, in order."""
from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
FAKE="""
(()=>{let n=0;
const mk=(arr)=>arr.map(([t,f])=>Object.assign([{transcript:t}],{isFinal:f}));
window.SpeechRecognition=window.webkitSpeechRecognition=function(){
  this.start=()=>{const k=n++; const me=this; setTimeout(()=>{
    if(k===0){ me.onresult({resultIndex:0,results:mk([["okay",true],["okay can",true],["okay can I",true],["okay can I start typing",true]])}); setTimeout(()=>me.onend&&me.onend(),50); }
    else if(k===1){ me.onresult({resultIndex:0,results:mk([["start typing right",true],["right now",false]])}); }
  },80)};
  this.stop=()=>{setTimeout(()=>this.onend&&this.onend(),20)};
};})();
"""
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":420,"height":900}); pg.add_init_script(FAKE)
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.locator(".paper .body").click()
    pg.get_by_role("button",name="Speak").click(); pg.wait_for_timeout(900)
    live=pg.locator("[role=status]").first.inner_text(); print(repr(live))
    pg.get_by_role("button",name="Stop").click(); pg.wait_for_timeout(700)
    t=pg.locator(".paper .body").inner_text().strip(); print(repr(t))
    ck("repeated phrases come out once and in order", t=="Okay can I start typing right now")
    ck("no word repeated three times", "okay okay" not in t.lower() and t.lower().count("okay")==1)
    b.close()
sys.exit(0 if ok else 1)
