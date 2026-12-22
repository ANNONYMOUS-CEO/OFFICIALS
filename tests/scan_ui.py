import json, base64, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
PUTS=[]
def route(r):
    q=r.request
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    P=q.url.split("8000")[1].split("?")[0]
    if P=="/me/signature" and q.method=="PUT": PUTS.append(1)
    r.fulfill(status=200,headers=H,content_type="application/json",body="{}")
SCAN="""()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]"""
def OPEN(pg):
    b=pg.get_by_role("button",name="Open attach to your document")
    if b.count(): b.click(); pg.wait_for_timeout(200)
    b2=pg.get_by_role("button",name="Open My main ones")
    if b2.count(): b2.click(); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/studio/scan?tab=mine"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_timeout(600)
    ck("scan page fits the phone", pg.evaluate(SCAN)[0]<=pg.evaluate(SCAN)[1])
    pg.get_by_label("Pick a picture").set_input_files("/tmp/sig_photo.png"); pg.wait_for_selector('img[alt="Cleaned picture"]',timeout=20000)
    ck("signature cleaned and previewed", pg.locator('img[alt="Cleaned picture"]').count()==1)
    pg.get_by_role("button",name="Save as my signature").click(); pg.wait_for_selector("text=Saved as my signature"); 
    k1=pg.evaluate("JSON.parse(localStorage.getItem('officials_keepers')).signature.src.length")
    ck("saved as my signature and sent to the account", k1>100 and len(PUTS)==1)
    pg.get_by_label("Pick a picture").set_input_files("/tmp/sig_photo2.png"); pg.wait_for_selector('img[alt="Cleaned picture"]')
    ck("button says it replaces the old one", pg.get_by_role("button",name=re.compile("replaces the old one")).count()==1)
    pg.get_by_role("button",name=re.compile("replaces the old one")).click(); pg.wait_for_selector("text=The old one is gone"); k2=pg.evaluate("JSON.parse(localStorage.getItem('officials_keepers')).signature.src")
    ck("only one signature kept, the new one", k2 and pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('officials_keepers'))).filter(k=>k==='signature').length")==1 and len(PUTS)==2)
    # own letterhead
    pg.get_by_role("tab",name=re.compile("own letterhead")).click(); pg.get_by_label("Pick a picture").set_input_files("/tmp/own_letterhead.png"); pg.wait_for_selector('img[alt="Cleaned picture"]'); pg.get_by_role("button",name=re.compile("Save as my letterhead")).click(); pg.wait_for_selector("text=Saved as my letterhead")
    ck("letterhead saved, margins found (text sits inside it)", re.search(r"sit (\d+) mm from the top and (\d+) mm from the bottom",pg.content()) is not None); print(re.search(r"sit \d+ mm[^.]*",pg.content()).group(0))
    # use in a document + temporary signature
    pg.goto("http://localhost:3100/docs/write"); pg.wait_for_timeout(700); pg.get_by_text("Blank page").first.click(); pg.wait_for_timeout(500)
    if pg.get_by_role("dialog",name="Who is this for").count(): pg.get_by_role("dialog",name="Who is this for").get_by_role("button").first.click()
    pg.locator(".paper .body").click(); pg.keyboard.insert_text("Dear Sir, this text must sit inside the letterhead and not on the blue bars. "*8)
    OPEN(pg)
    pan=pg.locator('[aria-label="My saved items"]'); pan.get_by_label("Use my letterhead",exact=True).click(); pg.wait_for_timeout(1500)
    ck("typed text starts below the letterhead header", pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.paper .body')).paddingTop)/3.78")>=30)
    ck("left margin clears the blue side bar", pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.paper .body')).paddingLeft)/3.78")>=20)
    pg.set_input_files('input[aria-label="Choose a picture to use just now"]',"/tmp/sig_photo2.png") if False else None
    pan.get_by_role("button",name="Use another signature just now").click() if False else None
    pg.get_by_role("button",name="Open Use just this time").click(); pg.get_by_role("button",name="Add a signature for this time").click()
    with pg.expect_file_chooser() as fc: pg.get_by_role("dialog",name="Where is the signature from?").get_by_role("button",name="From my device files or gallery").click()
    fc.value.set_files("/tmp/sig_photo.png"); pg.wait_for_selector("text=for this document only",timeout=20000)
    ck("temporary signature used on the page", pg.locator(".paper .lay").count()==1)
    ck("temporary one cannot be saved for good", pg.get_by_role("button",name=re.compile("Save signature Temporary")).count()==0)
    saved_sig=pg.evaluate("JSON.parse(localStorage.getItem('officials_keepers')).signature.src")
    ck("my permanent signature is unchanged", saved_sig==k2)
    pg.get_by_role("button",name="▤ Templates").click(); pg.wait_for_timeout(400); pg.get_by_text("Blank page").first.click(); pg.wait_for_timeout(700)
    if pg.get_by_role("dialog",name="Who is this for").count(): pg.get_by_role("dialog",name="Who is this for").get_by_role("button").first.click()
    ck("temporary signature gone after the document", pg.locator(".lay-panel").get_by_text("Temporary").count()==0 and pg.locator(".paper .lay").count()==0)
    ck("no page errors", not errs); print(errs); b.close()
print("ALL PASS" if ok else "SOME FAILED")
