from playwright.sync_api import sync_playwright
import sys, subprocess
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":390,"height":800},accept_downloads=True); pg=ctx.new_page()
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/docs/pack"); pg.get_by_label("Or start from a checklist").select_option(label="Company profile")
    ck("ten sections created", pg.get_by_role("textbox",name="Section name").count()==10)
    pg.locator("input[type=file][multiple]").nth(2).set_input_files(["/tmp/scan0.jpg","/tmp/scan1.jpg"])  # CAC certificate section
    pg.wait_for_selector("text=Your pages (2)",timeout=20000)
    pg.locator("input[type=file][multiple]").nth(5).set_input_files(["/tmp/scan2.jpg"])
    pg.wait_for_selector("text=Your pages (3)",timeout=20000)
    names=pg.evaluate("[...document.querySelectorAll('ul li')].map(l=>l.querySelector('input')?l.querySelector('input').value:'PAGE')")
    print(names[:8]); ck("pages sit under the section they were added to", names[1]=="CAC certificate of incorporation" and names[2:4]==["PAGE","PAGE"])
    with pg.expect_download(timeout=60000) as d: pg.get_by_role("button",name="Download PDF").click()
    t=subprocess.run(["pdftotext","-layout",d.value.path(),"-"],capture_output=True,text=True).stdout
    ck("contents lists only sections that have pages", "CAC certificate of incorporation" in t and "Tax clearance" not in t.split("Contents")[1].split("\f")[0] if "Contents" in t else False)
    b.close()
sys.exit(0 if ok else 1)
