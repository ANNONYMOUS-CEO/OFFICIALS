import { getOutLang } from "./outlang";
import { api } from "./api";
import type { Section } from "./doctemplates";
export type MyTpl = { id: string; name: string; sections: Section[] };
const KEY = "officials_my_templates";
const signedIn = () => { try { return !!localStorage.getItem("token"); } catch { return false; } };
const local = (): MyTpl[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const putLocal = (l: MyTpl[]) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* storage full or blocked */ } };

/** Signed in: kept on the server so they follow the person to any device. Not signed in: kept on this device only. */
export async function listMine(): Promise<MyTpl[]> {
  if (!signedIn()) return local();
  try { const r = await api("/me/doc-templates"); return Array.isArray(r?.items) ? (r.items as MyTpl[]) : local(); } catch { return local(); }
}
export async function saveMine(name: string, sections: Section[]): Promise<MyTpl> {
  const secs = sections.map((s) => ({ label: s.label.trim(), hint: (s.hint || "").trim(), long: !!s.long })).filter((s) => s.label);
  if (!name.trim() || !secs.length) throw new Error("Give the template a name and at least one section.");
  if (signedIn()) return (await api("/me/doc-templates", "POST", { name: name.trim(), sections: secs })) as MyTpl;
  const t: MyTpl = { id: "l" + Math.random().toString(36).slice(2, 9), name: name.trim(), sections: secs }; putLocal([...local(), t]); return t;
}
export async function deleteMine(id: string): Promise<void> {
  if (signedIn() && !id.startsWith("l")) await api(`/me/doc-templates/${id}`, "DELETE"); else putLocal(local().filter((t) => t.id !== id));
}
export async function planFor(want: string): Promise<{ title: string; sections: Section[] }> {
  if (!signedIn()) throw new Error("Sign in first to ask for a guide. It is free.");
  return api("/docs/plan", "POST", { want, out_lang: getOutLang() });
}
