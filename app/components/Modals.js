"use client";

import { useState } from "react";
import { Win } from "./ui";
import { readiness } from "../../lib/readiness";
import { JOB_LIST } from "../../lib/skills";

const ROWS = [
  ["sleep", "SLEEP QUALITY", ["TERRIBLE", "POOR", "OK", "GOOD", "GREAT"]],
  ["soreness", "MUSCLE SORENESS", ["NONE", "LIGHT", "MODERATE", "HIGH", "SEVERE"]],
  ["energy", "ENERGY LEVEL", ["DRAINED", "LOW", "OK", "HIGH", "CHARGED"]],
];

export function ReadinessModal({ onConfirm, onSkip }) {
  const [v, setV] = useState({ sleep: 0, soreness: 0, energy: 0 });
  const done = v.sleep && v.soreness && v.energy;
  const r = done ? readiness(v.sleep, v.soreness, v.energy) : null;
  return (
    <div className="overlay">
      <Win title="DAILY READINESS CHECK">
        <div className="sub">STATE YOUR CONDITION, HUNTER. THE SYSTEM WILL ADJUST TODAY'S INTENSITY.</div>
        {ROWS.map(([k, label, caps]) => (
          <div key={k} className="rrow">
            <div className="lbl2"><span>{label}</span><span>{v[k] ? caps[v[k] - 1] : "—"}</span></div>
            <div className="five">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} className={"opt " + (v[k] === n ? "on" : "")} onClick={() => setV((p) => ({ ...p, [k]: n }))}>{n}</button>
              ))}
            </div>
          </div>
        ))}
        {r && <div className="bigtitle mt" style={{ fontSize: 15 }}>{r.msg}</div>}
        <div className="grid2 mt">
          <button className="btn ghost" onClick={onSkip}>Skip</button>
          <button className="btn" disabled={!done} onClick={() => onConfirm({ ...v, ...r })}>Confirm</button>
        </div>
      </Win>
    </div>
  );
}

export function JobModal({ onPick }) {
  return (
    <div className="overlay">
      <Win title="JOB CHANGE">
        <div className="sub">THE TRIAL IS COMPLETE. CHOOSE YOUR JOB, PLAYER.</div>
        {JOB_LIST.map((j) => (
          <button key={j.id} className="btn jobopt" onClick={() => onPick(j.id)}>
            {j.name}
            <small>{j.desc}</small>
          </button>
        ))}
      </Win>
    </div>
  );
}
