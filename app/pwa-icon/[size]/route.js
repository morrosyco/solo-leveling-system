import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET(request, { params }) {
  const size = Math.min(1024, Math.max(48, parseInt(params.size) || 192));
  const m = Math.round(size * 0.06);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#02030b", position: "relative" }}>
        <div style={{ position: "absolute", top: m, left: m, right: m, bottom: m, border: `${Math.max(2, Math.round(size * 0.025))}px solid #6ec6ff`, display: "flex" }} />
        <div style={{ display: "flex", color: "#6ec6ff", fontSize: size * 0.55, fontWeight: 800 }}>S</div>
      </div>
    ),
    { width: size, height: size }
  );
}
