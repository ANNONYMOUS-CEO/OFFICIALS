from playwright.sync_api import sync_playwright
import zipfile, io, sys
ok = True
def chk(n, c):
    global ok; print(("PASS " if c else "FAIL ") + n); ok = ok and c
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 800}, accept_downloads=True); pg = ctx.new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200, body="{}", content_type="application/json"))
    pg.goto("http://localhost:3100/docs/pack"); pg.wait_for_selector("text=Scan and pack")
    pg.set_input_files("input[type=file][multiple]", ["/tmp/scan0.jpg", "/tmp/scan1.jpg", "/tmp/scan2.jpg"])
    pg.wait_for_selector("text=Your pages (3)", timeout=20000); chk("three pages added", True)
    pg.get_by_role("button", name="Add a section name").click()
    pg.get_by_role("textbox", name="Section name").fill("Certificates")
    for _ in range(3): pg.get_by_role("button", name="Move up").last.click()
    pg.get_by_role("button", name="Edit page 1").click(); pg.get_by_role("button", name="Black & white").click()
    pg.wait_for_function("document.querySelector('[role=dialog] img') != null")
    pg.get_by_role("button", name="Turn right").click(); pg.wait_for_timeout(500)
    pg.get_by_role("button", name="Done").click()
    chk("filter recorded", pg.locator("text=Black & white").count() > 0 and pg.locator("text=turned 90").count() > 0)
    pg.get_by_role("textbox", name="Title", exact=True).fill("Company docs"); pg.get_by_label("Under the title (optional)").fill("For Ministry")
    with pg.expect_download(timeout=60000) as d: pg.get_by_role("button", name="Download PDF").click()
    path = d.value.path(); data = open(path, "rb").read()
    chk("pdf header", data[:5] == b"%PDF-"); chk("pdf size sane", 20000 < len(data) < 8_000_000)
    pg.wait_for_selector("text=Done:"); print(pg.locator("[role=status]").last.inner_text())
    pg.screenshot(path="/tmp/pack.png", full_page=True)
    pg.get_by_label("File size").select_option("0.5")
    with pg.expect_download(timeout=90000) as d2: pg.get_by_role("button", name="Download PDF").click()
    small = open(d2.value.path(), "rb").read(); chk("size limit respected", len(small) <= 500_000)
    open("/tmp/pack.pdf","wb").write(data)
    with pg.expect_download() as d3: pg.get_by_role("button", name="Download pictures").click()
    z = zipfile.ZipFile(d3.value.path()); chk("zip valid, 3 jpgs", z.testzip() is None and z.namelist() == ["01.jpg", "02.jpg", "03.jpg"] and z.read("01.jpg")[:2] == b"\xff\xd8")
    pg.set_input_files("input[type=file][multiple]", ["/tmp/pack.png"]) if False else None
    chk("no page errors", not errs); print(errs[:2])
    b.close()
sys.exit(0 if ok else 1)
