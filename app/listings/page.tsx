"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function MyListings() {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState("");
  const load = () => api("/listings/mine").then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => { try { if (!localStorage.getItem("token")) { location.replace("/login?next=/listings"); return; } } catch { /* blocked */ } load(); }, []);
  async function toggle(l: any) { try { await api(`/listings/${l.id}/status`, "PUT", { active: l.status !== "active" }); load(); } catch (e) { setErr((e as Error).message); } }
  async function remove(l: any) { if (!confirm(`Delete “${l.title}”?`)) return; try { await api(`/listings/${l.id}`, "DELETE"); load(); } catch (e) { setErr((e as Error).message); } }
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  return (
    <div className="wide">
      <h1>My listings</h1>
      <p className="muted">Things you sell and services you offer. They show on the feed under “Shop and buy” or “Hire a service”.</p>
      <a className="bt" href="/listings/new">Add a listing</a>
      {err && <p className="err" role="alert">{err}</p>}
      {!rows.length && <p className="muted" style={{ marginTop: "1rem" }}>You have no listings yet.</p>}
      <div className="fgrid">
        {rows.map((l) => (
          <article className="lc" key={l.id}>
            {l.photo ? <img className="pic" src={process.env.NEXT_PUBLIC_API_URL + l.photo} alt="" /> : <span className="pic" aria-hidden="true" />}
            <div className="info"><span className="price">{l.price || "No price"}</span><h3 className="ftitle">{l.title}</h3>
              <div className="tags"><span className="tag">{l.type === "service" ? "Service" : "Product"}</span><span className={`tag ${l.status === "active" ? "" : "gold"}`}>{l.status === "active" ? "Live" : "Paused"}</span></div>
              <p className="muted" style={{ margin: ".4rem 0 0" }}>{l.views} views · {l.likes} likes · {l.comments} comments</p></div>
            <div className="ffoot"><a className="bt sm ghost" href={`/listing/${l.id}`}>Open</a><a className="bt sm ghost" href={`/listings/${l.id}`}>Edit</a><button type="button" className="bt sm ghost" onClick={() => toggle(l)}>{l.status === "active" ? "Pause" : "Resume"}</button><button type="button" className="bt sm ghost" onClick={() => remove(l)}>Delete</button></div>
          </article>))}
      </div>
    </div>
  );
}
