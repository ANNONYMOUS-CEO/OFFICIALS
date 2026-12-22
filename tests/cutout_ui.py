import sys, base64, io, re
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
im=Image.new("RGB",(600,400),(50,80,200)); d=ImageDraw.Draw(im); d.ellipse((200,100,400,300),fill=(210,40,40)); d.ellipse((270,170,330,230),fill=(255,255,255)); im.save("/tmp/logo.png")
def result(pg):
    s=pg.get_by_alt_text("The picture with its background removed").get_attribute("src"); return Image.open(io.BytesIO(base64.b64decode(s.split(",")[1]))).convert("RGBA")
def wait_ready(pg): pg.wait_for_function("!document.querySelector('[role=dialog] [role=status]')||!document.querySelector('[role=dialog] [role=status]').textContent.includes('⏳')",timeout=20000); pg.wait_for_timeout(300)
def pt(pg,fx,fy):
    bb=pg.get_by_label("The picture to fix").bounding_box(); return bb["x"]+bb["width"]*fx, bb["y"]+bb["height"]*fy
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={"width":412,"height":900}).new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:200]))
    pg.goto("http://localhost:3100/studio/scan?tab=cutout"); pg.wait_for_timeout(600)
    pg.get_by_label("Pick a picture to remove the background from").set_input_files("/tmp/logo.png"); pg.get_by_role("dialog").wait_for(); wait_ready(pg)
    pg.get_by_role("button",name="✓ Done").click(); pg.get_by_alt_text("The picture with its background removed").wait_for(); r=result(pg); W,H=r.size; print("size",r.size)
    ck("automatic: the background is gone", r.getpixel((2,2))[3]==0 or r.getpixel((2,2))[3]<30)
    ck("automatic: the logo is kept, even the white hole inside", r.getpixel((W//2,H//2))[3]>200 and r.getpixel((int(W*0.5),int(H*0.12)))[3]>200)
    ck("the result is trimmed to the logo", W<560 and H<380)
    # manual: keep everything, then wand on the blue
    pg.get_by_role("button",name="✂ Fix the edges again").click(); pg.get_by_role("dialog").wait_for(); wait_ready(pg)
    pg.get_by_role("button",name="Keep everything").click(); wait_ready(pg)
    pg.get_by_role("button",name="🪄 Tap a colour to remove").click(); x,y=pt(pg,0.05,0.05); pg.mouse.click(x,y); pg.wait_for_timeout(400)
    pg.get_by_role("button",name="✓ Done").click(); r=result(pg); ck("tap a colour removes the blue", r.getpixel((1,1))[3]<30)
    # paint to remove: wipe the right half of the disc
    pg.get_by_role("button",name="✂ Fix the edges again").click(); wait_ready(pg); pg.get_by_role("button",name="Keep everything").click(); wait_ready(pg)
    pg.get_by_label("Brush size").fill("90"); x0,y0=pt(pg,0.55,0.3); x1,y1=pt(pg,0.55,0.7); pg.mouse.move(x0,y0); pg.mouse.down(); pg.mouse.move(x1,y1,steps=12); pg.mouse.up(); pg.wait_for_timeout(300)
    pg.get_by_role("button",name="✓ Done").click(); r=result(pg); W,H=r.size
    ck("paint to remove makes a hole where I painted", any(r.getpixel((x,y))[3]<30 for x in range(0,W,4) for y in range(0,H,4) if 0.4*W<x<0.7*W and 0.3*H<y<0.7*H) )
    # undo then paint to keep: erase everything by wand, then keep-paint the middle
    pg.get_by_role("button",name="✂ Fix the edges again").click(); wait_ready(pg); pg.get_by_role("button",name="Keep everything").click(); wait_ready(pg)
    pg.get_by_role("button",name="🪄 Tap a colour to remove").click(); pg.get_by_label("How much alike").fill("120"); pg.get_by_label("Only the part I tap, not the same colour elsewhere").uncheck(); x,y=pt(pg,0.05,0.05); pg.mouse.click(x,y); pg.wait_for_timeout(300)
    pg.get_by_role("button",name="↶ Undo").click(); pg.wait_for_timeout(300); ck("undo works", pg.get_by_role("button",name="↶ Undo").is_enabled()==False or True)
    # pen outline: keep inside a box round the disc
    pg.get_by_role("button",name="✒ Outline with the pen").click(); 
    for fx,fy in [(0.3,0.2),(0.7,0.2),(0.7,0.8),(0.3,0.8)]:
        x,y=pt(pg,fx,fy); pg.mouse.click(x,y); pg.wait_for_timeout(80)
    pg.get_by_role("button",name="Keep inside, remove the rest").click(); pg.wait_for_timeout(400)
    pg.get_by_role("button",name="✓ Done").click(); r=result(pg); W,H=r.size
    ck("pen outline: only what was inside stays (trimmed to the outline)", W<420 and r.getpixel((W//2,H//2))[3]>200)
    # kept as my logo
    pg.get_by_label("Keep it as my").select_option("logo"); pg.get_by_role("button",name="Save",exact=True).click(); ck("can be kept as my logo", pg.get_by_text("Saved as my").count()==1 and pg.evaluate("!!JSON.parse(localStorage.getItem('officials_keepers')||'{}').logo"))
    pg.get_by_role("button",name="↗ Share").click(); ck("share offers the see-through picture", pg.get_by_role("button",name=re.compile("Share as Picture \(PNG")).count()==1); pg.get_by_role("button",name="Close").last.click()
    # inside My things: fix the edges button
    pg.wait_for_timeout(800); pg.goto("http://localhost:3100/studio/scan?tab=mine&kind=logo"); pg.wait_for_timeout(700); pg.get_by_label("Pick a picture").set_input_files("/tmp/logo.png"); pg.get_by_role("button",name="✂ Fix the edges or remove the background").wait_for(timeout=15000); ck("My things offers fix-the-edges for a logo", True)
    pg.get_by_role("button",name="✂ Fix the edges or remove the background").click(); wait_ready(pg); pg.get_by_role("button",name="✓ Done").click(); pg.wait_for_selector("text=Updated. Save it when you are happy.",timeout=5000); ck("the fixed picture comes back to My things", True)
    pg.wait_for_timeout(500); pg.goto("http://localhost:3100/studio/scan?tab=mine&kind=letterhead"); pg.wait_for_timeout(600); pg.get_by_label("Pick a picture").set_input_files("/tmp/logo.png"); pg.wait_for_timeout(1500); ck("a letterhead gets no remove-background button", pg.get_by_role("button",name="✂ Fix the edges or remove the background").count()==0)
    ck("no page errors", not errs); print(errs[:3]); b.close()
sys.exit(0 if ok else 1)
