export default function VerifiedBadge({ on, label = "Verified" }: { on?: boolean; label?: string }) {
  if (!on) return null;
  return (
    <span className="badge" title="Checked by Officials" style={{ marginLeft: ".4rem", display: "inline-flex", alignItems: "center", gap: ".25rem", verticalAlign: "middle" }}>
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg>{label}
    </span>
  );
}
