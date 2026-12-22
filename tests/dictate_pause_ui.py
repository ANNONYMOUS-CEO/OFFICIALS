"""Mic keeps listening through long silence; Pause / Continue / Stop; tools tray slides away."""
from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
FAKE="""
(()=>{window.__starts=0;window.__live=0;
const mk=(arr)=>arr.map(([t,f])=>Object.assign([{transcript:t}],{isFinal:f}));
window.SpeechRecognition=window.webkitSpeechRecognition=function(){
  this.start=()=>{const k=window.__starts++; window.__live++; const me=this; me.__on=true;
    if(k<12){ setTimeout(()=>{ if(!me.__on)return; me.__on=false; window.__live--; me.onerror&&me.onerror({error:'no-speech'}); me.onend&&me.onend(); },60); }   // silence, 12 times
    else if(k===12){ setTimeout(()=>{ me.onresult&&me.onresult({resultIndex:0,results:mk([["hello there",true]])}); },60); }
    else { setTimeout(()=>{ if(!me.__on)return; me.onresult&&me.onresult({resultIndex:0,results:mk([["second part",true]])}); },60); } };
  this.stop=()=>{ if(!this.__on)return; this.__on=false; window.__live--; setTimeout(()=>this.onend&&this.onend(),20)};
};})();
"""
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":412,"height":900}); pg.add_init_script(FAKE)
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click(); pg.locator(".paper .body").click()
    pg.get_by_role("button",name="Speak").click(); pg.wait_for_timeout(11000)
    ck("still listening after 12 silent restarts", pg.get_by_role("button",name="Stop").count()==1 and pg.evaluate("window.__starts")>=13)
    ck("words spoken after the long silence arrive", "Hello there" in pg.locator("[role=status]").first.inner_text())
    pg.get_by_role("button",name="Pause").click(); pg.wait_for_timeout(500)
    ck("paused: Continue and Stop shown", pg.get_by_role("button",name="Continue").count()==1 and pg.get_by_role("button",name="Stop").count()==1)
    n=pg.evaluate("window.__starts"); pg.wait_for_timeout(1500); ck("paused: microphone not restarting", pg.evaluate("window.__starts")==n)
    pg.get_by_role("button",name="Continue").click(); pg.wait_for_timeout(900)
    ck("continue: listening again, Pause back", pg.get_by_role("button",name="Pause").count()==1)
    pg.get_by_role("button",name="Stop").click(); pg.wait_for_timeout(700)
    t=pg.locator(".paper .body").inner_text().strip(); print(repr(t)); ck("text placed once, both parts", t=="Hello there second part" or t=="Hello there. Second part" or ("Hello there" in t and "econd part" in t and t.count("ello there")==1))
    ck("mic fully off after stop", pg.evaluate("window.__live")==0 and pg.get_by_role("button",name="Speak").count()==1)
    # tools tray
    h1=pg.locator(".wtray").bounding_box()["height"]; ck("tools shown at first", h1>100)
    pg.get_by_role("button",name="Hide tools").click(); pg.wait_for_timeout(500)
    ck("tools slide away", pg.locator(".wtray").bounding_box()["height"]<5 and pg.get_by_role("button",name="Insert").is_visible())
    pg.get_by_role("button",name="Tools",exact=False).first.click(); pg.wait_for_timeout(500)
    ck("tools slide back", pg.locator(".wtray").bounding_box()["height"]>100)
    b.close()
sys.exit(0 if ok else 1)
