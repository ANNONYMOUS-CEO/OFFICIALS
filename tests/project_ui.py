from playwright.sync_api import sync_playwright
import sys, subprocess
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":390,"height":800},accept_downloads=True); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs/project"); pg.wait_for_selector("text=Project documentation")
    pg.get_by_role("button",name="Download PDF").click(); ck("name required", pg.get_by_text("Give the project a name first.").count()==1)
    pg.get_by_label("Project name").fill("Wuse bridge repair"); pg.get_by_label("Client").fill("FCTA"); pg.get_by_label("Location").fill("Wuse, Abuja")
    pg.get_by_label("Summary").fill("Repair of a 90 metre bridge."); pg.get_by_label("Scope of work (one item per line)").fill("Site clearing\nDrainage\nTarring")
    pg.get_by_label("These photos show").select_option("before"); pg.set_input_files("input[type=file][multiple]",["/tmp/scan0.jpg"]); pg.wait_for_selector("text=Photos (1)")
    pg.get_by_label("These photos show").select_option("after"); pg.set_input_files("input[type=file][multiple]",["/tmp/scan1.jpg","/tmp/table.jpg"]); pg.wait_for_selector("text=Photos (3)")
    pg.get_by_label("Caption for photo 1").fill("Cracked deck at the start")
    pg.get_by_label("Sign-off by (optional)").fill("Mr Bello"); pg.get_by_label("Their position").fill("Project manager")
    with pg.expect_download(timeout=60000) as d: pg.get_by_role("button",name="Download PDF").click()
    path=d.value.path(); open("/tmp/proj.pdf","wb").write(open(path,"rb").read())
    t=subprocess.run(["pdftotext","-layout",path,"-"],capture_output=True,text=True).stdout
    ck("pdf has facts, scope bullets, caption, sign-off", all(x in t for x in ["Wuse bridge repair","FCTA","Site clearing","Cracked deck","Mr Bello","Project manager"]))
    pages=subprocess.run(["pdfinfo",path],capture_output=True,text=True).stdout; print([l for l in pages.splitlines() if "Pages" in l])
    ck("no page errors", not errs)
    b.close()
sys.exit(0 if ok else 1)
