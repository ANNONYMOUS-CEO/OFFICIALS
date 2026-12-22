"use client";
import { utc } from "../lib/time";
import VoiceBar from "./VoiceBar";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import Stars from "./Stars";
import ReportButton from "./ReportButton";

type Review = { id: string; rating: number; text: string; at: string; edited: boolean; verified_job?: boolean; name: string; mine: boolean };
type Data = { average: number | null; count: number; items: Review[]; mine: { id: string; rating: number; text: string; hidden: boolean } | null; next: number | null };

export default function Reviews({ slug, onChange }: { slug: string; onChange?: () => void }) {
  const [d, setD] = useState<Data | null>(null);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [signedIn, setSignedIn] = useState(false);

  const load = useCallback(() => api(`/b/${slug}/reviews`).then((r: Data) => {
    setD(r);
    if (r.mine) { setRating(r.mine.rating); setText(r.mine.text); }
  }).catch(() => setD(null)), [slug]);
  useEffect(() => {
    try { setSignedIn(!!localStorage.getItem("token")); } catch { /* storage blocked */ }
    load();
  }, [load]);

  async function more() {
    if (!d?.next) return;
    const r: Data = await api(`/b/${slug}/reviews?skip=${d.next}`);
    setD({ ...d, items: [...d.items, ...r.items], next: r.next });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setNote("");
    if (!rating) { setNote("Choose a star rating first."); return; }
    try { await api(`/b/${slug}/reviews`, "PUT", { rating, text }); setEditing(false); await load(); onChange?.(); }
    catch (err) { setNote((err as Error).message); }
  }
  async function remove() {
    try { await api(`/b/${slug}/reviews`, "DELETE"); setRating(0); setText(""); setEditing(false); await load(); onChange?.(); }
    catch (err) { setNote((err as Error).message); }
  }
  if (!d) return null;
  const showForm = signedIn && (!d.mine || editing) && !(d.mine?.hidden);
  return (
    <section id="reviews" aria-labelledby="rev-h" style={{ marginTop: "1.6rem" }}>
      <h2 id="rev-h">Reviews</h2>
      {d.count > 0 ? <p><Stars value={d.average} count={d.count} size={20} /></p> : <p className="muted">No reviews yet.</p>}

      {!signedIn && <p><a href={`/login?next=${encodeURIComponent("/b/" + slug)}`}>Log in</a> to write a review.</p>}
      {d.mine?.hidden && <p className="muted">Your review was removed by a moderator.</p>}
      {signedIn && d.mine && !editing && !d.mine.hidden && (
        <p className="muted">You rated this {d.mine.rating} out of 5. <button type="button" className="link" onClick={() => setEditing(true)}>Edit</button> <button type="button" className="link" onClick={remove}>Delete</button></p>
      )}
      {showForm && (
        <form onSubmit={submit} className="card" style={{ marginBottom: "1rem" }}>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend>Your rating</legend>
            <div className="rate-pick">
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} className={n <= rating ? "on" : ""} aria-pressed={n === rating} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)}>★</button>
              ))}
            </div>
          </fieldset>
          <label>Tell others about your experience (optional)
            <textarea rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /><VoiceBar value={text} onChange={(v) => { setText(v); }} showResult={false} />
          </label>
          <button>{d.mine ? "Update review" : "Post review"}</button>{" "}
          {editing && <button type="button" className="link" onClick={() => { setEditing(false); setRating(d.mine!.rating); setText(d.mine!.text); }}>Cancel</button>}
        </form>
      )}
      <p role="alert">{note}</p>

      {d.items.map((r) => (
        <article className="card" key={r.id} style={{ marginBottom: ".7rem" }}>
          <p style={{ margin: 0 }}><Stars value={r.rating} size={15} /> <span className="muted">{r.mine ? "You" : r.name} · {utc(r.at).toLocaleDateString()}{r.edited ? " · edited" : ""}</span>{r.verified_job && <span className="badge" style={{ marginLeft: ".4rem" }}>Verified job</span>}</p>
          {r.text && <p style={{ whiteSpace: "pre-wrap", margin: ".4rem 0 0" }}>{r.text}</p>}
          {!r.mine && <ReportButton kind="r" id={r.id} label="Report this review" />}
        </article>
      ))}
      {d.next && <button type="button" className="link" onClick={more}>Show more reviews</button>}
    </section>
  );
}
