"use client";
import BackLink from "../../../../components/BackLink";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../../lib/api";
import { fileToDataUrl } from "../../../../lib/img";
import { SIZES } from "../../../../lib/vault";
import Vault from "../../../../components/Vault";
import PackMaker from "../../../../components/PackMaker";
import VerifiedBadge from "../../../../components/VerifiedBadge";

type P = any;
export default function CompanyProfile() {
  const params = useParams() as { id: string };
  const id = params.id;
  const [tab, setTab] = useState<"profile" | "docs" | "pack">("profile");
  const [extra, setExtra] = useState<{ look: any; stamp: string | null; docs: any[] } | null>(null);
  const [p, setP] = useState<P>(null); const [err, setErr] = useState(""); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace(`/login?next=/company/${id}/profile`); return; } } catch { /* storage blocked */ }
    api(`/companies/${id}/profile`).then(setP).catch((e) => setErr(e.message));
    Promise.all([api(`/brand/${encodeURIComponent("company:" + id)}`).catch(() => null), api(`/companies/${id}`).catch(() => null), api(`/companies/${id}/vault`).catch(() => null)])
      .then(([b, c, v]) => setExtra({ look: b || {}, stamp: c?.stamp || null, docs: Array.isArray(v?.items) ? v.items.filter((d: any) => d.visibility === "public") : [] }));
  }, [id]);
  if (err && !p) return <div className="wide"><p className="err" role="alert">{err}</p></div>;
  if (!p) return <div className="wide"><div className="skel" style={{ height: 160 }} /></div>;
  const set = (k: string, v: any) => { setP({ ...p, [k]: v }); setOk(false); };
  const text = (k: string, label: string, area = false) => <label key={k}>{label}{area ? <textarea rows={4} value={p[k] || ""} onChange={(e) => set(k, e.target.value)} /> : <input value={p[k] || ""} onChange={(e) => set(k, e.target.value)} />}</label>;
  const list = (k: string, label: string, fields: [string, string][], add: any) => (
    <fieldset className="card" style={{ marginTop: ".8rem" }}><legend>{label}</legend>
      {(p[k] || []).map((it: any, i: number) => (
        <div key={i} style={{ borderBottom: "1px solid #e1e8e5", paddingBottom: ".5rem", marginBottom: ".5rem" }}>
          {fields.map(([f, l]) => <label key={f}>{l}<input value={it[f] || ""} onChange={(e) => set(k, p[k].map((x: any, j: number) => (j === i ? { ...x, [f]: e.target.value } : x)))} /></label>)}
          {k === "projects" && <>
            <label>Picture of the work (optional)<input type="file" accept="image/png,image/jpeg" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const d = await fileToDataUrl(f, 800); set(k, p[k].map((x: any, j: number) => (j === i ? { ...x, photo: d } : x))); } catch (er) { setErr((er as Error).message); } }} /></label>
            {it.photo && <p><img src={it.photo.startsWith("http") || it.photo.startsWith("data:") ? it.photo : (process.env.NEXT_PUBLIC_API_URL || "") + it.photo} alt="Project" style={{ maxHeight: 80, borderRadius: 8 }} /> <button type="button" className="link" onClick={() => set(k, p[k].map((x: any, j: number) => (j === i ? { ...x, photo: null } : x)))}>Remove picture</button></p>}
          </>}
          <button type="button" className="link" onClick={() => set(k, p[k].filter((_: any, j: number) => j !== i))}>Remove</button>
        </div>))}
      <button type="button" className="bt ghost sm" onClick={() => set(k, [...(p[k] || []), add])}>Add</button>
    </fieldset>);
  async function pic(k: "logo" | "cover", f?: File) { if (!f) return; try { set(k, await fileToDataUrl(f, k === "logo" ? 600 : 1400, k === "logo")); } catch (e) { setErr((e as Error).message); } }
  async function save() {
    setBusy(true); setErr("");
    try { const { name, verified, can_edit, ...body } = p; const r = await api(`/companies/${id}/profile`, "PUT", body); setP({ ...p, logo: r.logo, cover: r.cover }); setOk(true); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="wide">
      <p style={{ margin: 0 }}><BackLink href={`/company/${id}`}>← {p.name}</BackLink></p>
      <h1>{p.name}<VerifiedBadge on={p.verified} /></h1>
      <div role="tablist" style={{ display: "flex", gap: ".4rem", margin: ".6rem 0" }}>
        {(["profile", "docs", "pack"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "bt sm" : "bt ghost sm"} style={{ margin: 0 }} onClick={() => setTab(t)}>{{ profile: "Company profile", docs: "Documents", pack: "PDF pack" }[t]}</button>)}
      </div>
      {tab === "docs" && <Vault cid={id} />}
      {tab === "pack" && extra && <PackMaker title="Company profile PDF (with your stamp)" data={{ name: p.name, tagline: p.tagline, logo: p.logo || extra.look.logo, primary: extra.look.primary || "#0f6b56", secondary: extra.look.secondary || "#c99a2e", font: extra.look.font,
        founded: p.founded, industry: p.industry, size: p.size, rc: p.rc_number, address: [p.address, p.city, p.state].filter(Boolean).join(", "), phone: p.phone, email: p.email, website: p.website,
        url: p.public && p.slug ? `${location.origin}/c/${p.slug}` : "", about: p.about, mission: p.mission, vision: p.vision, leaders: p.leaders, services: p.services, projects: p.projects, awards: p.awards, clients: p.clients,
        documents: extra.docs.map((d: any) => ({ title: d.title, kind: d.kind, number: d.number, expires: d.expires })), stamp: extra.stamp }} />}
      {tab === "profile" && (p.can_edit ? (
        <div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Public page</h2>
            <label>Page address (officials-app-tawny.vercel.app/c/…)<input value={p.slug || ""} onChange={(e) => set("slug", e.target.value.toLowerCase())} maxLength={40} /></label>
            <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="checkbox" checked={!!p.public} onChange={(e) => set("public", e.target.checked)} style={{ width: "auto" }} />Make my company page public</label>
            {p.public && p.slug && <p><a href={`/c/${p.slug}`} target="_blank" rel="noreferrer">View public page</a></p>}
          </div>
          <div className="card" style={{ marginTop: ".8rem" }}>
            <h2 style={{ marginTop: 0 }}>About the company</h2>
            {text("tagline", "Tagline")}{text("about", "About us", true)}{text("mission", "Mission")}{text("vision", "Vision")}{text("founded", "Year founded")}{text("industry", "Industry")}
            <label>Company size<select value={p.size || ""} onChange={(e) => set("size", e.target.value)}><option value="">Not set</option>{SIZES.map((s) => <option key={s}>{s}</option>)}</select></label>
            {text("rc_number", "CAC (RC) number")}{text("address", "Address")}{text("city", "City")}{text("state", "State")}{text("phone", "Phone")}{text("email", "Email")}{text("website", "Website")}
            <label>Logo<input type="file" accept="image/png,image/jpeg" onChange={(e) => pic("logo", e.target.files?.[0])} /></label>{p.logo && <img src={p.logo} alt="Logo" style={{ maxHeight: 60 }} />}
            <label>Cover picture<input type="file" accept="image/png,image/jpeg" onChange={(e) => pic("cover", e.target.files?.[0])} /></label>{p.cover && <img src={p.cover} alt="Cover" style={{ maxWidth: "100%", maxHeight: 120 }} />}
          </div>
          {list("leaders", "Leadership", [["name", "Name"], ["role", "Position"]], { name: "", role: "" })}
          {list("services", "Services and products", [["title", "Title"], ["text", "Short description"]], { title: "", text: "" })}
          {list("projects", "Projects done", [["title", "Project"], ["client", "Client"], ["year", "Year"], ["text", "What was done"]], { title: "", client: "", year: "", text: "" })}
          {list("awards", "Awards and recognition", [["title", "Award"], ["text", "Given by, year"]], { title: "", text: "" })}
          <fieldset className="card" style={{ marginTop: ".8rem" }}><legend>Clients</legend>
            <label>One client per line<textarea rows={4} value={(p.clients || []).join("\n")} onChange={(e) => set("clients", e.target.value.split("\n"))} /></label></fieldset>
          {err && <p className="err" role="alert">{err}</p>}{ok && <p className="badge" role="status">Saved</p>}
          <p><button type="button" className="bt" onClick={save} disabled={busy}>Save profile</button></p>
        </div>
      ) : <p className="muted">Only the company admin or HR can edit the profile. The Documents tab shows what your company shares with staff.</p>)}
    </div>
  );
}
