/** "Arrange": set a rough document out the way a normal Word page looks. It only changes layout, never the words. */
const BLOCK = new Set(["DIV", "P", "H1", "H2", "H3", "H4", "UL", "OL", "TABLE", "BLOCKQUOTE", "HR"]);
const isBlank = (e: Node) => e.nodeType === 1 && (e as HTMLElement).tagName === "DIV" && !(e as HTMLElement).textContent!.trim() && !(e as HTMLElement).querySelector("img,table");
export function tidyPage(html: string, size: number, centreHeads = true): string {
  const root = document.createElement("div"); root.innerHTML = html;
  const keep = (e: Element) => e.classList.contains("mv") || e.classList.contains("ph") || !!(e as HTMLElement).dataset.off || e.tagName === "IMG";
  // 1. loose text and <br><br> become separate paragraphs
  const out: Node[] = []; let run: Node[] = [];
  const flush = () => { if (run.some((n) => (n.textContent || "").trim() || (n as Element).tagName === "IMG")) { const d = document.createElement("div"); run.forEach((n) => d.appendChild(n)); out.push(d); } run = []; };
  Array.from(root.childNodes).forEach((n) => { if (n.nodeType === 1 && (BLOCK.has((n as Element).tagName) || keep(n as Element))) { flush(); out.push(n); } else run.push(n); }); flush();
  const paras: Node[] = [];
  out.forEach((n) => {
    if (n.nodeType === 1 && (n as Element).tagName === "DIV" && !keep(n as Element) && /<br\s*\/?>\s*<br\s*\/?>/i.test((n as HTMLElement).innerHTML) && !(n as HTMLElement).querySelector("div,p,ul,ol,table")) {
      (n as HTMLElement).innerHTML.split(/(?:<br\s*\/?>\s*){2,}/i).forEach((part, i, a) => { if (part.replace(/<[^>]*>/g, "").trim()) { const d = document.createElement("div"); d.innerHTML = part.replace(/^(\s*<br\s*\/?>)+|(<br\s*\/?>\s*)+$/gi, ""); paras.push(d); } if (i < a.length - 1) { const b = document.createElement("div"); b.innerHTML = "<br>"; paras.push(b); } });
    } else paras.push(n);
  });
  // 2. one blank line between blocks at most, none at the top or bottom
  const clean: Node[] = []; paras.forEach((n) => { if (isBlank(n)) { if (!clean.length || isBlank(clean[clean.length - 1])) return; clean.push(n); } else clean.push(n); }); while (clean.length && isBlank(clean[clean.length - 1])) clean.pop();
  // 3. same look everywhere
  const h = (e: HTMLElement, add: string) => { e.style.cssText = e.style.cssText.replace(/(^|;)\s*(font-size|font-family|line-height|margin[^:]*|text-indent|padding[^:]*)\s*:[^;]*/gi, "") + ";" + add; };
  let first = true;
  clean.forEach((n) => {
    if (n.nodeType !== 1) return; const e = n as HTMLElement; if (keep(e) || e.tagName === "TABLE" || e.tagName === "HR") return;
    e.querySelectorAll<HTMLElement>("font,span").forEach((s) => { s.removeAttribute("size"); s.removeAttribute("face"); s.style.fontSize = ""; s.style.fontFamily = ""; s.style.lineHeight = ""; });
    if (isBlank(e)) { h(e, `font-size:${size}pt;line-height:1.3`); return; }
    const txt = (e.textContent || "").trim(); const tag = e.tagName; const al = e.style.textAlign || e.getAttribute("align") || "";
    const heading = /^H[1-4]$/.test(tag) || ((e.firstElementChild?.tagName === "B" || e.firstElementChild?.tagName === "STRONG" || /bold|[6-9]00/.test(e.style.fontWeight)) && txt.length < 70 && !/[.,;:]$/.test(txt) && (e.firstElementChild ? (e.firstElementChild.textContent || "").trim().length >= txt.length * 0.9 : true));
    const lone = first && txt.length < 60 && !/[.,;:]$/.test(txt) && clean.length > 2; const isHead = heading || lone;
    const big = tag === "H1" || (first && isHead);
    if (tag === "UL" || tag === "OL") { h(e, `font-size:${size}pt;line-height:1.5;text-align:justify;margin:0 0 .6em`); e.querySelectorAll<HTMLElement>("li").forEach((li) => { h(li, `font-size:${size}pt;line-height:1.5;text-align:justify;margin:0 0 .25em`); }); first = false; return; }
    if (isHead) { h(e, `font-size:${size + (big ? 4 : 2)}pt;line-height:1.3;font-weight:700;text-align:${centreHeads && big ? "center" : al && al !== "justify" ? al : "left"};margin:.2em 0 .5em`); e.style.fontWeight = "700"; }
    else if ((al === "center" || al === "right") && txt.length < 120) h(e, `font-size:${size}pt;line-height:1.5;text-align:${al};margin:0 0 .4em`);
    else h(e, `font-size:${size}pt;line-height:1.5;text-align:${txt.length < 45 ? "left" : "justify"};margin:0 0 .6em`);
    first = false;
  });
  root.innerHTML = ""; clean.forEach((n) => root.appendChild(n)); return root.innerHTML;
}
/** The biggest size (16 down to 10) at which every page still fits on one page; 12 if none does. */
export function bestSize(pages: string[], width = 640, cap = 920, centre = true, sizes = [16, 15, 14, 13, 12, 11, 10]): number {
  const host = document.createElement("div"); host.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;opacity:0;pointer-events:none;font-family:Arial,Helvetica,sans-serif`; document.body.appendChild(host);
  let pick = 12; try { for (const s of sizes) { let ok = true; for (const p of pages) { host.innerHTML = tidyPage(p, s, centre); if (host.scrollHeight > cap) { ok = false; break; } } if (ok) { pick = s; break; } } } finally { host.remove(); }
  return pick;
}
