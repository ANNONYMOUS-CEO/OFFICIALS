export default function NotFound() {
  return (
    <div className="wide" style={{ textAlign: "center", padding: "2rem 0" }}>
      <h1>We could not find that page</h1>
      <p className="muted">The link may be old or mistyped.</p>
      <p><a className="bt" href="/">Go to the feed</a></p>
    </div>
  );
}
