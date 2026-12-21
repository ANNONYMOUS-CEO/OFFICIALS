"use client";

/** Last resort: when even the page frame fails, show a plain screen with a way back to the feed. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "3rem 1rem" }}>
        <h1>Officials hit a problem</h1>
        <p>Please try again, or go back to the feed.</p>
        <p>
          <button type="button" onClick={reset} style={{ padding: ".7rem 1.2rem", marginRight: ".5rem" }}>Try again</button>
          <a href="/" style={{ padding: ".7rem 1.2rem" }}>Go to the feed</a>
        </p>
      </body>
    </html>
  );
}
