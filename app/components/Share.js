"use client";

import { useState } from "react";
import { Win } from "./ui";
import { renderCard } from "../../lib/card";

export function SharePanel({ data, onDone }) {
  const [busy, setBusy] = useState(false);
  async function go(kind) {
    setBusy(true);
    try {
      const blob = await renderCard(kind, data);
      const file = new File([blob], `solo-leveling-${kind}.png`, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Solo Leveling System" });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      if (onDone) onDone();
    } catch (e) {}
    setBusy(false);
  }
  return (
    <Win title="SHARE YOUR PROGRESS" delay={160}>
      <div className="muted small" style={{ marginBottom: 10 }}>CREATE AN IMAGE TO POST OR SEND. ON A PHONE THE SHARE MENU OPENS; ON A COMPUTER THE IMAGE IS DOWNLOADED.</div>
      <div className="grid2">
        <button className="btn" disabled={busy} onClick={() => go("license")}>Hunter License</button>
        <button className="btn" disabled={busy} onClick={() => go("report")}>Weekly Report</button>
      </div>
    </Win>
  );
}
