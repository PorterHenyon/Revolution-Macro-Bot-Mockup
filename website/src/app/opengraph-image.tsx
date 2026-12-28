import { ImageResponse } from "next/og";

export const alt = "Revolution Macro Careers & Organization";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 90, background: "#050915", color: "#f4f4f5" }}>
      <div style={{ width: 80, height: 8, background: "#3987e5", marginBottom: 40 }} />
      <div style={{ fontSize: 72 }}>Revolution Macro</div>
      <div style={{ fontSize: 40, color: "#94a3b8", marginTop: 16 }}>Careers &amp; Organization</div>
    </div>,
    size,
  );
}
