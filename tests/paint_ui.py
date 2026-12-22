from playwright.sync_api import sync_playwright
import sys
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":800,"height":1000}); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
    pg.route("**/*", lambda r: r.continue_() if "localhost:3100" in r.request.url else r.fulfill(status=200,body="{}",content_type="application/json"))
    pg.goto("http://localhost:3100/studio/photo"); pg.set_input_files("input[type=file]","/tmp/paint.png"); pg.wait_for_function("document.querySelector('canvas') && document.querySelector('canvas').width>100")
    px=lambda x,y: pg.evaluate("([x,y])=>{const c=document.querySelector('canvas');return [...c.getContext('2d').getImageData(x,y,1,1).data].slice(0,3)}",[x,y])
    box=pg.locator("canvas").bounding_box(); sc=box["width"]/800
    P=lambda x,y:(box["x"]+x*sc, box["y"]+y*sc)
    # draw
    pg.get_by_role("button",name="Colour #d62828").click(); pg.get_by_role("slider",name="Brush size").fill("20")
    x0,y0=P(500,300); pg.mouse.move(x0,y0); pg.mouse.down(); pg.mouse.move(*P(560,300),steps=5); pg.mouse.up()
    r=px(530,300); ck("drawn line is red", r[0]>180 and r[1]<80)
    pg.get_by_role("button",name="Undo").click(); ck("undo removes the line", px(530,300)[0]>200 and px(530,300)[2]<60)
    # fill inside white rectangle with blue
    pg.get_by_role("button",name="Fill").click(); pg.get_by_role("button",name="Colour #1d3f9e").click(); pg.mouse.click(*P(200,170))
    r=px(200,170); ck("fill colours the white area blue", r[2]>120 and r[0]<80); ck("fill stays inside its area", px(50,50)[1]>120 and px(50,50)[2]<100)
    # pick colour from the yellow side
    pg.get_by_role("button",name="Pick colour").click(); pg.mouse.click(*P(600,500)); v=pg.get_by_label("Pick any colour").input_value(); ck("pick copies yellow", v.startswith("#f0c8") or v=="#f0c814")
    # clone yellow onto the green side
    pg.get_by_role("button",name="Clone").click(); pg.mouse.click(*P(600,400)); pg.mouse.move(*P(150,450)); pg.mouse.down(); pg.mouse.move(*P(200,450),steps=4); pg.mouse.up()
    r=px(170,450); ck("clone copies yellow onto the green side", r[0]>200 and r[1]>170 and r[2]<80)
    # crop
    pg.get_by_role("button",name="Crop").click(); pg.mouse.move(*P(100,100)); pg.mouse.down(); pg.mouse.move(*P(500,400),steps=4); pg.mouse.up(); pg.get_by_role("button",name="Apply crop").click()
    w=pg.evaluate("document.querySelector('canvas').width"); h=pg.evaluate("document.querySelector('canvas').height"); print(w,h); ck("crop keeps only the box", 380<w<420 and 280<h<320)
    pg.get_by_role("button",name="Turn right").click(); ck("turn swaps width and height", pg.evaluate("document.querySelector('canvas').width")==h)
    with pg.expect_download() as d: pg.get_by_role("button",name="Download PNG").click()
    ck("png downloads", open(d.value.path(),"rb").read()[:4]==b"\x89PNG")
    pg.get_by_role("button",name="Use in a document").click(); pg.wait_for_url("**/docs/write"); pg.wait_for_selector(".paper .body img[data-kind=pic]",timeout=10000); ck("edited picture arrives in the typed document", True)
    ck("no page errors", not errs); print(errs[:2]); b.close()
sys.exit(0 if ok else 1)
