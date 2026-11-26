import { ImageResponse } from "next/og";

export const alt = "Wrenchly: the smarter way to run your garage";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Generated at build time from brand tokens (no stock imagery).
export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0f1519", color: "#f2f1ec", padding: 72, flexDirection: "column", justifyContent: "space-between", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 54, height: 54, background: "#d9be7e", borderRadius: 6, display: "flex", alignItems: "flex-start", padding: 10 }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, background: "#0f1519" }} />
          </div>
          <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: 1 }}>WRENCHLY</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 92, fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase" }}>
          <div>Your garage.</div>
          <div>Your customers.</div>
          <div style={{ color: "#4fc2ba" }}>Everything under control.</div>
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#a3b0b8" }}>Garage management for India&apos;s independent two-wheeler workshops</div>
      </div>
    ),
    size,
  );
}
