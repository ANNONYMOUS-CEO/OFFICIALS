/** Voice typing with the phone's own speech engine. Spoken punctuation is turned into marks so nobody has to stop and type. */
export const LANGS: [string, string][] = [["en-NG", "English (Nigeria)"], ["en-GB", "English (UK)"], ["en-US", "English (US)"], ["fr-FR", "French"], ["ha-NG", "Hausa"], ["yo-NG", "Yoruba"], ["ig-NG", "Igbo"]];

const RULES: [RegExp, string][] = [
  [/\b(full stop|period)\b/gi, "."], [/\bcomma\b/gi, ","], [/\bquestion mark\b/gi, "?"], [/\bexclamation (mark|point)\b/gi, "!"],
  [/\bcolon\b/gi, ":"], [/\bsemicolon\b/gi, ";"], [/\b(new line|next line)\b/gi, "\n"], [/\b(new paragraph)\b/gi, "\n\n"],
  [/\bopen bracket\b/gi, "("], [/\bclose bracket\b/gi, ")"], [/\bdash\b/gi, " - "],
];
export function tidy(s: string): string {
  let t = s; for (const [r, m] of RULES) t = t.replace(r, m);
  t = t.replace(/[ \t]*\n[ \t]*/g, "\n").replace(/\s+([.,?!:;)])/g, "$1").replace(/\(\s+/g, "(").replace(/([.?!] |\n)([a-z])/g, (_, p, c) => p + c.toUpperCase());
  return t.replace(/^\s*([a-z])/, (_, c) => c.toUpperCase());
}
type SR = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null; start(): void; stop(): void };
export const canDictate = () => typeof window !== "undefined" && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

/** Starts listening. onText gets everything said so far (final + the part still being heard). Returns a stop function. */
export function startDictation(lang: string, onText: (t: string, final: boolean) => void, onEnd: (why?: string) => void): () => void {
  const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; if (!Ctor) { onEnd("This browser cannot listen. Try Chrome on your phone."); return () => {}; }
  const r: SR = new Ctor(); r.lang = lang; r.continuous = true; r.interimResults = true; let done = ""; let stopped = false;
  r.onresult = (e: any) => { let live = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) done += (done ? " " : "") + t.trim(); else live += t; } onText(tidy((done + " " + live).trim()), !live); };
  r.onerror = (e: any) => { const m = e.error === "not-allowed" ? "Allow the microphone to speak your text." : e.error === "no-speech" ? "" : e.error === "network" ? "Voice typing needs internet on this phone." : ""; if (m) onEnd(m); };
  r.onend = () => { if (!stopped) onEnd(); };
  try { r.start(); } catch { onEnd("Could not start the microphone."); }
  return () => { stopped = true; try { r.stop(); } catch {} onEnd(); };
}
