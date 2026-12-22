/** Reads typed or printed text from a picture, on the device. The reader files are served from this site, so nothing is sent anywhere. */
export type Reading = { text: string; confidence: number };
let worker: Promise<any> | null = null;

export async function readText(c: HTMLCanvasElement, onProgress?: (p: number) => void): Promise<Reading> {
  if (!worker) {
    worker = (async () => {
      const T: any = await import("tesseract.js");
      return T.createWorker("eng", 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr", gzip: true, logger: (m: any) => { if (m.status === "recognizing text" && cb) cb(m.progress); } });
    })();
    worker.catch(() => { worker = null; });
  }
  let cb = onProgress; const w = await worker;
  const big = c.width < 1400 ? c : c; // the scanner already keeps pictures at about 2000 px
  const r = await w.recognize(big);
  const text = String(r.data.text || "").replace(/\n{3,}/g, "\n\n").trim();
  return { text, confidence: Math.round(r.data.confidence || 0) };
}

/** Every word on the page with where it sits, so a scanned PDF can be searched. */
export async function readWords(c: HTMLCanvasElement, onProgress?: (p: number) => void): Promise<import("./packpdf").Word[]> {
  if (!worker) { await readText(c, onProgress).catch(() => undefined); }
  const w = await worker!; const r = await w.recognize(c, {}, { blocks: true });
  const words: import("./packpdf").Word[] = [];
  const pull = (d: any) => { for (const x of (d?.words || [])) if (x.text && x.bbox) words.push({ text: String(x.text), x0: x.bbox.x0, y0: x.bbox.y0, x1: x.bbox.x1, y1: x.bbox.y1 }); };
  if (r.data.words?.length) pull(r.data); else for (const b of r.data.blocks || []) for (const pa of b.paragraphs || []) for (const l of pa.lines || []) pull(l);
  return words;
}
