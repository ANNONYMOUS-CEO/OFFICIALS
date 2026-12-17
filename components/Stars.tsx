/** Five stars filled to the given average, with the number and count beside them. */
export default function Stars({ value, count, size = 16 }: { value: number | null | undefined; count?: number; size?: number }) {
  if (value == null) return null;
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span className="stars" role="img" aria-label={`Rated ${value} out of 5${count != null ? ` from ${count} review${count === 1 ? "" : "s"}` : ""}`}>
      <span className="stars-row" style={{ fontSize: size }} aria-hidden="true">
        <span className="stars-bg">★★★★★</span>
        <span className="stars-fg" style={{ width: `${pct}%` }}>★★★★★</span>
      </span>
      <b aria-hidden="true">{value.toFixed(1)}</b>
      {count != null && <span className="muted" aria-hidden="true">({count})</span>}
    </span>
  );
}
