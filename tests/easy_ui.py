import json, base64, re
from playwright.sync_api import sync_playwright
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
S="data:image/png;base64,"+base64.b64encode(open("/tmp/stamp.png","rb").read()).decode()
L="data:image/png;base64,"+base64.b64encode(open("/tmp/logo.png","rb").read()).decode()
H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"}
def route(r):
    q=r.request; P=q.url.split("8000")[1].split("?")[0]
    if q.method=="OPTIONS": return r.fulfill(status=204,headers=H)
    b={}
    if P.startswith("/brand/"): b={"name":"Acme","logo":L}
    elif P=="/me/signature": b={"signature":S}
    elif P=="/docs/restructure": b={"text":"I would like to request leave from the 8th to the 20th of October to attend my sister's wedding. I will return to work immediately after.","left_today":5}
    r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps(b))
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":412,"height":900}); pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:150])); pg.route("http://localhost:8000/**",route); pg.on("dialog",lambda d:d.accept())
    pg.goto("http://localhost:3100/docs/write"); pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_timeout(800)
    ck("sales and work agreements are in the list", pg.get_by_text("Sales agreement").count()>=1 and pg.get_by_text("Work agreement").count()>=1)
    pg.locator("button.qs-item",has_text="Formal letter").first.click() if pg.locator("button.qs-item",has_text="Formal letter").count() else pg.get_by_text("Formal letter").first.click()
    pg.wait_for_timeout(400)
    dlg=pg.get_by_role("dialog",name="Templates"); dlg.get_by_text("Ask me, one part at a time").click()
    ans=["I live at number 90 Wuse Zone 2 Abuja","the Managing Director","Yesterday Limited, 15 Apapa road Lagos","Request for leave"]
    for a in ans:
        dlg.locator("textarea").first.fill(a); dlg.get_by_role("button",name="Next →").click()
        if dlg.get_by_role("group",name="Suggestion").count():
            ck("suggestion asks 'Use this?' (no AI wording)", dlg.get_by_text("Use this?").count()==1 and "AI" not in dlg.get_by_role("group",name="Suggestion").inner_text())
            dlg.get_by_role("button",name="✓ Accept").click()
    ck("body question offers Write this for me", dlg.get_by_role("button",name="✨ Write this for me").count()==1)
    dlg.get_by_role("button",name="✨ Write this for me").click(); dlg.get_by_label("What you want to say").fill("i want leave 8 to 20 october sister wedding")
    dlg.get_by_role("button",name="Write it for me").click(); pg.wait_for_timeout(600)
    ck("helper wrote the part into the box", "sister's wedding" in dlg.get_by_label("What do you want to say?").input_value())
    dlg.get_by_role("button",name="Next →").click()
    dlg.locator("textarea").first.fill("my name is mohammed mustafa"); 
    dlg.get_by_role("button",name=re.compile("Finish and preview|Next →")).click(); pg.wait_for_timeout(300)
    ck("name suggestion shown", "Mohammed Mustafa" in dlg.get_by_role("group",name="Suggestion").inner_text())
    dlg.get_by_role("button",name="✓ Accept").click(); pg.wait_for_timeout(1500)
    if dlg.count() and dlg.get_by_text("That is everything").count(): dlg.get_by_text("Put them in as I wrote them").click(); pg.wait_for_timeout(1500)
    pv=pg.get_by_role("dialog",name="Preview"); pv.wait_for(timeout=20000)
    ck("preview opens by itself after the questions", pv.count()==1)
    ck("preview offers my saved letterhead/logo/signature to tick", all(pv.get_by_label(n).count()==1 for n in ["Logo","Signature"]))
    ck("saved items start unticked", not pv.get_by_label("Signature",exact=True).is_checked())
    pv.get_by_label("Signature",exact=True).click(); pg.wait_for_timeout(2500)
    ck("ticking the signature remakes the preview", pv.locator("img").count()>=1)
    pv.get_by_role("button",name="✥ Rearrange on the page").click(); pg.wait_for_timeout(800)
    ck("rearrange closes preview and opens the focus page", pv.count()==0 and pg.locator(".paper .lay").count()>=1 and pg.get_by_role("button",name="✓ Done, back to preview").count()==1)
    pg.get_by_role("button",name="✓ Done, back to preview").click(); pg.wait_for_timeout(1500)
    ck("done brings the preview back", pg.get_by_role("dialog",name="Preview").count()==1)
    pg.go_back(); pg.wait_for_timeout(600)
    ck("phone Back button closes the preview and stays on the document", pg.get_by_role("dialog",name="Preview").count()==0 and "/docs/write" in pg.url and pg.locator(".paper .body").first.is_visible())
    t=pg.locator(".paper .body").inner_text()
    ck("name is just the name", "Mohammed Mustafa" in t and "my name is" not in t.lower())
    ck("address is just the address", "number 90 Wuse" in t.replace("Number","number") and "I live at" not in t)
    # a full page continues on a new page by itself
    pg.locator(".paper .body").click(); pg.keyboard.press("Control+End")
    long="Paragraph. "+("This is a long sentence that fills the page nicely and keeps going. "*12)
    for i in range(14): pg.keyboard.insert_text(long); pg.keyboard.press("Enter")
    pg.wait_for_timeout(2500)
    n=pg.locator(".pgthumb").count(); ck(f"a full page made more pages by itself ({n})", n>=2)
    for k in range(n):
        pg.locator(f".pgthumb[data-i='{k}']").click(); pg.wait_for_timeout(500)
        h=pg.evaluate("(()=>{const b=document.querySelector('.paper .body');const kids=[...b.children].filter(c=>!c.classList.contains('mv'));const l=kids[kids.length-1];return l?l.offsetTop+l.offsetHeight:0})()")
        ck(f"page {k+1} content ends inside the sheet ({h}px of 1123)", h<=1123-20*3.78)
    ck("no page errors", not errs); print(errs)
    pg.screenshot(path="/tmp/easy.png"); b.close()
print("ALL PASS" if ok else "SOME FAILED")
