import { api } from "./api";
export const KINDS: [string, string][] = [["auto", "Let it decide"], ["letter", "Letter"], ["application", "Job application"], ["cv", "CV"], ["report", "Report"], ["memo", "Memo"], ["minutes", "Meeting minutes"], ["receipt", "Receipt"], ["other", "Something else"]];
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/__(.+?)__/g, "<u>$1</u>");

/** The helper answers in a few simple marks (see the backend). This turns them into the page's own editable HTML. */
export function markToHtml(t: string): string {
  let out = ""; let list: "" | "ul" | "ol" = ""; let blank = false;
  const close = () => { if (list) { out += `</${list}>`; list = ""; } };
  for (const raw of t.replace(/\r/g, "").split("\n")) {
    const l = raw.trimEnd(); let m: RegExpExecArray | null;
    if (!l.trim() || /^-{3,}$/.test(l.trim())) { close(); if (!blank) out += "<div><br></div>"; blank = true; continue; }
    blank = false;
    if ((m = /^\s*[-*•]\s+(.*)$/.exec(l))) { if (list !== "ul") { close(); out += "<ul>"; list = "ul"; } out += `<li>${inline(m[1])}</li>`; continue; }
    if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(l))) { if (list !== "ol") { close(); out += "<ol>"; list = "ol"; } out += `<li>${inline(m[1])}</li>`; continue; }
    close();
    if ((m = /^##+\s+(.*)$/.exec(l))) out += `<h2>${inline(m[1])}</h2>`;
    else if ((m = /^#\s+(.*)$/.exec(l))) out += `<h1>${inline(m[1])}</h1>`;
    else if ((m = /^>>\s?(.*)$/.exec(l))) out += `<div style="text-align:right">${inline(m[1])}</div>`;
    else if ((m = /^\^\^\s?(.*)$/.exec(l))) out += `<div style="text-align:center">${inline(m[1])}</div>`;
    else out += `<div>${inline(l)}</div>`;
  }
  close(); return out;
}
import { getOutLang } from "./outlang";
export async function restructure(text: string, kind: string, hint: string): Promise<{ text: string; left_today: number }> {
  if (typeof localStorage !== "undefined" && !localStorage.getItem("token")) throw new Error("Sign in first to use Restructure.");
  return api("/docs/restructure", "POST", { text, kind, hint, out_lang: getOutLang() });
}
