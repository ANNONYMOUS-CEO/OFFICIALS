"use client";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { SIZES, TEMPLATES, type Brand, type SizeKey } from "../../../lib/templates";
import BrandForm, { EMPTY_BRAND } from "../../../components/BrandForm";
import Editor, { type Loaded, type Person } from "../../../components/Editor";

export default function EditorPage() {
  const [state, setState] = useState<{ space: string; loaded: Loaded; brand: Brand; stamp: string | null; sig: string | null; tpl?: string; people?: Person[] } | null>(null);
  const [needBrand, setNeedBrand] = useState(false); const [err, setErr] = useState("");
  async function start() {
    const p = new URLSearchParams(location.search); let space = p.get("space") || "personal"; const id = p.get("id"); const tpl = p.get("tpl");
    try {
      let loaded: Loaded;
      if (id) { const d = await api(`/designs/${id}`); space = d.space || space; loaded = { id, name: d.name, size: d.size, w: d.w, h: d.h, pages: d.pages }; }
      else { const t = TEMPLATES.find((x) => x.id === tpl) || TEMPLATES[TEMPLATES.length - 1]; const s = SIZES[t.size as SizeKey]; loaded = { name: t.name, size: t.size, w: s.w, h: s.h, pages: [""] }; }
      const b = { ...EMPTY_BRAND, ...((await api(`/brand/${encodeURIComponent(space)}`)) || {}) } as Brand;
      let stamp: string | null = null, sig: string | null = null;
      const m = /^company:([0-9a-f]{24})$/.exec(space);
      if (m) { try { stamp = (await api(`/companies/${m[1]}`)).stamp || null; } catch { /* no access to stamp */ } }
      try { sig = (await api("/me/signature")).signature || null; } catch { /* none */ }
      let people: Person[] | undefined;
      if (p.get("people")) { try { people = JSON.parse(sessionStorage.getItem("officials_cards") || "[]"); } catch { people = undefined; } if (people?.length) loaded = { ...loaded, name: people.length === 1 ? `ID card ${people[0].name}` : "Staff ID cards", size: "id", w: SIZES.id.w, h: SIZES.id.h }; }
      setState({ space, loaded, brand: b, stamp, sig, tpl: id ? undefined : (tpl || "blank"), people });
      if (!id && !b.name) setNeedBrand(true);
    } catch (e) { setErr((e as Error).message); }
  }
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/studio/designs"); return; } } catch { /* storage blocked */ }
    start();
  }, []);
  if (err) return <div className="wide"><p className="err" role="alert">{err}</p><a href="/studio/designs">Back to my designs</a></div>;
  if (!state) return <div className="wide"><div className="skel" style={{ height: 160 }} /></div>;
  if (needBrand) return (
    <div className="wide"><h1>Set up your brand first</h1><p className="muted">Add your name and details once. Every template will use them.</p>
      <BrandForm space={state.space} brand={state.brand} onSaved={(b) => { setState({ ...state, brand: b }); setNeedBrand(false); }} />
      <p><button type="button" className="link" onClick={() => setNeedBrand(false)}>Skip for now</button></p></div>);
  return (
    <div className="wide">
      <p style={{ margin: 0 }}><a href="/studio/designs">← My designs</a></p>
      <Editor key={state.brand.name + state.brand.primary + (state.brand.logo ? 1 : 0)} space={state.space} initial={state.loaded} brand={state.brand}
        defaults={{ url: location.origin }} stamp={state.stamp} signature={state.sig} onBrand={() => setNeedBrand(true)} startTemplate={state.tpl} people={state.people} />
    </div>
  );
}
