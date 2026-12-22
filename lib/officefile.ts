import { toJpeg } from "./scan";
/** Word and Excel files turned into page pictures, so they can be signed, joined with other pages, made into a PDF or read. */
const PW = 794, PH = 1123, PAD = 56; // an A4 page at 96 dpi

async function pagesFromHtml(html: string): Promise<HTMLCanvasElement[]> {
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-99999px;top:0;width:${PW}px;background:#fff;color:#111;font:12pt/1.45 Arial,Helvetica,sans-serif;padding:${PAD}px;box-sizing:border-box`;
  host.innerHTML = `<style>table{border-collapse:collapse;margin:8px 0}td,th{border:1px solid #444;padding:3px 6px;vertical-align:top}img{max-width:100%}h1{font-size:20pt}h2{font-size:16pt}h3{font-size:13pt}p{margin:0 0 8px}</style>` + html;
  document.body.appendChild(host);
  try {
    const kids = Array.from(host.children).filter((e) => e.tagName !== "STYLE") as HTMLElement[]; const limit = PH - PAD; const breaks = [0]; let start = 0;
    for (const k of kids) { const top = k.offsetTop, bottom = top + k.offsetHeight; if (bottom - start > limit - PAD && top > start + 10) { breaks.push(top - PAD / 2); start = top - PAD / 2; } }
    const total = host.scrollHeight; const h2c = (await import("html2canvas")).default; const full = await h2c(host, { backgroundColor: "#fff", scale: 2, width: PW, height: total, windowWidth: PW });
    const out: HTMLCanvasElement[] = []; const sc = full.width / PW;
    breaks.forEach((y, i) => { const end = i + 1 < breaks.length ? breaks[i + 1] : total; const hh = Math.max(40, Math.min(PH, end - y)); const c = document.createElement("canvas"); c.width = PW * sc; c.height = PH * sc; const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(full, 0, y * sc, PW * sc, hh * sc, 0, 0, PW * sc, hh * sc); out.push(c); });
    return out.filter((c, i) => i === 0 || !isBlank(c));
  } finally { host.remove(); }
}
function isBlank(c: HTMLCanvasElement): boolean { const s = document.createElement("canvas"); s.width = 40; s.height = 56; const g = s.getContext("2d")!; g.drawImage(c, 0, 0, 40, 56); const d = g.getImageData(0, 0, 40, 56).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 245) return false; return true; }

export async function docxPages(f: File): Promise<HTMLCanvasElement[]> {
  const mammoth: any = await import("mammoth"); const r = await (mammoth.default || mammoth).convertToHtml({ arrayBuffer: await f.arrayBuffer() });
  if (!String(r.value || "").trim()) throw new Error("That Word file has nothing in it I can show.");
  return pagesFromHtml(r.value);
}
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
export async function xlsxPages(f: File): Promise<HTMLCanvasElement[]> {
  const mod: any = await import("read-excel-file/universal-single-thread"); const read = mod.default || mod.readXlsxFile; const sheets = await read(f);
  const list: { sheet: string; data: unknown[][] }[] = Array.isArray(sheets) && sheets[0] && "data" in sheets[0] ? sheets : [{ sheet: "Sheet 1", data: sheets }];
  const html = list.map((s) => `<h3>${esc(String(s.sheet))}</h3><table>${s.data.map((r) => `<tr>${(r as unknown[]).map((c) => `<td>${esc(c == null ? "" : c instanceof Date ? c.toLocaleDateString("en-GB") : String(c))}</td>`).join("")}</tr>`).join("")}</table>`).join("");
  if (!list.some((s) => s.data.length)) throw new Error("That Excel file is empty.");
  return pagesFromHtml(html);
}
void toJpeg;
