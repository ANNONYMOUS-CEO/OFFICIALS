import re
"""Preview + 4 exports + include ticks + simpler Insert + guided templates (speak one part after another)."""
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json, sys, subprocess, zipfile, io
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    q=r.request; P=urlparse(q.url).path
    if "localhost:3100" in q.url: return r.continue_()
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    out=lambda b: r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
    if P=="/designs": return out([])
    if P.startswith("/brand/"): return out({"name":"Acme Works Ltd","address":"1 Wuse, Abuja","phone":"0800","email":"hi@acme.ng","logo":None})
    out({})
FAKE="""(()=>{let n=0;const mk=(a)=>a.map(([t,f])=>Object.assign([{transcript:t}],{isFinal:f}));
window.SpeechRecognition=window.webkitSpeechRecognition=function(){this.start=()=>{const k=n++;const me=this;me.__on=true;setTimeout(()=>{if(!me.__on)return;
 const T=["Please meet me on Monday next section","Request for a meeting next section","Ada Obi next section","I would like to discuss the supply contract"][Math.min(k,3)];
 me.onresult&&me.onresult({resultIndex:0,results:mk([[T,true]])});},120)};
 this.stop=()=>{if(!this.__on)return;this.__on=false;setTimeout(()=>this.onend&&this.onend(),20)};};})();"""
