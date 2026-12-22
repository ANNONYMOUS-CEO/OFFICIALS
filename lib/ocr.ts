/** Reads typed or printed text from a picture, on the phone. The reader files are served from this site, so nothing is sent anywhere. */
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
