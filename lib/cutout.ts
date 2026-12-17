const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";

/** Returns a copy of the photo with everything except the person made transparent. */
export async function cutOut(base: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM);
  const segmenter = await ImageSegmenter.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL },
    runningMode: "IMAGE",
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
  const result = segmenter.segment(base);
  const mask = result.confidenceMasks![0];
  const w = mask.width, h = mask.height;
  const data = mask.getAsFloat32Array().slice();
  result.close();
  segmenter.close();

  // The model's mask can point either way, so check which side the centre of the photo is on.
  let sum = 0, n = 0;
  for (let y = Math.floor(h * 0.3); y < h * 0.7; y++)
    for (let x = Math.floor(w * 0.3); x < w * 0.7; x++) { sum += data[y * w + x]; n++; }
  const flip = sum / n < 0.5;

  const m = document.createElement("canvas");
  m.width = w; m.height = h;
  const mctx = m.getContext("2d")!;
  const img = mctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = flip ? 1 - data[i] : data[i];
    const a = Math.min(1, Math.max(0, (v - 0.3) / 0.4));
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = Math.round(a * 255);
  }
  mctx.putImageData(img, 0, 0);

  const out = document.createElement("canvas");
  out.width = base.width; out.height = base.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(base, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(m, 0, 0, out.width, out.height);
  return out;
}
