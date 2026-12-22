/** Paints a transparent picture (handwriting, signature, stamp, logo) in one colour, keeping its shape. */
export const COLOURS: [string, string][] = [["#111111", "Black"], ["#1b3fa8", "Blue"], ["#c62828", "Red"], ["#1b7a3a", "Green"], ["#6a1b9a", "Purple"], ["#e07b00", "Orange"]];
export function recolor(src: string, hex: string): Promise<string> {
  return new Promise((res, rej) => {
    const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d"); if (!x) return rej(new Error("Could not colour it")); x.drawImage(im, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = hex; x.fillRect(0, 0, c.width, c.height); res(c.toDataURL("image/png")); };
    im.onerror = () => rej(new Error("Could not colour it")); im.src = src;
  });
}
