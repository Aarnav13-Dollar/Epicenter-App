"use client";

// Last resort, when the root layout itself fails: no stylesheet can be assumed.
import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

export default function GlobalError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error), [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#FDFDFD", color: "#000", fontFamily: "Satoshi, Helvetica Neue, Arial, sans-serif", textAlign: "center" }}>
        <div>
          <h1 style={{ fontSize: 22 }}>Epicenter did not load.</h1>
          <p style={{ color: "#5F5F59" }}>This was not your fault, and nothing was lost.</p>
          <button type="button" onClick={() => window.location.reload()} style={{ border: 0, borderRadius: 12, padding: "12px 20px", background: "#EDC001", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
