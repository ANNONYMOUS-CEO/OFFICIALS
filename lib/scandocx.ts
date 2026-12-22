import { dataUrlBytes, toJpeg } from "./scan";
/** One Word file with each scanned page as a picture on its own sheet. */
export async function scansDocx(pages: HTMLCanvasElement[]): Promise<Blob> {
  const { Document, ImageRun, Packer, Paragraph } = await import("docx");
  const MAXW = 560, MAXH = 790; // points inside A4 margins
  const children = pages.map((c, i) => {
    const s = Math.min(MAXW / c.width, MAXH / c.height); const w = Math.round(c.width * s), h = Math.round(c.height * s);
    return new Paragraph({ pageBreakBefore: i > 0, children: [new ImageRun({ type: "jpg", data: dataUrlBytes(toJpeg(c, 1700, 0.85)), transformation: { width: w, height: h } })] });
  });
  const doc = new Document({ sections: [{ properties: { page: { margin: { top: 567, bottom: 567, left: 567, right: 567 } } }, children }] });
  return Packer.toBlob(doc);
}
