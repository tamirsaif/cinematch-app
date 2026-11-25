"use client";

/** Last-resort boundary when the root layout itself fails. Must render <html>. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          background: "#0e0c0a",
          color: "#ede6d6",
          fontFamily: "system-ui, sans-serif",
          display: "grid",
          placeItems: "center",
          minHeight: "100vh",
          margin: 0,
        }}
      >
        <div style={{ textAlign: "center" }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 400 }}>
            CineMatch is having trouble.
          </h1>
          <button
            onClick={reset}
            style={{
              marginTop: 24,
              background: "#e0a33a",
              color: "#1a1206",
              border: 0,
              padding: "10px 18px",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
