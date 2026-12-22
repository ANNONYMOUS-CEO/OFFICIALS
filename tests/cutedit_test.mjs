import { readFileSync } from "fs"; import ts from "typescript";
const src=ts.transpileModule(readFileSync("lib/cutedit.ts","utf8"),{compilerOptions:{module:"ES2020"}}).outputText;
const m=await import("data:text/javascript,"+encodeURIComponent(src));
let ok=true; const ck=(n,c)=>{console.log((c?"PASS ":"FAIL ")+n); if(!c) ok=false;};
const W=40,H=40; const img=new Uint8ClampedArray(W*H*4); // blue background, a red disc with a white hole in the middle
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;const dx=x-20,dy=y-20,r=Math.hypot(dx,dy);let c=[30,60,200];if(r<12)c=[200,30,30];if(r<4)c=[250,250,250];img[i]=c[0];img[i+1]=c[1];img[i+2]=c[2];img[i+3]=255;}
const k=m.edgeKeyMask(img,W,H,60); ck("solid background removed at the corner", k[0]===0&&k[39*W+39]===0);
ck("the disc is kept", k[20*W+20+8]===255); ck("the white hole inside the logo is kept (not reached from the edge)", k[20*W+20]===255);
const b=m.borderColour(img,W,H); ck("background colour found", b[2]>150&&b[0]<60);
const w=m.wandMask(img,W,H,20+8,20,40,true); ck("wand picks the red ring only", w[20*W+28]===1&&w[0]===0&&w[20*W+20]===0);
const wa=m.wandMask(img,W,H,0,0,40,false); ck("wand everywhere takes all blue", wa[0]===1&&wa[39*W+39]===1&&wa[20*W+28]===0);
const sh=m.refineAlpha(k,W,H,-2,0); ck("shrink the edge keeps fewer dots", sh.reduce((a,v)=>a+(v>0?1:0),0)<k.reduce((a,v)=>a+(v>0?1:0),0));
const gr=m.refineAlpha(k,W,H,2,0); ck("grow the edge keeps more dots", gr.reduce((a,v)=>a+(v>0?1:0),0)>k.reduce((a,v)=>a+(v>0?1:0),0));
const sf=m.refineAlpha(k,W,H,0,2); ck("soften makes in-between values", sf.some(v=>v>10&&v<245));
const paper=new Uint8ClampedArray(W*H*4).fill(250); for(let i=0;i<W;i++){const p=(20*W+i)*4;paper[p]=20;paper[p+1]=20;paper[p+2]=60;}
const pm=m.paperMask(paper,W,H); ck("paper goes, ink stays", pm[0]<20&&pm[20*W+10]>200);
const cp=m.curvePath([[0,0],[10,0],[10,10],[0,10]],true,true); ck("rounded outline is curves", cp.filter(s=>s.type==="C").length===4);
process.exit(ok?0:1);
