/** A round company stamp with the name around the edge. Transparent PNG. */
export function drawStamp(c: HTMLCanvasElement, name: string, centre: string) {
  const S = 500;
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, S, S);
  const ink = "#1d3f9e";
  ctx.strokeStyle = ink; ctx.fillStyle = ink;
  ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(S / 2, S / 2, 236, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(S / 2, S / 2, 214, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(S / 2, S / 2, 140, 0, Math.PI * 2); ctx.stroke();

  const text = name.toUpperCase().slice(0, 40);
  const R = 177;
  let size = 46;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (; size > 20; size -= 2) { ctx.font = `700 ${size}px Georgia, serif`; if (ctx.measureText(text).width / R <= Math.PI * 1.5) break; }
  ctx.font = `700 ${size}px Georgia, serif`;
  const span = ctx.measureText(text).width / R;
  let angle = -span / 2;
  for (const ch of text) {
    const w = ctx.measureText(ch).width / R;
    ctx.save();
    ctx.translate(S / 2, S / 2); ctx.rotate(angle + w / 2); ctx.translate(0, -R);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    angle += w;
  }
  ctx.font = "700 54px Georgia, serif";
  const lines = (centre.trim() || "OFFICIAL").toUpperCase().split("\n").slice(0, 3);
  lines.forEach((l, i) => {
    let s = 54; for (; s > 18; s -= 2) { ctx.font = `700 ${s}px Georgia, serif`; if (ctx.measureText(l).width < 250) break; }
    ctx.fillText(l, S / 2, S / 2 + (i - (lines.length - 1) / 2) * 62);
  });
}
