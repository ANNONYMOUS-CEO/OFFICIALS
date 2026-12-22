import { readFileSync } from "fs"; import ts from "typescript";
const src=ts.transpileModule(readFileSync("lib/steady.ts","utf8"),{compilerOptions:{module:"ES2020"}}).outputText;
const m=await import("data:text/javascript,"+encodeURIComponent(src));
let ok=true; const ck=(n,c)=>{console.log((c?"PASS ":"FAIL ")+n); if(!c) ok=false;};
const w=m.steadyWatcher(); let snaps=0,t=0;
for(let i=0;i<20;i++){ t+=200; if(w.feed(0.001,t)) snaps++; }
ck("steady from the start snaps once", snaps===1);
for(let i=0;i<20;i++){ t+=200; if(w.feed(0.001,t)) snaps++; }
ck("does not snap the same page again", snaps===1);
t+=200; w.feed(0.3,t); for(let i=0;i<10;i++){ t+=200; if(w.feed(0.001,t)) snaps++; }
ck("snaps again after movement then steady", snaps===2);
const w2=m.steadyWatcher(); let s2=0; for(let i=0;i<30;i++){ if(w2.feed(0.04,i*200)) s2++; } ck("shaky hand never snaps", s2===0);
ck("frameDiff same is 0", m.frameDiff(new Uint8ClampedArray([5,5,5,255]),new Uint8ClampedArray([5,5,5,255]))===0);
process.exit(ok?0:1);
