import re, json, zipfile, io
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
def OPEN(pg):
    b=pg.get_by_role("button",name="Open attach to your document")
    if b.count(): b.click(); pg.wait_for_timeout(200)
    b2=pg.get_by_role("button",name="Open My main ones")
    if b2.count(): b2.click(); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,headers={"Access-Control-Allow-Origin":"*"},body="{}"))
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.removeItem('officials_write_layers')"); pg.reload()
    pg.get_by_role("button",name="Blank page").click(); pg.get_by_text("Just start typing").click()
    body=pg.locator(".paper .body"); body.click()
    pg.evaluate("""()=>{document.querySelector('.paper .body').innerHTML='<div>Dear Sir,</div><div><br></div><div>This is the letter text.</div><div><br></div><div>Yours faithfully,</div><div><br></div><div>Signature: ____________</div><div>John Doe</div>'}""")
    def attach(kind_btn, f):
        pg.get_by_role("button",name=re.compile("Insert")).first.click()
        with pg.expect_file_chooser() as fc: pg.locator("button.qs-item",has_text="From my device").click()
        fc.value.set_files(f); pg.get_by_role("button",name=kind_btn).click(); pg.wait_for_timeout(700)
    attach("It is a logo","/tmp/logo.png"); attach("It is a signature","/tmp/sig.png"); attach("It is a stamp","/tmp/stamp.png"); attach("Use it as my letterhead (page top)","/tmp/lh.png")
    ck("nothing is on the page yet (all kept aside)", pg.locator(".paper .lay").count()==0 and pg.locator(".paper[data-letterhead=yes]").count()==0)
    OPEN(pg)
    ck("panel lists all four", pg.get_by_text("Attached to this document").count()==1 and pg.get_by_label(re.compile("^Use the (logo|signature|stamp)")).count()==3 or pg.locator(".lay-panel input[type=checkbox]").count()>=4)
    boxes=pg.locator(".lay-panel .card input[type=checkbox]")
    # tick signature then stamp
    OPEN(pg)
    pg.get_by_label(re.compile("^Use the signature")).check(); pg.wait_for_timeout(300)
    sig=pg.locator(".lay[data-kind=signature]"); ck("signature appears", sig.count()==1)
    sb=sig.bounding_box(); line=pg.locator(".paper .body div",has_text="Signature: ____").first.bounding_box()
    ck("signature sits on the signature line", abs((sb["y"]+sb["height"])-(line["y"]+line["height"]))<14 and sb["x"]>line["x"])
    pg.get_by_label(re.compile("^Use the stamp")).check(); pg.wait_for_timeout(300)
    st=pg.locator(".lay[data-kind=stamp]").bounding_box(); sb=sig.bounding_box()
    ck("stamp is placed beside the signature", st["x"]>=sb["x"]+sb["width"] and abs(st["y"]-sb["y"])<80)
    # logo
    pg.get_by_label(re.compile("^Use the logo")).check(); pg.wait_for_timeout(300)
    lg=pg.locator(".lay[data-kind=logo]").bounding_box(); paper=pg.locator(".paper").bounding_box()
    ck("logo is small and at the top left", lg["width"]<paper["width"]*0.25 and lg["y"]-paper["y"]<60 and lg["x"]-paper["x"]<80)
    first=pg.locator(".paper .body div").first.bounding_box(); ck("text starts below the logo", first["y"]>=lg["y"]+lg["height"]-2)
    pg.get_by_label("Where the From my device logo goes").first.select_option("top-right"); pg.wait_for_timeout(200)
    lg2=pg.locator(".lay[data-kind=logo]").bounding_box(); ck("logo moved to the top right", lg2["x"]>lg["x"]+100)
    pg.get_by_label("Shape of the logo").select_option("round"); pg.wait_for_timeout(500)
    ck("logo became round (square picture)", pg.evaluate("(()=>{const i=document.querySelector('.lay[data-kind=logo] img');return i.naturalWidth===i.naturalHeight})()"))
    # letterhead
    pg.get_by_label(re.compile("^Use the letterhead")).check(); pg.wait_for_timeout(200)
    ck("letterhead is the page background", pg.locator(".paper[data-letterhead=yes]").count()==1)
    # drag: signature front -> move
    for nm in ("Hide buttons","Hide tools"):
        if pg.get_by_role("button",name=nm).count(): pg.get_by_role("button",name=nm).click()
    pg.wait_for_timeout(400)
    pg.locator(".lay[data-kind=signature]").scroll_into_view_if_needed(); pg.wait_for_timeout(200); s0=pg.locator(".lay[data-kind=signature]").bounding_box(); print("sig box",s0, "topmost:", pg.evaluate("(b)=>document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.outerHTML.slice(0,80)", s0)); pg.mouse.move(s0["x"]+s0["width"]/2,s0["y"]+s0["height"]/2); pg.mouse.down(); pg.mouse.move(s0["x"]+s0["width"]/2-30,s0["y"]+s0["height"]/2-20,steps=5); pg.mouse.up()
    s1=pg.locator(".lay[data-kind=signature]").bounding_box(); ck("dragging moves it", s1["x"]<s0["x"]-20 and s1["y"]<s0["y"]-10)
    g=pg.locator(".lay[data-kind=signature] .lay-grip").bounding_box(); pg.mouse.move(g["x"]+g["width"]/2,g["y"]+g["height"]/2); pg.mouse.down(); pg.mouse.move(g["x"]+g["width"]/2+50,g["y"]+g["height"]/2+10,steps=5); pg.mouse.up()
    s2=pg.locator(".lay[data-kind=signature]").bounding_box(); ck("dragging the corner makes it bigger", s2["width"]>s1["width"]+30)
    # right-click menu -> back, one click closes
    pg.locator(".lay[data-kind=signature]").click(button="right",position={"x":10,"y":10}); ck("menu opens", pg.get_by_role("menu").count()==1)
    pg.get_by_role("menuitem",name="Send to back").click(); ck("one click and the menu is gone", pg.get_by_role("menu").count()==0)
    ck("signature is now behind the text", pg.locator(".lay[data-kind=signature]").get_attribute("data-z")=="back")
    pg.locator(".lay[data-kind=stamp]").click(button="right",position={"x":5,"y":5}); pg.wait_for_timeout(600); pg.mouse.click(300,5); ck("tapping elsewhere also closes it", pg.get_by_role("menu").count()==0)
    # preview + pdf
    pg.get_by_role("button",name="Preview and download").click(); pg.wait_for_selector("[role=dialog] canvas, [role=dialog] img",timeout=15000)
    dlg=pg.get_by_role("dialog",name=re.compile("Preview",re.I))
    ck("preview has ticks for letterhead, logo, signature, stamp", all(dlg.get_by_label(re.compile(n,re.I)).count()>=1 for n in ["Letterhead","Logo","Signature","Stamp"]))
    with pg.expect_download() as d: dlg.get_by_role("button",name="Download PDF").first.click()
    path=d.value.path(); data=open(path,"rb").read(); ck("PDF made", data[:4]==b"%PDF" and len(data)>3000)
    n_img=len(re.findall(rb"/Subtype\s*/Image",data)); ck("PDF holds the pictures (letterhead, logo, signature, stamp)", n_img>=4)
    dlg.get_by_label(re.compile("Stamp",re.I)).first.uncheck()
    with pg.expect_download() as d2: dlg.get_by_role("button",name="Download PDF").first.click()
    n2=len(re.findall(rb"/Subtype\s*/Image",open(d2.value.path(),"rb").read())); print("images",n_img,n2); ck("unticking the stamp in the preview leaves it out", n2<n_img)
    ck("no page errors", not errs); print(errs)
    b.close()
print("ALL PASS" if ok else "SOME FAILED")