def OPEN(pg):
    for n in ("Open attach to your document","Open My main ones"):
        b=pg.get_by_role("button",name=n)
        if b.count(): b.evaluate("e=>e.click()"); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":860},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.route("**/*",route)
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click()
    body=pg.locator(".paper .body"); body.click(); pg.keyboard.type("Dear Sir, this is my letter for the preview test.")
    # --- insert: simple two-step flow, signature from phone
    pg.get_by_role("button",name=re.compile("＋ Insert$")).click()
    ck("insert offers Studio / phone / details", all(pg.get_by_role("button",name=n).count()>=1 for n in ["From Studio","From my device","Details"]))
    with pg.expect_file_chooser() as fc: pg.get_by_role("button",name="From my device").click()
    fc.value.set_files("/tmp/scan1.jpg"); pg.get_by_role("button",name="It is a stamp").wait_for()
    ck("phone picture asks what it is", pg.get_by_role("button",name="Type out the words in it (transcribe)").count()==1 and pg.get_by_role("button",name="It is a signature").count()==1)
    pg.get_by_role("button",name="It is a stamp").click(); pg.wait_for_selector(".lay-panel"); ck("stamp from the device is kept aside until ticked", pg.locator(".lay[data-kind=stamp]").count()==0); OPEN(pg); pg.get_by_label(re.compile("^Use the stamp")).first.evaluate("e=>e.click()"); pg.wait_for_selector(".lay[data-kind=stamp]")
    # --- preview
    pg.get_by_role("button",name="Preview",exact=False).first.click(); pg.wait_for_selector("img[alt='Page 1']",timeout=60000)
    dlg=pg.get_by_role("dialog",name="Preview"); ck("preview shows page 1 as a picture", True)
    ck("tick boxes for stamp and page numbers", dlg.get_by_label("Stamp",exact=True).count()==1 and dlg.get_by_label("Page numbers",exact=True).count()==1)
    z0=dlg.locator("[aria-live=polite]").filter(has_text="%").first.inner_text(); dlg.get_by_role("button",name="Zoom in").click(); z1=dlg.locator("[aria-live=polite]").filter(has_text="%").first.inner_text(); ck(f"zoom in changes size ({z0}->{z1})", z0!=z1)
    dlg.get_by_role("button",name="Whole page").click(); dlg.get_by_role("button",name="Real size").click(); dlg.get_by_role("button",name="Fit width").click()
    # PDF with stamp, then without
    with pg.expect_download(timeout=60000) as d: dlg.get_by_role("button",name="Download PDF").click()
    f1=d.value.path(); n1=len(subprocess.run(["pdfimages","-list",f1],capture_output=True,text=True).stdout.strip().splitlines())-2
    dlg.get_by_label("Stamp",exact=True).uncheck(); pg.wait_for_timeout(2500); pg.wait_for_selector("img[alt='Page 1']")
    with pg.expect_download(timeout=60000) as d: dlg.get_by_role("button",name="Download PDF").click()
    f2=d.value.path(); n2=len(subprocess.run(["pdfimages","-list",f2],capture_output=True,text=True).stdout.strip().splitlines())-2
    print("images with / without stamp:",n1,n2); ck("untick stamp removes it from the PDF", n1>=1 and n2==0)
    dlg.get_by_label("Stamp",exact=True).check(); pg.wait_for_timeout(2500)
    # Word
    with pg.expect_download(timeout=60000) as d: dlg.get_by_role("button",name="Download Word").click()
    wp=d.value.path(); import docx as D; dd=D.Document(wp); wt="\n".join(x.text for x in dd.paragraphs)
    ck("Word file has the typed text", "Dear Sir" in wt); ck("Word file has the stamp picture", any(n.startswith("word/media/") for n in __import__("zipfile").ZipFile(wp).namelist()))
    # picture
    with pg.expect_download(timeout=60000) as d: dlg.get_by_role("button",name="Download picture").click()
    nm=d.value.suggested_filename; print(nm); ck("picture is a JPG", nm.endswith(".jpg") and open(d.value.path(),"rb").read(3)==b"\xff\xd8\xff")
    dlg.get_by_label("Picture type").select_option("png")
    with pg.expect_download(timeout=60000) as d: dlg.get_by_role("button",name="Download picture").click()
    ck("picture can be PNG", d.value.suggested_filename.endswith(".png"))
    dlg.get_by_role("button",name="Print").click(); pg.wait_for_timeout(1200); ck("print starts", pg.get_by_text("Choose your printer").count()==1 or pg.get_by_role("alert").filter(has_text="printer").count()==1)
    ck("no Excel button on a typed document", dlg.get_by_role("button",name="Download Excel").count()==0)
    pg.screenshot(path="/tmp/out1.png"); dlg.get_by_role("button",name="Close preview").click()
    # --- templates: type answers
    pg.get_by_role("button",name="Templates").click(); pg.get_by_role("button",name=re.compile(r"^▤ Formal letter")).click()
    pg.get_by_role("button",name="Ask me, one part at a time").click()
    ck("first question shown", pg.get_by_text("part 1 of 6").count()==1)
    pg.get_by_label("Your address").fill("12 Aso Road, Abuja"); pg.get_by_role("button",name="Next →").click()
    pg.get_by_label("Who is it for?").fill("The Managing Director"); pg.get_by_role("button",name="Next →").click()
    pg.get_by_label("Their organisation and address").fill("Zenith Supplies, Wuse 2"); pg.get_by_role("button",name="Next →").click()
    pg.get_by_label("Subject of the letter").fill("Request for supply"); pg.get_by_role("button",name="Next →").click()
    pg.get_by_label("What do you want to say?").fill("Please send a quote.\nThank you."); pg.get_by_role("button",name="Next →").click()
    pg.get_by_label("Your name").fill("Ada Obi"); pg.get_by_role("button",name="Finish and preview").click()
    pg.wait_for_selector("img[alt='Page 1']",timeout=60000)
    pg.get_by_role("dialog",name="Preview").get_by_role("button",name="Close preview").click(); t=body.inner_text()
    ck("template filled from the answers", "12 Aso Road" in t and "REQUEST FOR SUPPLY" in t and "Please send a quote." in t and "Ada Obi" in t and "[" not in t.split("Dear Sir, this")[0])
    # --- templates: speak, 'next section' moves on by itself
    pg.add_init_script(FAKE)
    pg.goto("http://localhost:3100/docs/write"); pg.get_by_role("button",name="Just start typing").click() if pg.get_by_role("button",name="Just start typing").count() else None
    pg.get_by_role("button",name="Templates").click(); pg.get_by_role("button",name="Memorandum").click(); pg.get_by_role("button",name="Ask me, one part at a time").click()
    pg.get_by_role("button",name="Speak this part").click(); pg.wait_for_selector("text=part 2 of 4",timeout=10000)
    ck("saying 'next section' moves to the next part", pg.get_by_label("From",exact=True).count()==1)
    pg.wait_for_selector("text=part 3 of 4",timeout=10000); ck("and keeps listening, part by part", True)
    pg.wait_for_selector("text=part 4 of 4",timeout=10000); pg.get_by_label("Message").wait_for()
    pg.wait_for_timeout(500); ck("spoken text lands in its own part", pg.get_by_label("Message").input_value().startswith("I would like to discuss"))
    pg.get_by_role("button",name="← Back").last.click(); pg.get_by_role("button",name="← Back").last.click(); pg.get_by_role("button",name="← Back").last.click()
    ck("the words 'next section' are not typed into the part", pg.get_by_label("To",exact=True).input_value()=="Please meet me on Monday")
    ck("no page errors", not errs); print(errs[:3]); pg.screenshot(path="/tmp/out2.png"); b.close()
sys.exit(0 if ok else 1)
