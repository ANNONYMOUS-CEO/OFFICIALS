/** Voice typing with the phone's own speech engine. Spoken punctuation is turned into marks so nobody has to stop and type. */
export const LANGS: [string, string][] = [["en-NG", "English (Nigeria)"], ["en-GB", "English (UK)"], ["en-US", "English (US)"], ["fr-FR", "French"], ["ha-NG", "Hausa"], ["yo-NG", "Yoruba"], ["ig-NG", "Igbo"], ["pcm-NG", "Nigerian Pidgin"], ["ar-SA", "Arabic"]];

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

/** Joins two pieces of speech without repeating words. Some phones send each phrase again with a little more added ("okay", "okay can", "okay can I"). */
export function merge(prev: string, next: string, minOverlap = 2): string {
  const p = prev.trim(), n = next.trim(); if (!p) return n; if (!n) return p;
  const pl = p.toLowerCase(), nl = n.toLowerCase();
  if (nl === pl || pl.endsWith(" " + nl)) return p; if (nl.startsWith(pl)) return n;
  const pw = p.split(/\s+/), nw = n.split(/\s+/);
  for (let k = Math.min(pw.length, nw.length); k >= minOverlap; k--) if (pw.slice(-k).join(" ").toLowerCase() === nw.slice(0, k).join(" ").toLowerCase()) return (p + " " + nw.slice(k).join(" ")).trim();
  return p + " " + n;
}

/** Starts listening. onText gets everything said so far (finished + the part still being heard). Returns a stop function. */
export type Dictation = (() => void) & { pause: () => void; resume: () => void };
/** Keeps listening through silences until the person taps Stop. pause()/resume() hold it without ending. */
export function startDictation(lang0: string, onText: (t: string, final: boolean) => void, onEnd: (why?: string) => void): Dictation {
  const lang = lang0 === "pcm-NG" ? "en-NG" : lang0; // phones have no Pidgin listener: English (Nigeria) hears it best
  const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const mk = (stop: () => void, pause = () => {}, resume = () => {}) => Object.assign(stop, { pause, resume }) as Dictation;
  if (!Ctor) { onEnd("This browser cannot listen. Try Chrome on your device."); return mk(() => {}); }
  let done = ""; let stopped = false; let paused = false; let quick = 0; let r: SR; let t0 = 0;
  const show = (live: string) => onText(tidy(merge(done, live)), !live);
  const begin = () => {
    r = new Ctor(); r.lang = lang; r.continuous = false; r.interimResults = true; let session = ""; t0 = Date.now(); let heard = false;
    r.onresult = (e: any) => { let fin = ""; let live = ""; for (let i = 0; i < e.results.length; i++) { const t = String(e.results[i][0].transcript || "").trim(); if (!t) continue; if (e.results[i].isFinal) fin = merge(fin, t); else live = merge(live, t); } session = fin; heard = true; quick = 0; show(merge(fin, live, 1)); };
    // silence ("no-speech"), "aborted" and the like are NOT reasons to stop: only a blocked mic or no internet is
    r.onerror = (e: any) => { const m = e.error === "not-allowed" || e.error === "service-not-allowed" ? "Allow the microphone to speak your text." : e.error === "network" ? "Voice typing needs internet on this device." : ""; if (m) { stopped = true; onEnd(m); } };
    r.onend = () => {
      done = merge(done, session); session = ""; if (stopped || paused) return;
      if (!heard && Date.now() - t0 < 1500) quick++; else quick = 0;   // listening ended at once: wait a little longer each time
      const wait = Math.min(800, 150 + quick * 80);
      setTimeout(() => { if (!stopped && !paused) { try { begin(); } catch { setTimeout(() => { if (!stopped && !paused) { try { begin(); } catch { stopped = true; onEnd("The microphone stopped. Tap Speak to try again."); } } }, 1000); } } }, wait);
    };
    try { r.start(); } catch { /* the next restart will try again */ }
  };
  begin();
  return mk(
    () => { if (stopped) return; stopped = true; paused = false; try { r.stop(); } catch { /* already stopped */ } setTimeout(() => onEnd(), 250); },
    () => { if (stopped || paused) return; paused = true; try { r.stop(); } catch { /* already stopped */ } },
    () => { if (stopped || !paused) return; paused = false; quick = 0; setTimeout(() => { if (!stopped && !paused) { try { begin(); } catch { /* retried below */ } } }, 300); },
  );
}
