import QRCode from "qrcode";

export type Info = {
  name: string; subtitle: string; phone: string; email: string; website: string; address: string;
  url: string; logo: HTMLImageElement | null; headline: string; details: string;
};
export type Theme = { bg: string; accent: string };
export type LogoOpts = { text: string; shape: "circle" | "rounded" | "hexagon"; wordmark: boolean };

export const THEMES: Record<string, Theme> = {
  "Green and gold": { bg: "#0f6b56", accent: "#c99a2e" },
  "Midnight": { bg: "#14213d", accent: "#fca311" },
  "Burgundy": { bg: "#6d1a36", accent: "#e9c46a" },
  "Clean white": { bg: "#ffffff", accent: "#0f6b56" },
};

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "system-ui, Arial, sans-serif";

function luminance(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}
export const textOn = (bg: string) => (luminance(bg) > 0.4 ? "#111111" : "#ffffff");

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "O";
}
const plainUrl = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");
export function contactLines(d: Info) {
  return [d.phone, d.email, d.website && plainUrl(d.website), d.address].filter(Boolean);
}

async function qr(url: string, size: number): Promise<HTMLCanvasElement> {
  const c = document.createElement("canvas");
  await QRCode.toCanvas(c, url || "https://officials.app", { width: size, margin: 1, errorCorrectionLevel: "M" });
  return c;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight = "700", family = SERIF) {
  let s = size;
  for (; s > size * 0.45; s -= 2) { ctx.font = `${weight} ${s}px ${family}`; if (ctx.measureText(text).width <= maxW) break; }
  ctx.font = `${weight} ${s}px ${family}`;
  return s;
}
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; } else line = test;
    }
    lines.push(line);
  }
  return lines;
}
function mark(ctx: CanvasRenderingContext2D, d: Info, t: Theme, x: number, y: number, size: number) {
  ctx.save();
  rr(ctx, x, y, size, size, size * 0.2); ctx.clip();
  if (d.logo) {
    const s = Math.max(size / d.logo.width, size / d.logo.height);
    ctx.drawImage(d.logo, x + (size - d.logo.width * s) / 2, y + (size - d.logo.height * s) / 2, d.logo.width * s, d.logo.height * s);
  } else {
    ctx.fillStyle = t.accent; ctx.fillRect(x, y, size, size);
    ctx.fillStyle = textOn(t.accent); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    fit(ctx, initials(d.name), size * 0.7, size * 0.5);
    ctx.fillText(initials(d.name), x + size / 2, y + size / 2 + size * 0.03);
  }
  ctx.restore();
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
}
function qrBox(ctx: CanvasRenderingContext2D, code: HTMLCanvasElement, x: number, y: number, size: number, pad: number) {
  ctx.fillStyle = "#ffffff"; rr(ctx, x, y, size + pad * 2, size + pad * 2, pad); ctx.fill();
  ctx.drawImage(code, x + pad, y + pad, size, size);
}
function contacts(ctx: CanvasRenderingContext2D, d: Info, t: Theme, ink: string, x: number, bottom: number, size: number, maxW: number) {
  const lines = contactLines(d);
  const gap = size * 1.5;
  lines.forEach((line, i) => {
    const y = bottom - (lines.length - 1 - i) * gap;
    ctx.fillStyle = t.accent; ctx.fillRect(x, y - size * 0.55, size * 0.4, size * 0.4);
    ctx.fillStyle = ink; fit(ctx, line, maxW - size, size, "400", SANS);
    ctx.fillText(line, x + size * 0.8, y);
  });
}

/** Baseline of the last contact line so the whole block sits in the middle of a band. */
function centred(d: Info, size: number, top: number, height: number) {
  const block = (Math.max(1, contactLines(d).length) - 1) * size * 1.5;
  return top + height / 2 + block / 2 + size * 0.35;
}

export const CARD_TEMPLATES = ["Classic", "Split", "Minimal"];
export const FLYER_TEMPLATES = ["Header band", "Bold colour"];

/** Business card, 3.5 x 2 inch at 300 dpi. */
export async function drawCard(c: HTMLCanvasElement, d: Info, t: Theme, template: number) {
  const code = await qr(d.url, 400);
  const W = 1050, H = 600, pad = 56;
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const ink = textOn(t.bg);
  ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
  if (template === 1) {
    ctx.fillStyle = t.accent; ctx.fillRect(0, 0, 360, H);
    mark(ctx, d, { ...t, accent: ink === "#ffffff" ? "#ffffff22" : "#00000022" }, 90, 50, 180);
    qrBox(ctx, code, 70, 300, 200, 15);
    ctx.fillStyle = ink; fit(ctx, d.name, 560, 64); ctx.fillText(d.name, 410, 160);
    ctx.globalAlpha = 0.8; fit(ctx, d.subtitle, 560, 36, "400", SANS); ctx.fillText(d.subtitle, 410, 220); ctx.globalAlpha = 1;
    contacts(ctx, d, t, ink, 410, H - pad, 30, 560);
  } else if (template === 2) {
    ctx.fillStyle = t.accent; ctx.fillRect(pad, 190, 120, 8);
    mark(ctx, d, t, pad, pad - 10, 100);
    qrBox(ctx, code, W - pad - 190, pad - 10, 160, 15);
    ctx.fillStyle = ink; fit(ctx, d.name, 640, 70); ctx.fillText(d.name, pad, 290);
    ctx.globalAlpha = 0.8; fit(ctx, d.subtitle, 640, 36, "400", SANS); ctx.fillText(d.subtitle, pad, 345); ctx.globalAlpha = 1;
    contacts(ctx, d, t, ink, pad, H - pad, 28, 900);
  } else {
    ctx.fillStyle = t.accent; ctx.fillRect(0, 0, 18, H);
    mark(ctx, d, t, pad + 10, pad, 120);
    ctx.fillStyle = ink; fit(ctx, d.name, 640, 66); ctx.fillText(d.name, pad + 10, 250);
    ctx.globalAlpha = 0.8; fit(ctx, d.subtitle, 640, 36, "400", SANS); ctx.fillText(d.subtitle, pad + 10, 305); ctx.globalAlpha = 1;
    contacts(ctx, d, t, ink, pad + 10, H - pad, 30, 640);
    qrBox(ctx, code, W - pad - 270, H - pad - 270, 240, 15);
  }
}

