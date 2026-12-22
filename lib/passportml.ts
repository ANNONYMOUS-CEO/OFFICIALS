import type { Face } from "./passportphoto";
const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const FACE_MODEL = "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite";
export type Analysis = { cut: HTMLCanvasElement; face: Face | null; crownY: number; subject: { l: number; r: number; b: number } | null; headL: number; headR: number; faces: number };

/** Where the person is in the picture: top of the hair, left and right of the head, bottom of the shoulders. */
export function measure(cut: HTMLCanvasElement) {
  const W = cut.width, H = cut.height; const d = cut.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data; const rowCount = new Uint32Array(H); const L = new Int32Array(H).fill(W), R = new Int32Array(H).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 128) { rowCount[y]++; if (x < L[y]) L[y] = x; if (x > R[y]) R[y] = x; }
  let top = 0; while (top < H && rowCount[top] < Math.max(3, W * 0.01)) top++; let bot = H - 1; while (bot > top && rowCount[bot] < Math.max(3, W * 0.01)) bot--;
  if (top >= H - 1) return null; let l = W, r = 0; for (let y = top; y <= bot; y++) { if (L[y] < l) l = L[y]; if (R[y] > r) r = R[y]; }
  const y1 = top + Math.round((bot - top) * 0.3); let hl = W, hr = 0; for (let y = top; y <= y1; y++) { if (L[y] < hl) hl = L[y]; if (R[y] > hr) hr = R[y]; }
  return { crownY: top, subject: { l, r, b: bot }, headL: hl, headR: hr };
}

/** Cuts the person out and finds the face. The first time it needs the internet; after that the device keeps it. */
export async function analyse(base: HTMLCanvasElement): Promise<Analysis> {
  const hook = (typeof window !== "undefined" ? (window as unknown as { __passportML?: (c: HTMLCanvasElement) => Promise<{ cut: HTMLCanvasElement; face: Face | null; faces?: number }> }).__passportML : undefined);
  let cut: HTMLCanvasElement; let face: Face | null = null; let faces = 0;
  if (hook) { const r = await hook(base); cut = r.cut; face = r.face; faces = r.faces ?? (r.face ? 1 : 0); }
  else {
    const { cutOut } = await import("./cutout"); cut = await cutOut(base);
    try {
      const { FilesetResolver, FaceDetector } = await import("@mediapipe/tasks-vision"); const fs = await FilesetResolver.forVisionTasks(WASM);
      const det = await FaceDetector.createFromOptions(fs, { baseOptions: { modelAssetPath: FACE_MODEL }, runningMode: "IMAGE", minDetectionConfidence: 0.5 }); const res = det.detect(base); det.close(); faces = res.detections.length;
      const best = [...res.detections].sort((a, b) => (b.boundingBox?.width || 0) - (a.boundingBox?.width || 0))[0];
      if (best?.boundingBox) { const bb = best.boundingBox; const kp = best.keypoints || []; const re = kp[0], le = kp[1]; const eyes = re && le ? [re, le].sort((a, b) => a.x - b.x) : null;
        const tilt = eyes ? Math.atan2((eyes[1].y - eyes[0].y) * base.height, (eyes[1].x - eyes[0].x) * base.width) : 0;
        face = { cx: bb.originX + bb.width / 2, chinY: bb.originY + bb.height * 1.04, tilt, h: bb.height }; } // the box ends a little above the chin
    } catch { face = null; }
  }
  const m = measure(cut);
  if (!m) return { cut, face: null, crownY: 0, subject: null, headL: 0, headR: 0, faces };
  return { cut, face, crownY: m.crownY, subject: m.subject, headL: m.headL, headR: m.headR, faces };
}
