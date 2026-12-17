"use client";
/** Pieces of work shown on a public profile. */
export default function PortfolioGrid({ items }: { items: any[] }) {
  if (!items.length) return null;
  return (
    <section style={{ marginTop: "1rem" }} aria-label="Portfolio">
      <h2>Portfolio</h2>
      <div style={{ display: "grid", gap: ".8rem" }}>
        {items.map((p) => (
          <article className="card" key={p.id}>
            {p.images?.length > 0 && <div style={{ display: "flex", gap: ".4rem", overflowX: "auto" }}>{p.images.map((s: string, i: number) => <img key={i} src={s} alt={`${p.title} ${i + 1}`} loading="lazy" style={{ height: 130, borderRadius: 10, objectFit: "cover" }} />)}</div>}
            <h3 style={{ margin: ".5rem 0 .1rem" }}>{p.title}{p.year && <span className="muted"> · {p.year}</span>}</h3>
            {p.text && <p style={{ whiteSpace: "pre-wrap", margin: ".2rem 0" }}>{p.text}</p>}
            {p.link && <p style={{ margin: ".2rem 0" }}><a href={p.link} target="_blank" rel="noreferrer nofollow">View the work</a></p>}
          </article>))}
      </div>
    </section>
  );
}
