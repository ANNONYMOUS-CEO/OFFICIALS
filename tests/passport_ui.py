import sys, subprocess, re
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
ok=True
def ck(n,c):
    global ok; print(("PASS " if c else "FAIL ")+n); ok=ok and c
im=Image.new("RGB",(800,1000),(230,140,40)); ImageDraw.Draw(im).ellipse((300,200,500,500),fill=(190,130,90)); im.save("/tmp/pp.jpg")
HOOK="""window.__passportML=async(c)=>{const W=c.width,H=c.height;const cut=document.createElement('canvas');cut.width=W;cut.height=H;const g=cut.getContext('2d');g.fillStyle=window.__skin||'#b9825a';const top=window.__top??0.13;g.beginPath();g.ellipse(W*.5,H*(top+0.2),W*.17,H*.2,0,0,7);g.fill();g.beginPath();g.ellipse(W*.5,H*1.02,W*.45,H*.3,0,0,7);g.fill();
return {cut,face:{cx:W*.5,chinY:H*(top+0.4),tilt:0,h:H*.3},faces:1}}"""
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]); ctx=b.new_context(viewport={"width":412,"height":900},accept_downloads=True,permissions=["camera"]); pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.add_init_script(HOOK)
    pg.goto("http://localhost:3100/studio/scan?tab=passport")
    ck("front and back camera buttons are there", pg.get_by_role("button",name="🤳 Front camera").count()==1 and pg.get_by_role("button",name="📷 Back camera").count()==1)
    pg.get_by_role("button",name="🤳 Front camera").click(); pg.get_by_role("dialog").wait_for(); ck("camera opens with a switch button and a face guide", pg.get_by_label("Switch between the front and back camera").count()==1 and pg.locator("dialog,[role=dialog] svg ellipse").count()==1)
    pg.wait_for_timeout(1500); pg.get_by_label("Snap this page").click(); pg.get_by_alt_text("Your passport photo").wait_for(timeout=15000); ck("a camera snap becomes a passport photo", True)
    pg.get_by_label("Pick a picture").set_input_files("/tmp/pp.jpg"); pg.get_by_alt_text("Your passport photo").wait_for(timeout=15000); pg.wait_for_timeout(500)
    def photo(): 
        d=pg.get_by_alt_text("Your passport photo").get_attribute("src"); import base64; open("/tmp/ppo.jpg","wb").write(base64.b64decode(d.split(",")[1])); return Image.open("/tmp/ppo.jpg").convert("RGB")
    o=photo(); print("size",o.size); ck("photo is 35 x 45 mm at 600 dpi", abs(o.size[0]-827)<=1 and abs(o.size[1]-1063)<=1)
    W,H=o.size; px=o.load()
    top=next(y for y in range(H) if any(sum(abs(a-c) for a,c in zip(px[x,y],(255,255,255)))>60 for x in range(0,W,3)))
    print("top",top/H); ck("the hair top sits about 10% from the top (Nigerian standard)", 0.085<top/H<0.115)
    ck("white background by default", px[5,5]==(255,255,255))
    pg.get_by_role("button",name="Blue background",exact=True).click(); pg.wait_for_timeout(400); c=photo().getpixel((5,5)); ck("blue background applied", c[2]>150 and c[0]<90)
    ck("automatic mode shows the three main backgrounds up front", pg.get_by_role("button",name="Red background").count()==1 and pg.get_by_role("button",name="Green background").count()==0)
    pg.get_by_role("button",name="Red background").click(); pg.wait_for_timeout(400); c=photo().getpixel((5,5)); ck("red background applied", c[0]>150 and c[1]<80)
    pg.get_by_role("button",name="🎛 Edit it myself").click(); ck("manual controls appear on request", pg.get_by_label("Smooth the skin").count()==1)
    pg.get_by_role("button",name="Green background",exact=True).click(); pg.wait_for_timeout(400); c=photo().getpixel((5,5)); ck("green background applied", c[1]>c[0] and c[1]>c[2])
    pg.get_by_role("button",name="White background",exact=True).click()
    with pg.expect_download() as d: pg.get_by_role("button",name="⬇ Download this photo").click()
    ck("single photo downloads as a picture", d.value.suggested_filename.endswith(".jpg"))
    pg.get_by_role("button",name="↗ Share").click(); ck("Share asks which kind of file", pg.get_by_role("button",name="Share as Picture (JPEG)").count()==1 and pg.get_by_role("button",name="Share as Picture (PNG)").count()==1 and pg.get_by_role("button",name="Share as PDF").count()==1)
    with pg.expect_download() as dsh: pg.get_by_role("button",name="Share as PDF").click()
    ck("it shows it is working, then hands over the file", dsh.value.suggested_filename.endswith(".pdf") and pg.get_by_text("no share list").count()==1)
    pg.get_by_role("button",name="Close").last.click()
    pg.get_by_role("button",name="Sheet to print and cut").click(); pg.get_by_alt_text("The sheet of passport photos to print").wait_for()
    ck("default sheet: 4 across, 5 down, 20 photos", pg.get_by_text("20 photos").count()==1 and pg.get_by_text("4 across, 5 down").count()==1)
    ck("gap to cut and margin are shown, size stays exact", pg.get_by_text("Gap between photos 5 mm, page margin 10 mm").count()==1 and pg.get_by_text("exactly 35 × 45 mm").count()==1)
    pg.get_by_label("Photos across").select_option("6"); pg.get_by_label("Photos down").select_option("6"); ck("6 across and 6 down is 36 photos", pg.get_by_text("36 photos").count()==1)
    pg.get_by_label("Photos across").select_option("5"); pg.get_by_label("Photos down").select_option("4"); ck("5 across and 4 down is 20 photos", pg.get_by_text("20 photos").count()==1)
    pg.get_by_label("Photos across").select_option("4"); pg.get_by_label("Photos down").select_option("4"); ck("4 by 4 is 16 photos", pg.get_by_text("16 photos").count()==1)
    pg.get_by_role("button",name="Make it 32 photos").click(); ck("quick 32 picks 6 x 6 and leaves 4 places empty", pg.get_by_text("32 photos").count()==1 and pg.get_by_text("4 places left empty").count()==1)
    pg.get_by_role("button",name="Make it 8 photos").click(); ck("quick 8", pg.get_by_text("8 photos").count()==1)
    pg.get_by_role("button",name="Make it 20 photos").click()
    pg.get_by_role("button",name="＋ Add this photo to the sheet").click(); pg.get_by_role("button",name="Blue background",exact=True).click(); pg.wait_for_timeout(300); pg.get_by_role("button",name="＋ Add this photo to the sheet").click(); ck("two photos can share a sheet", pg.get_by_alt_text("Photo 2 on the sheet").count()==1)
    pg.get_by_label("Copies of photo 1").fill("12"); pg.get_by_label("Copies of photo 2").fill("8"); ck("12 of one and 8 of another is 20", pg.get_by_text("20 copies asked for").count()==1 and pg.get_by_text("20 photos").count()>=1)
    with pg.expect_download() as d: pg.get_by_role("button",name="⬇ Download sheet (PDF)").click()
    d.value.save_as("/tmp/sheet.pdf"); info=subprocess.run(["pdfinfo","/tmp/sheet.pdf"],capture_output=True,text=True).stdout
    ck("PDF is one A4 page", re.search(r"Pages:\s+1\b",info) is not None and re.search(r"Page size:\s+(595|594)",info) is not None)
    subprocess.run(["pdftoppm","-r","40","-png","/tmp/sheet.pdf","/tmp/sheet"]); sh=Image.open("/tmp/sheet-1.png").convert("RGB"); sw,shh=sh.size
    l=sh.getpixel((int(sw*10/210),int(shh*54/297))); r=sh.getpixel((int(sw*170/210),int(shh*204/297)))
    ck("first 12 places hold the white photo, the last ones the blue photo", l[0]>235 and r[2]>r[0]+40)
    # a dark, poor photo is lifted by the automatic mode
    pg.evaluate("window.__skin='#3a2418';window.__top=0.13"); pg.get_by_label("Pick a picture").set_input_files("/tmp/pp.jpg"); pg.get_by_alt_text("Your passport photo").wait_for(timeout=15000); pg.wait_for_timeout(600)
    def lum(im): W,H=im.size; box=im.crop((int(W*.42),int(H*.2),int(W*.58),int(H*.3))); px=list(box.getdata()); return sum(0.299*r+0.587*g+0.114*b for r,g,b in px)/len(px)
    la=lum(photo()); pg.get_by_role("button",name="🎛 Edit it myself").click(); pg.get_by_label("Fix the light, colour and sharpness for me").uncheck(); pg.wait_for_timeout(600); lm=lum(photo())
    print("dark face luminance auto/manual",la,lm); ck("automatic mode lifts a dark poor photo", la>lm+25)
    pg.get_by_role("button",name="✨ Automatic").click(); pg.wait_for_timeout(500); ck("Automatic brings the fix back", abs(lum(photo())-la)<3)
    pg.evaluate("window.__skin=null")
    # snap-again warning when the top of the head is cut off
    pg.evaluate("window.__top=0"); pg.get_by_label("Pick a picture").set_input_files("/tmp/pp.jpg"); pg.wait_for_selector("text=Please snap again",timeout=15000); ck("tells the person the top of the head is cut off", pg.get_by_text("top of your head or hair is cut off").count()==1)
    ck("no page errors", not errs); print(errs[:3]); b.close()
sys.exit(0 if ok else 1)
