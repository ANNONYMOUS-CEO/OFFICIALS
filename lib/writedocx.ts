/** Word (.docx) from the typed page, using the same reader as the PDF so both match. */
import { AlignmentType, Document, Footer, Header as DHeader, HorizontalPositionRelativeFrom, ImageRun, Packer, PageNumber, Paragraph, TextRun, TextWrappingType, VerticalPositionRelativeFrom } from "docx";
import { dataUrlBytes } from "./scan";
import { readBlocks, type WriteOpts } from "./writepdf";
import { hOf } from "./layers";

const MM = 56.7; // twips per mm
const px = (mm: number) => Math.max(8, Math.round((mm / 25.4) * 96));
const FONT = { helvetica: "Arial", times: "Times New Roman", courier: "Courier New" } as const;
const hex = (c: [number, number, number]) => c.map((n) => n.toString(16).padStart(2, "0")).join("");

async function imgData(src: string): Promise<{ data: Uint8Array; type: "png" | "jpg" } | null> {
  try {
    const m = /^data:image\/(png|jpeg|jpg);base64,/i.exec(src);
    if (m) return { data: dataUrlBytes(src), type: /png/i.test(m[1]) ? "png" : "jpg" };
    const im = new Image(); im.crossOrigin = "anonymous"; await new Promise<void>((res, rej) => { im.onload = () => res(); im.onerror = () => rej(new Error("x")); im.src = src; });
    const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d")!.drawImage(im, 0, 0);
    return { data: dataUrlBytes(c.toDataURL("image/png")), type: "png" };
  } catch { return null; }
}

export async function writeDocx(rootIn: HTMLElement | HTMLElement[], o: WriteOpts): Promise<Blob> {
  const roots = Array.isArray(rootIn) ? rootIn : [rootIn]; let breakNext = false;
  const pxPerMm = roots[0].getBoundingClientRect().width / 210; const kids: Paragraph[] = []; const kidsPush = kids.push.bind(kids); kids.push = ((...a: Paragraph[]) => { breakNext = false; return kidsPush(...a); }) as any;
  const AL = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED } as const;
  const add = async (list: ReturnType<typeof readBlocks>) => {
    for (const b of list) {
      if (b.k === "img") { const d = await imgData(b.src); if (!d) continue; kids.push(new Paragraph({ ...(breakNext ? { pageBreakBefore: true } : {}), alignment: (AL as any)[b.align] || AlignmentType.LEFT, children: [new ImageRun({ type: d.type, data: d.data, transformation: { width: px(b.wmm), height: px(b.hmm) } } as any)] })); continue; }
      const runs: TextRun[] = []; if (b.mark) runs.push(new TextRun({ text: b.mark + "  ", font: "Arial" }));
      for (const r of b.runs) { if (r.t === "\n") { runs.push(new TextRun({ break: 1 })); continue; } runs.push(new TextRun({ text: r.t, bold: r.b, italics: r.i, underline: r.u ? {} : undefined, size: Math.round(r.pt * 2), font: FONT[r.f], color: hex(r.color) })); }
      kids.push(new Paragraph({ ...(breakNext ? { pageBreakBefore: true } : {}), alignment: AL[b.align], children: runs, spacing: { line: Math.round(b.lh * 240), after: Math.round(b.after * MM) }, indent: b.mark ? { left: Math.round((b.indent + 8) * MM), hanging: Math.round(6 * MM) } : b.indent ? { left: Math.round(b.indent * MM) } : undefined }));
    }
  };
  for (let ri = 0; ri < roots.length; ri++) {
    const root = roots[ri]; breakNext = ri > 0 && kids.length > 0; const blocks = readBlocks(root, pxPerMm);
    await add(blocks);
  // movable boxes and pictures have no fixed place in Word: they follow the text, in the order they sit on the page
  const movers = Array.from(root.querySelectorAll<HTMLElement>(".mv:not([data-off])")).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  for (const m of movers) await add(m.querySelector("img") ? [{ k: "img", src: (m.querySelector("img") as HTMLImageElement).src, wmm: m.getBoundingClientRect().width / pxPerMm, hmm: (m.getBoundingClientRect().width / pxPerMm) * (((m.querySelector("img") as HTMLImageElement).naturalHeight || 1) / ((m.querySelector("img") as HTMLImageElement).naturalWidth || 1)), align: "left" } as any] : readBlocks(m, pxPerMm));
  }
  if (!kids.length) kids.push(new Paragraph({ ...(breakNext ? { pageBreakBefore: true } : {}), children: [new TextRun("")] }));

  let headers: any; let top = 20; let titlePage = false;
  const fl = async (src: string, xmm: number, ymm: number, wmm: number, hmm: number, behind: boolean) => {
    const d = await imgData(src); if (!d) return null;
    return new ImageRun({ type: d.type, data: d.data, transformation: { width: px(wmm), height: px(hmm) }, floating: { horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: Math.round(xmm * 36000) }, verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: Math.round(ymm * 36000) }, behindDocument: behind, allowOverlap: true, wrap: { type: TextWrappingType.NONE } } } as any);
  };
  const letter = o.header ? await fl(o.header.src, 0, 0, 210, 297, true) : null;
  const layerRuns = (await Promise.all((o.layers || []).filter((l) => l.on).map((l) => ({ ...l, y: Math.max(0, Math.min(l.y, 297 - hOf(l) - 4)) })).filter((l) => ((l.pg ?? 0) === 0 || l.all)).map((l) => fl(l.src, l.x, l.y, l.w, hOf(l), l.z === "back")))).filter(Boolean) as ImageRun[];
  const first = [letter, ...layerRuns].filter(Boolean) as ImageRun[]; const rest = o.header?.every && letter ? [letter] : [];
  if (first.length) {
    const mkH = (runs: ImageRun[]) => new DHeader({ children: [new Paragraph({ children: runs.length ? runs : [new TextRun("")] })] });
    if (o.header?.every && !layerRuns.length) headers = { default: mkH(first) }; else { headers = { first: mkH(first), default: mkH(rest) }; titlePage = true; }
  }
  if (o.header) top = Math.max(20, o.header.top); top += o.shift?.y || 0; if (o.tops?.some((t) => t)) top = Math.max(top, ...o.tops);
  const num = () => new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES], size: 18, color: "788480" })] })] });
  const footers = o.numbers ? { default: num(), first: num() } : undefined;
  const doc = new Document({ title: o.title, creator: "Officials", sections: [{ properties: { titlePage, page: { size: { width: 11906, height: 16838 }, margin: { top: Math.round(top * MM), bottom: Math.round((o.header ? (o.header.bottom ?? (o.header.every ? 28 : 20)) : 20) * MM), left: Math.round(((o.header?.left ?? 20) + (o.shift?.x || 0)) * MM), right: Math.round((o.header?.right ?? 20) * MM), header: 0, footer: Math.round(8 * MM) } } }, headers, footers, children: kids }] });
  return Packer.toBlob(doc);
}
