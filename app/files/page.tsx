"use client";
import { useCallback, useEffect, useState } from "react";
import { activeSpaceId } from "../../lib/spaces";
import { designPicture, listDesigns, type DesignRow } from "../../lib/designimg";
import { deleteScanFile, listScanFiles, type ScanFile, addClip, deleteClip, deleteDocFile, getDocFile, listClips, listDocFiles, newId, saveDocFile, when, type Clip, type DocFile } from "../../lib/myfiles";
import { deleteTable, listTables, type SavedTable } from "../../lib/mytables";
import { cleanFor } from "../../lib/cleanpic";
import { KEEP_NAME, allKinds, keep, readKeepers, unkeep, type KeepKind } from "../../lib/keepers";
import SetsView from "../../components/SetsView";
import { download } from "../../lib/scan";
import { autoOn, cloudDel, cloudGet, cloudList, markPulled, mb, pushClip, pushDoc, setAuto, signedIn, syncedAt, type CloudList } from "../../lib/cloud";

const Card = ({ children }: { children: React.ReactNode }) => <div className="card" style={{ padding: ".6rem", display: "flex", gap: ".6rem", alignItems: "center", flexWrap: "wrap" }}>{children}</div>;

export default function Files() {
  const [docs, setDocs] = useState<DocFile[] | null>(null); const [designs, setDesigns] = useState<DesignRow[] | null>(null); const [tables, setTables] = useState<SavedTable[]>([]); const [scans, setScans] = useState<ScanFile[]>([]);
  const [clips, setClips] = useState<Clip[]>([]); const [keepers, setKeepers] = useState<ReturnType<typeof readKeepers>>({}); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [q, setQ] = useState("");
  const load = useCallback(async () => {
    setDocs(await listDocFiles()); setClips(await listClips()); setScans(await listScanFiles()); setTables(listTables()); setKeepers(readKeepers());
    try { setDesigns(await listDesigns(activeSpaceId())); } catch { setDesigns([]); }
  }, []);
  const [cloud, setCloud] = useState<CloudList | null>(null); const [auto, setAutoS] = useState(false); const [busy, setBusy] = useState(""); const [inn, setInn] = useState(false);
  const loadCloud = useCallback(async () => { if (!signedIn()) return; try { const r = await cloudList(); setCloud(r && Array.isArray(r.items) && r.quota ? r : null); } catch { setCloud(null); } }, []);
  useEffect(() => { void load(); setInn(signedIn()); setAutoS(autoOn()); void loadCloud(); }, [load, loadCloud]);
  const run = async (f: () => Promise<void>) => { setErr(""); setMsg(""); try { await f(); } catch (e) { setErr((e as Error).message || "That did not work"); } };
  const ok = (n: string) => n.toLowerCase().includes(q.trim().toLowerCase());
  const dup = (d: DocFile) => run(async () => { await saveDocFile({ ...d, id: newId(), name: `${d.name} (copy)`.slice(0, 60), updated: Date.now() }); await load(); setMsg("Copied. The copy is in the list."); });
  const del = (d: DocFile) => run(async () => { if (!confirm(`Delete “${d.name}”${inCloud("doc", d.id) ? " from this device? The copy in the cloud stays until you remove it" : ""}? This cannot be undone.`)) return; await deleteDocFile(d.id); await load(); });
  const copyDesign = (d: DesignRow) => run(async () => { const r = await designPicture(d.id); await addClip(r.name, r.src, r.w, r.h, "design"); await load(); setMsg(`“${r.name}” copied as a picture. Paste it from Insert in Documentation, or in Studio.`); });
  const inCloud = (kind: string, id: string) => cloud?.items.find((x) => x.kind === kind && x.id === id);
  const upToDate = (id: string, t: number) => syncedAt(id) === t;
  const saveAll = () => run(async () => {
    if (!signedIn()) throw new Error("Sign in first. Your files are kept on your account.");
    setBusy("Saving your files in the cloud…"); let n = 0; let last: { used: number; quota: number } | null = null;
    try { for (const d of docs || []) { if (!upToDate(d.id, d.updated)) { last = await pushDoc(d); n++; } } for (const c of clips) { if (!upToDate(c.id, c.created)) { last = await pushClip(c); n++; } } }
    finally { setBusy(""); await loadCloud(); }
    setMsg(n ? `Saved ${n} file${n === 1 ? "" : "s"} in the cloud.${last ? ` Space used: ${mb(last.used)} of ${mb(last.quota)}.` : ""}` : "Everything is already in the cloud.");
  });
  const getAll = () => run(async () => {
    if (!signedIn()) throw new Error("Sign in first to get your files from the cloud.");
    setBusy("Getting your files from the cloud…"); let n = 0;
    try { const list = await cloudList(); for (const it of list.items) { const mine = it.kind === "doc" ? (docs || []).find((d) => d.id === it.id) : clips.find((c) => c.id === it.id); if (mine) continue;
      const data = await cloudGet(it.kind, it.id); if (it.kind === "doc") { await saveDocFile(data); markPulled(it.id, data.updated); } else { const { idbPut } = await import("../../lib/idb"); await idbPut("clips", data); markPulled(it.id, data.created); } n++; } }
    finally { setBusy(""); await load(); await loadCloud(); }
    setMsg(n ? `Brought ${n} file${n === 1 ? "" : "s"} onto this device.` : "Nothing new in the cloud.");
  });
  const status = (kind: string, id: string, t: number) => !inn ? "" : inCloud(kind, id) && upToDate(id, t) ? "☁ In the cloud" : inCloud(kind, id) ? "☁ Changed since you saved it" : "Only on this device";
  return (
    <main className="wrap" style={{ maxWidth: 760 }}>
      <h1>My files</h1>
      <p className="muted">Everything you have worked on, in one place. Your documents are kept here as you type. Open one to carry on where you stopped.</p>
      <input aria-label="Search my files" placeholder="Search my files" value={q} onChange={(e) => setQ(e.target.value)} />
      <section className="card" style={{ padding: ".7rem", margin: ".6rem 0", display: "grid", gap: ".4rem" }} aria-label="Cloud storage">
        <b>☁ Cloud storage</b><p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>Your files are always kept on this device first. The cloud is a copy you choose to make, so you can open them on other devices. It will be for paid users later; for now everyone can use it free.</p>
        {!inn ? <p className="muted" style={{ margin: 0 }}>Sign in to keep your files in the cloud. Then you can open them on any phone or computer where you log in.</p> : <>
          {cloud && <><div style={{ height: 8, background: "var(--line,#d6dfdb)", borderRadius: 4 }}><div style={{ width: `${Math.min(100, (cloud.used / cloud.quota) * 100)}%`, height: 8, background: cloud.used / cloud.quota > 0.85 ? "#b4531a" : "var(--seal,#0f6b56)", borderRadius: 4 }} /></div><p className="muted" style={{ margin: 0 }}>{mb(cloud.used)} used of {mb(cloud.quota)} free space</p></>}
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" disabled={!!busy} onClick={saveAll}>☁ Save my files in the cloud</button><button type="button" className="bt ghost" disabled={!!busy} onClick={getAll}>Get my files from the cloud</button></div>
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={auto} onChange={(e) => { setAuto(e.target.checked); setAutoS(e.target.checked); }} />Keep my documents in the cloud automatically as I type</label>
          {busy && <p role="status" className="muted" style={{ margin: 0 }}>{busy}</p>}
          <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>Free space is limited. If it gets full, delete some files. More space will be available later.</p></>}
      </section>
      {msg && <p role="status">{msg}</p>}{err && <p className="err" role="alert">{err}</p>}

      <h2>Documents</h2>
      {docs === null ? <p className="muted">Looking…</p> : docs.filter((d) => ok(d.name + " " + d.snippet)).length === 0 ? <p className="muted">No documents yet. Start one in <a href="/docs/write">Type a document</a> and it will appear here by itself.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{docs.filter((d) => ok(d.name + " " + d.snippet)).map((d) => <Card key={d.id}>
          <div style={{ flex: "1 1 200px", minWidth: 0 }}><b>{d.name}</b><br /><span className="muted" style={{ fontSize: ".85rem" }}>{when(d.updated)} · {d.pages.length} page{d.pages.length === 1 ? "" : "s"} · {d.words} words{status("doc", d.id, d.updated) ? ` · ${status("doc", d.id, d.updated)}` : ""}</span><br /><span className="muted" style={{ fontSize: ".85rem" }}>{d.snippet}</span></div>
          <a className="bt sm" href={`/docs/write?open=${d.id}`} style={{ margin: 0 }}>Open</a><button type="button" className="bt ghost sm" onClick={() => dup(d)} style={{ margin: 0 }}>Make a copy</button><button type="button" className="bt ghost sm" aria-label={`Delete ${d.name}`} onClick={() => del(d)} style={{ margin: 0 }}>Delete</button>{inCloud("doc", d.id) && <button type="button" className="bt ghost sm" aria-label={`Remove ${d.name} from the cloud`} onClick={() => run(async () => { await cloudDel("doc", d.id); await loadCloud(); })} style={{ margin: 0 }}>Remove from cloud</button>}</Card>)}</div>}

      <h2>Studio designs</h2>
      {designs === null ? <p className="muted">Looking…</p> : designs.filter((d) => ok(d.name)).length === 0 ? <p className="muted">No designs yet. Make one in <a href="/studio">Studio</a>.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{designs.filter((d) => ok(d.name)).map((d) => <Card key={d.id}>
          {d.thumb && <img src={d.thumb} alt="" style={{ width: 44, height: 56, objectFit: "cover", borderRadius: 4 }} />}<div style={{ flex: "1 1 160px" }}><b>{d.name}</b></div>
          <a className="bt sm" href={`/studio/editor?space=${encodeURIComponent(activeSpaceId())}&id=${d.id}`} style={{ margin: 0 }}>Open</a><button type="button" className="bt ghost sm" onClick={() => copyDesign(d)} style={{ margin: 0 }}>📋 Copy as picture</button></Card>)}</div>}

      <h2>Scanned documents</h2>
      {scans.filter((d) => ok(d.name)).length === 0 ? <p className="muted">No scanned documents yet. Scan some in <a href="/studio/scan?tab=docs">Scan documents</a> and tap “Save in My files”.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{scans.filter((d) => ok(d.name)).map((d) => <Card key={d.id}>
          <div style={{ flex: "1 1 200px", minWidth: 0 }}><b>{d.name}</b><br /><span className="muted" style={{ fontSize: ".85rem" }}>{when(d.created)} · {d.pages} page{d.pages === 1 ? "" : "s"} · {(d.size / 1e6).toFixed(2)} MB</span></div>
          <button type="button" className="bt sm" aria-label={`Download scanned document ${d.name}`} onClick={() => { const u = URL.createObjectURL(d.pdf); const a = document.createElement("a"); a.href = u; a.download = `${d.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "scan"}.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }} style={{ margin: 0 }}>Download PDF</button>
          <button type="button" className="bt ghost sm" aria-label={`Delete scanned document ${d.name}`} onClick={() => { if (confirm(`Delete “${d.name}”?`)) { void deleteScanFile(d.id).then(load); } }} style={{ margin: 0 }}>Delete</button></Card>)}</div>}

      <h2>Tables</h2>
      {tables.filter((t) => ok(t.name)).length === 0 ? <p className="muted">No saved tables. Make one in <a href="/docs/table">Table</a>.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{tables.filter((t) => ok(t.name)).map((t) => <Card key={t.id}><img src={t.png} alt="" style={{ width: 60, maxHeight: 44, objectFit: "contain" }} /><div style={{ flex: "1 1 160px" }}><b>{t.name}</b></div>
          <button type="button" className="bt ghost sm" onClick={() => run(async () => { const im = new Image(); im.src = t.png; await im.decode(); await addClip(t.name, t.png, im.naturalWidth, im.naturalHeight, "table"); await load(); setMsg("Table copied as a picture."); })} style={{ margin: 0 }}>📋 Copy as picture</button>
          <button type="button" className="bt ghost sm" aria-label={`Delete table ${t.name}`} onClick={() => { if (confirm(`Delete the table “${t.name}”?`)) { deleteTable(t.id); void load(); } }} style={{ margin: 0 }}>Delete</button></Card>)}</div>}

      <h2>Saved under a name</h2>
      <p className="muted" style={{ marginTop: 0 }}>A letterhead, logo, signature and stamp for each person or customer. Add or change them here, then use them from “Attach to your document” in Type a document.</p>
      <SetsView current={[]} onApply={() => undefined} manage />

      <h2>My saved items</h2>
      <section className="card" aria-label="Add a file here" style={{ padding: ".7rem", display: "grid", gap: ".4rem", margin: ".4rem 0" }}>
        <b>Add a file here</b>
        <span className="muted" style={{ fontSize: ".9rem" }}>1. Choose what it is. 2. Pick the picture from your device files or gallery. It is cleaned up and kept as your main one.</span>
        <select id="addkind" aria-label="What is this file?" defaultValue="signature">{allKinds().map((k) => <option key={k} value={k}>{KEEP_NAME[k]}</option>)}</select>
        <label className="bt sm" style={{ margin: 0, textAlign: "center" }}>＋ Pick the file from my device
          <input type="file" accept="image/*" aria-label="Pick the file from my device" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const k = (document.getElementById("addkind") as HTMLSelectElement).value; void run(async () => { const pic = await cleanFor(k, f); keep(k, { src: pic.src, w: pic.w, h: pic.h }); setMsg(`Saved as your main ${KEEP_NAME[k]}.`); await load(); }); }} />
        </label>
      </section>
      {allKinds().every((k) => !keepers[k]) ? <p className="muted">Nothing saved for good yet. Open “Attach to your document” in Type a document, then “My main ones”, and attach your letterhead, logo, signature or stamp.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{allKinds().filter((k) => keepers[k]).map((k) => <Card key={k}><img src={keepers[k]!.src} alt="" style={{ width: 48, height: 48, objectFit: "contain", background: "#f3f6f4", borderRadius: 4 }} /><div style={{ flex: "1 1 160px" }}><b style={{ textTransform: "capitalize" }}>My {KEEP_NAME[k]}</b></div>
          <button type="button" className="bt ghost sm" aria-label={`Forget my ${KEEP_NAME[k]}`} onClick={() => { unkeep(k); void load(); }} style={{ margin: 0 }}>Forget</button></Card>)}</div>}

      <h2>Copied pictures</h2>
      {clips.filter((c) => ok(c.name)).length === 0 ? <p className="muted">Nothing copied yet. Copy a page or a design as a picture, then paste it into another document or design.</p> :
        <div style={{ display: "grid", gap: ".5rem" }}>{clips.filter((c) => ok(c.name)).map((c) => <Card key={c.id}><img src={c.src} alt="" style={{ width: 44, height: 56, objectFit: "cover", borderRadius: 4 }} /><div style={{ flex: "1 1 160px" }}><b>{c.name}</b><br /><span className="muted" style={{ fontSize: ".85rem" }}>{when(c.created)}</span></div>
          <button type="button" className="bt ghost sm" onClick={() => run(async () => { const b = await (await fetch(c.src)).blob(); download(b, `${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${b.type.includes("png") ? "png" : "jpg"}`); })} style={{ margin: 0 }}>Download</button>
          <button type="button" className="bt ghost sm" aria-label={`Delete copied picture ${c.name}`} onClick={() => run(async () => { await deleteClip(c.id); await load(); })} style={{ margin: 0 }}>Delete</button></Card>)}</div>}
      <p className="muted" style={{ marginTop: "1rem" }}>These files are kept on this device for now. Keeping them on your account, so you can reach them from any device, comes later.</p>
    </main>
  );
}
