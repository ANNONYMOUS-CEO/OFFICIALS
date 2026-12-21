"use client";

/** Shown inside the normal page frame when one page fails, so the top bar and Feed button stay. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wide" style={{ textAlign: "center", padding: "2rem 0" }}>
      <h1>Something went wrong on this page</h1>
      <p className="muted">It is not your fault. Try again, or go back to the feed.</p>
      <p>
        <button type="button" className="bt" onClick={reset}>Try again</button>{" "}
        <a className="bt ghost" href="/">Go to the feed</a>
      </p>
    </div>
  );
}
