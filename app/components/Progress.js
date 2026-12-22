"use client";

import { useState } from "react";
import { Win } from "./ui";
import { DOW, WEEK_ORDER } from "../../lib/schedule";

function WeightChart({ weights }) {
  const pts = weights.slice(-20);
  if (pts.length < 2) return <div className="muted small">LOG AT LEAST 2 WEIGH-INS TO SEE YOUR CHART.</div>;
  const W = 300, H = 120, pad = 16;
  const ks = pts.map((x) => x.kg);
  let lo = Math.min(...ks), hi = Math.max(...ks);
  if (hi - lo < 1) { hi += 0.5; lo -= 0.5; }
  const x = (i) => pad + (i * (W - 2 * pad)) / (pts.length - 1);
  const y = (k) => H - pad - ((k - lo) / (hi - lo)) * (H - 2 * pad);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.kg).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="wchart">
      <path d={d} fill="none" stroke="#6ec6ff" strokeWidth="2" style={{ filter: "drop-shadow(0 0 4px #6ec6ff)" }} />
      {pts.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.kg)} r="3" fill="#fff" />)}
      <text x="4" y="12" fill="#9db8e0" fontSize="10">{hi.toFixed(1)}</text>
      <text x="4" y={H - 4} fill="#9db8e0" fontSize="10">{lo.toFixed(1)}</text>
    </svg>
  );
}

export function ProgressTab({ s, p, bmi, streak, nut, schedule, train, onWeight }) {
  const [kg, setKg] = useState("");
  const ws = s.weights;
  const first = ws[0];
  const last = ws[ws.length - 1];
  const diff = first && last ? Math.round((last.kg - first.kg) * 10) / 10 : 0;
  const since = last ? Math.floor((Date.now() - new Date(last.day + "T00:00:00").getTime()) / 86400000) : 99;
  const prs = Object.entries(s.prs).sort((a, b) => b[1].day.localeCompare(a[1].day)).slice(0, 10);
  const toShadow = 7 - (streak % 7);
  const today = new Date().getDay();

  return (
    <div>
      <Win title="STREAK">
        <div className="timer">{streak} {streak === 1 ? "DAY" : "DAYS"}</div>
        <div className="muted small" style={{ textAlign: "center", marginTop: 6 }}>
          BEST STREAK: {s.bestStreak} · NEXT SHADOW EXTRACTION IN {toShadow} DAY(S)
        </div>
        <div className="dowrow">
          {WEEK_ORDER.map((d) => (
            <span key={d} className={"dow " + (schedule.includes(d) ? "on " : "") + (d === today ? "today" : "")}>{DOW[d]}</span>
          ))}
        </div>
        <div className="muted tiny" style={{ textAlign: "center" }}>
          {train ? "TODAY IS A TRAINING DAY." : "TODAY IS A REST DAY. YOUR STREAK IS SAFE."} REST DAYS NEVER BREAK A STREAK.
        </div>
      </Win>

      <Win title="WEIGH-IN" delay={40}>
        <div className="sline">CURRENT WEIGHT <b>{p.weight} KG</b></div>
        <div className="sline">BMI <b>{bmi}</b></div>
        <div className="sline">CHANGE SINCE START <b>{diff > 0 ? "+" : ""}{diff} KG</b></div>
        {since >= 7 && <div className="warn" style={{ animation: "none", margin: "8px 0" }}>WEIGH-IN DUE. LAST RECORDED {since >= 99 ? "NEVER" : since + " DAYS AGO"}.</div>}
        <WeightChart weights={ws} />
        <div className="grid2 mt">
          <input className="input" type="number" inputMode="decimal" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value)} />
          <button className="btn" onClick={() => { if (onWeight(kg)) setKg(""); }}>Log Weight</button>
        </div>
      </Win>

      <Win title="PERSONAL RECORDS" delay={80}>
        {prs.length === 0 ? (
          <div className="muted small">NO RECORDS YET. CLEAR EXERCISES TO REGISTER YOUR FIRST RECORDS. ENTER THE LOAD (KG) ON A CARD TO TRACK HEAVIER LIFTS.</div>
        ) : (
          prs.map(([name, r]) => (
            <div key={name} className="sline">{name}<b>{r.kg ? `${r.kg} KG` : `BEST ${r.vol} REPS`}</b></div>
          ))
        )}
      </Win>

      <Win title="NUTRITION PROTOCOL" delay={120}>
        <div className="muted small">{nut.mode} · MAINTENANCE ≈ {nut.maintenance} KCAL</div>
        <div className="timer" style={{ fontSize: 30 }}>{nut.cal} KCAL</div>
        <div className="macros">
          <div><b>{nut.protein}g</b><span>PROTEIN</span></div>
          <div><b>{nut.carbs}g</b><span>CARBS</span></div>
          <div><b>{nut.fat}g</b><span>FAT</span></div>
          <div><b>{nut.water}L</b><span>WATER</span></div>
        </div>
        <div className="muted tiny" style={{ marginTop: 10 }}>
          ESTIMATES BASED ON YOUR AGE, WEIGHT, HEIGHT, TRAINING DAYS AND GOAL. NOT MEDICAL ADVICE.
          {nut.minor ? " UNDER 18: NO CALORIE DEFICIT IS PRESCRIBED. TALK TO A DOCTOR OR PARENT BEFORE CHANGING YOUR DIET." : ""}
        </div>
      </Win>
    </div>
  );
}
