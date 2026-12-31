"use client";

/** Last resort when even the page frame breaks. Kept plain: the site's styles may not have loaded. */
export default function GlobalError() {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#06101c", color: "#e6f1ff", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 16 }}>
        <div>
          <p style={{ fontSize: 48, margin: 0 }}>🎲</p>
          <h1 style={{ fontSize: 20 }}>Something went wrong</h1>
          <p style={{ opacity: 0.75 }}>The site may have just been updated. Reloading usually fixes it.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ marginTop: 8, padding: "10px 20px", borderRadius: 12, border: 0, background: "#22d3ee", color: "#06101c", fontWeight: 700, fontSize: 16 }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