/** A4 flyer at 300 dpi. */
export async function drawFlyer(c: HTMLCanvasElement, d: Info, t: Theme, template: number) {
  const code = await qr(d.url, 600);
  const W = 2480, H = 3508, M = 150;
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const bold = template === 1;
  const pageInk = bold ? textOn(t.bg) : "#111111";
  ctx.fillStyle = bold ? t.bg : "#ffffff"; ctx.fillRect(0, 0, W, H);
  let headTop = 1000;
  if (bold) {
    mark(ctx, d, { ...t }, M, M, 220);
    ctx.fillStyle = pageInk; fit(ctx, d.name, W - M * 2 - 300, 130); ctx.fillText(d.name, M + 270, M + 110);
    ctx.globalAlpha = 0.8; fit(ctx, d.subtitle, W - M * 2 - 300, 64, "400", SANS); ctx.fillText(d.subtitle, M + 270, M + 190); ctx.globalAlpha = 1;
    headTop = 700;
  } else {
    ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, 720);
    ctx.fillStyle = t.accent; ctx.fillRect(0, 720, W, 20);
    mark(ctx, d, t, M, 210, 300);
    const ink = textOn(t.bg);
    ctx.fillStyle = ink; fit(ctx, d.name, W - M * 2 - 360, 150); ctx.fillText(d.name, M + 360, 380);
    ctx.globalAlpha = 0.85; fit(ctx, d.subtitle, W - M * 2 - 360, 72, "400", SANS); ctx.fillText(d.subtitle, M + 360, 470); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = pageInk; ctx.font = `700 230px ${SERIF}`;
  const head = wrap(ctx, d.headline, W - M * 2).slice(0, 4);
  head.forEach((l, i) => ctx.fillText(l, M, headTop + 230 + i * 250));
  let y = headTop + 230 + head.length * 250 + 40;
  ctx.fillStyle = t.accent; ctx.fillRect(M, y - 130, 240, 14);
  ctx.fillStyle = pageInk; ctx.font = `400 80px ${SANS}`;
  const limit = H - 760;
  for (const l of wrap(ctx, d.details, W - M * 2)) {
    if (y > limit) break;
    ctx.fillText(l, M, y + 40); y += 120;
  }
  if (bold) {
    ctx.fillStyle = "#ffffff"; rr(ctx, 100, H - 640, W - 200, 540, 40); ctx.fill();
    contacts(ctx, d, { ...t, accent: t.bg === "#ffffff" ? "#0f6b56" : t.bg }, "#111111", 180, centred(d, 68, H - 640, 540), 68, W - 1100);
    qrBox(ctx, code, W - 180 - 500, H - 620, 460, 20);
  } else {
    const ink = textOn(t.bg);
    ctx.fillStyle = t.bg; ctx.fillRect(0, H - 600, W, 600);
    contacts(ctx, d, t, ink, M, centred(d, 70, H - 600, 600), 70, W - 1000);
    qrBox(ctx, code, W - M - 440, H - 520, 400, 20);
  }
}

/** Ten cards on one A4 page, ready to print and cut. */
export async function cardSheet(d: Info, t: Theme, template: number) {
  const card = document.createElement("canvas");
  await drawCard(card, d, t, template);
  const sheet = document.createElement("canvas");
  sheet.width = 2480; sheet.height = 3508;
  const ctx = sheet.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 2480, 3508);
  const x0 = (2480 - 2 * 1050) / 2, y0 = (3508 - 5 * 600) / 2;
  for (let r = 0; r < 5; r++)
    for (let col = 0; col < 2; col++) {
      const x = x0 + col * 1050, y = y0 + r * 600;
      ctx.drawImage(card, x, y);
      ctx.strokeStyle = "#bbbbbb"; ctx.lineWidth = 2; ctx.strokeRect(x, y, 1050, 600);
    }
  return sheet;
}

/** Simple logo, 1000 px wide, transparent background. */
export function drawLogo(c: HTMLCanvasElement, name: string, t: Theme, o: LogoOpts) {
  const S = 1000, H = o.wordmark ? 1300 : 1000;
  c.width = S; c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, S, H);
  const cx = S / 2, cy = 500, R = 440;
  ctx.fillStyle = t.bg;
  ctx.beginPath();
  if (o.shape === "circle") ctx.arc(cx, cy, R, 0, Math.PI * 2);
  else if (o.shape === "hexagon") for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; ctx[i ? "lineTo" : "moveTo"](cx + R * Math.cos(a), cy + R * Math.sin(a)); }
  else rr(ctx, cx - R, cy - R, R * 2, R * 2, 110);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 22; ctx.strokeStyle = t.accent; ctx.stroke();
  const text = (o.text || initials(name)).slice(0, 3).toUpperCase();
  ctx.fillStyle = textOn(t.bg); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  fit(ctx, text, R * 1.2, 420);
  ctx.fillText(text, cx, cy + 20);
  if (o.wordmark) {
    ctx.fillStyle = "#111111"; fit(ctx, name, S - 80, 120);
    ctx.textBaseline = "alphabetic"; ctx.fillText(name, cx, 1200);
  }
}
