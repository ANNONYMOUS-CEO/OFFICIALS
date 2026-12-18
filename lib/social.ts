/* eslint-disable @typescript-eslint/no-explicit-any */
// Turns the handles people typed into safe links. Only plain handles are ever stored, so the host is always fixed here.
export function socialLinks(o: any): [string, string][] {
  const r: [string, string | undefined][] = [
    ["Instagram", o.instagram && `https://instagram.com/${o.instagram}`],
    ["Facebook", o.facebook && `https://facebook.com/${o.facebook}`],
    ["TikTok", o.tiktok && `https://tiktok.com/@${o.tiktok}`],
    ["X", o.x && `https://x.com/${o.x}`],
    ["LinkedIn", o.linkedin && `https://linkedin.com/in/${o.linkedin}`],
  ];
  return r.filter((x): x is [string, string] => !!x[1]);
}
export const waLink = (n?: string) => { const d = (n || "").replace(/[^0-9]/g, ""); return d ? `https://wa.me/${d}` : ""; };
