"use client";
import { useCallback, useEffect, useState } from "react";
import { activeSpaceId } from "../../lib/spaces";
import { designPicture, listDesigns, type DesignRow } from "../../lib/designimg";
import { addClip, deleteClip, deleteDocFile, getDocFile, listClips, listDocFiles, newId, saveDocFile, when, type Clip, type DocFile } from "../../lib/myfiles";
import { deleteTable, listTables, type SavedTable } from "../../lib/mytables";
import { KEEP_NAME, readKeepers, unkeep, type KeepKind } from "../../lib/keepers";
import { download } from "../../lib/scan";

const Card = ({ children }: { children: React.ReactNode }) => <div className="card" style={{ padding: ".6rem", display: "flex", gap: ".6rem", alignItems: "center", flexWrap: "wrap" }}>{children}</div>;

export default function Files() {
  const [docs, setDocs] = useState<DocFile[] | null>(null); const [designs, setDesigns] = useState<DesignRow[] | null>(null); const [tables, setTables] = useState<SavedTable[]>([]);
  const [clips, setClips] = useState<Clip[]>([]); const [keepers, setKeepers] = useState<ReturnType<typeof readKeepers>>({}); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [q, setQ] = useState("");
  const load = useCallback(async () => {
    setDocs(await listDocFiles()); setClips(await listClips()); setTables(listTables()); setKeepers(readKeepers());
    try { setDesigns(await listDesigns(activeSpaceId())); } catch { setDesigns([]); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const run = async (f: () => Promise<void>) => { setErr(""); setMsg(""); try { await f(); } catch (e) { setErr((e as Error).message || "That did not work"); } };
  const ok = (n: string) => n.toLowerCase().includes(q.trim().toLowerCase());
  const dup = (d: DocFile) => run(async () => { await saveDocFile({ ...d, id: newId(), name: `${d.name} (copy)`.slice(0, 60), updated: Date.now() }); await load(); setMsg("Copied. The copy is in the list."); });
  const del = (d: DocFile) => run(async () => { if (!confirm(`Delete “${d.name}”? This cannot be undone.`)) return; await deleteDocFile(d.id); await load(); });
  const copyDesign = (d: DesignRow) => run(async () => { const r = await designPicture(d.id); await addClip(r.name, r.src, r.w, r.h, "design"); await load(); setMsg(`“${r.name}” copied as a picture. Paste it from Insert in Documentation, or in Studio.`); });
  void getDocFile;
  return (
    <main className="wrap" style={{ maxWidth: 760 }}>
      <h1>My files</h1>
      <p className="muted">Everything you have worked on, in one place. Your documents are kept here as you type. Open one to carry on where you stopped.</p>
      <input aria-label="Search my files" placeholder="Search my files" value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <p role="status">{msg}</p>}{err && <p className="err" role="alert">{err}</p>}

      <h2>Documents</h2>
      {docs === null ? <p className="muted">Looking…</p> : docs.filter((d) => ok(d.name + " " + d.snippet)).length === 0 ? <p className="muted">No documents yet. Start one in <a href="/docs/write">Type a document</a> and it will appear here by itself.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{docs.filter((d) => ok(d.name + " " + d.snippet)).map((d) => <Card key={d.id}>
          <div style={{ flex: "1 1 200px", minWidth: 0 }}><b>{d.name}</b><br /><span className="muted" style={{ fontSize: ".85rem" }}>{when(d.updated)} · {d.pages.length} page{d.pages.length === 1 ? "" : "s"} · {d.words} words</span><br /><span className="muted" style={{ fontSize: ".85rem" }}>{d.snippet}</span></div>
          <a className="bt sm" href={`/docs/write?open=${d.id}`} style={{ margin: 0 }}>Open</a><button type="button" className="bt ghost sm" onClick={() => dup(d)} style={{ margin: 0 }}>Make a copy</button><button type="button" className="bt ghost sm" aria-label={`Delete ${d.name}`} onClick={() => del(d)} style={{ margin: 0 }}>Delete</button></Card>)}</div>}

      <h2>Studio designs</h2>
      {designs === null ? <p className="muted">Looking…</p> : designs.filter((d) => ok(d.name)).length === 0 ? <p className="muted">No designs yet. Make one in <a href="/studio">Studio</a>.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{designs.filter((d) => ok(d.name)).map((d) => <Card key={d.id}>
          {d.thumb && <img src={d.thumb} alt="" style={{ width: 44, height: 56, objectFit: "cover", borderRadius: 4 }} />}<div style={{ flex: "1 1 160px" }}><b>{d.name}</b></div>
          <a className="bt sm" href={`/studio/editor?space=${encodeURIComponent(activeSpaceId())}&id=${d.id}`} style={{ margin: 0 }}>Open</a><button type="button" className="bt ghost sm" onClick={() => copyDesign(d)} style={{ margin: 0 }}>📋 Copy as picture</button></Card>)}</div>}

      <h2>Tables</h2>
      {tables.filter((t) => ok(t.name)).length === 0 ? <p className="muted">No saved tables. Make one in <a href="/docs/table">Table</a>.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{tables.filter((t) => ok(t.name)).map((t) => <Card key={t.id}><img src={t.png} alt="" style={{ width: 60, maxHeight: 44, objectFit: "contain" }} /><div style={{ flex: "1 1 160px" }}><b>{t.name}</b></div>
          <button type="button" className="bt ghost sm" onClick={() => run(async () => { const im = new Image(); im.src = t.png; await im.decode(); await addClip(t.name, t.png, im.naturalWidth, im.naturalHeight, "table"); await load(); setMsg("Table copied as a picture."); })} style={{ margin: 0 }}>📋 Copy as picture</button>
          <button type="button" className="bt ghost sm" aria-label={`Delete table ${t.name}`} onClick={() => { if (confirm(`Delete the table “${t.name}”?`)) { deleteTable(t.id); void load(); } }} style={{ margin: 0 }}>Delete</button></Card>)}</div>}

      <h2>My saved items</h2>
      {(["letterhead", "logo", "signature", "stamp"] as KeepKind[]).every((k) => !keepers[k]) ? <p className="muted">Nothing saved for good yet. In Type a document, attach a letterhead, logo, signature or stamp and tap “Save for good”.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{(["letterhead", "logo", "signature", "stamp"] as KeepKind[]).filter((k) => keepers[k]).map((k) => <Card key={k}><img src={keepers[k]!.src} alt="" style={{ width: 48, height: 48, objectFit: "contain", background: "#f3f6f4", borderRadius: 4 }} /><div style={{ flex: "1 1 160px" }}><b style={{ textTransform: "capitalize" }}>My {KEEP_NAME[k]}</b></div>
          <button type="button" className="bt ghost sm" aria-label={`Forget my ${KEEP_NAME[k]}`} onClick={() => { unkeep(k); void load(); }} style={{ margin: 0 }}>Forget</button></Card>)}</div>}

      <h2>Copied pictures</h2>
      {clips.filter((c) => ok(c.name)).length === 0 ? <p className="muted">Nothing copied yet. Copy a page or a design as a picture, then paste it into another document or design.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{clips.filter((c) => ok(c.name)).map((c) => <Card key={c.id}><img src={c.src} alt="" style={{ width: 44, height: 56, objectFit: "cover", borderRadius: 4 }} /><div style={{ flex: "1 1 160px" }}><b>{c.name}</b><br /><span className="muted" style={{ fontSize: ".85rem" }}>{when(c.created)}</span></div>
          <button type="button" className="bt ghost sm" onClick={() => run(async () => { const b = await (await fetch(c.src)).blob(); download(b, `${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${b.type.includes("png") ? "png" : "jpg"}`); })} style={{ margin: 0 }}>Download</button>
          <button type="button" className="bt ghost sm" aria-label={`Delete copied picture ${c.name}`} onClick={() => run(async () => { await deleteClip(c.id); await load(); })} style={{ margin: 0 }}>Delete</button></Card>)}</div>}
      <p className="muted" style={{ marginTop: "1rem" }}>These files are kept on this phone for now. Keeping them on your account, so you can reach them from any device, comes later.</p>
    </main>
  );
}
