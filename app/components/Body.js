"use client";

import { Win } from "./ui";
import { BODY_GROUPS, GROUP_LABEL, TIERS, GATES, muscleStats, analysisState } from "../../lib/body";

const ARMS_PARTS = [
  { g: "Arms", d: "M9 63 L23 65 L19 96 L5 94Z" },
  { g: "Arms", d: "M5 97 L18 99 L15 130 L5 130Z" },
  { g: "Arms", d: "M91 63 L77 65 L81 96 L95 94Z" },
  { g: "Arms", d: "M95 97 L82 99 L85 130 L95 130Z" },
];
const SHOULDER_PARTS = [
  { g: "Shoulders", d: "M26 36 L12 43 L9 60 L24 62 L29 46Z" },
  { g: "Shoulders", d: "M74 36 L88 43 L91 60 L76 62 L71 46Z" },
];
const CALF_PARTS = [
  { g: "Legs", d: "M35 164 L46 164 L44 210 L36 210Z" },
  { g: "Legs", d: "M65 164 L54 164 L56 210 L64 210Z" },
];
const FRONT_PARTS = [
  ...SHOULDER_PARTS,
  { g: "Chest", d: "M30 47 L49 48 L49 70 Q38 76 29 66Z" },
  { g: "Chest", d: "M70 47 L51 48 L51 70 Q62 76 71 66Z" },
  ...ARMS_PARTS,
  { g: "Core", d: "M38 73 L62 73 L60 108 Q50 113 40 108Z" },
  { g: "Core", d: "M31 70 L37 74 L39 106 L33 102Z" },
  { g: "Core", d: "M69 70 L63 74 L61 106 L67 102Z" },
  { g: "Legs", d: "M30 112 L49 115 L47 160 L35 160Z" },
  { g: "Legs", d: "M70 112 L51 115 L53 160 L65 160Z" },
  ...CALF_PARTS,
];
const BACK_PARTS = [
  ...SHOULDER_PARTS,
  { g: "Back", d: "M30 46 L47 58 L47 98 L38 94 L31 70Z" },
  { g: "Back", d: "M70 46 L53 58 L53 98 L62 94 L69 70Z" },
  { g: "Back", d: "M38 36 L50 32 L62 36 L50 58Z" },
  { g: "Back", d: "M39 100 L61 100 L60 110 Q50 114 40 110Z" },
  ...ARMS_PARTS,
  { g: "Legs", d: "M29 112 L49 114 L48 136 L28 132Z" },
  { g: "Legs", d: "M71 112 L51 114 L52 136 L72 132Z" },
  { g: "Legs", d: "M30 139 L48 140 L47 160 L35 160Z" },
  { g: "Legs", d: "M70 139 L52 140 L53 160 L65 160Z" },
  ...CALF_PARTS,
];

function BodyFigure({ view, tiers, sel, onSel }) {
  const parts = view === "front" ? FRONT_PARTS : BACK_PARTS;
  return (
    <svg viewBox="0 0 100 220" role="img" aria-label={view + " body"}>
      <g className="bodybase">
        <circle cx="50" cy="14" r="10" />
        <rect x="45" y="22" width="10" height="9" rx="3" />
        <path d="M26 34 Q50 28 74 34 L71 110 Q50 118 29 110Z" />
        <path d="M26 36 L9 44 L4 94 L4 132 L14 134 L19 96 L28 56Z" />
        <path d="M74 36 L91 44 L96 94 L96 132 L86 134 L81 96 L72 56Z" />
        <path d="M29 108 L50 112 L47 160 L45 214 L34 214 L31 162 L27 120Z" />
        <path d="M71 108 L50 112 L53 160 L55 214 L66 214 L69 162 L73 120Z" />
      </g>
      {parts.map((p, i) => {
        const t = tiers[p.g] || 0;
        const color = TIERS[t].color;
        const selected = sel === p.g;
        return (
          <path
            key={i}
            className="mus"
            d={p.d}
            onClick={() => onSel(p.g)}
            style={{
              fill: color,
              filter: selected ? "drop-shadow(0 0 5px #fff)" : t > 0 ? `drop-shadow(0 0 3px ${color})` : "none",
              strokeWidth: selected ? 1.8 : 0.8,
            }}
          />
        );
      })}
      {view === "front" && (
        <path d="M50 74V108M40 84H60M40 94H60M41 102H59" stroke="rgba(255,255,255,0.7)" strokeWidth="0.8" fill="none" style={{ pointerEvents: "none" }} />
      )}
      {view === "back" && (
        <path d="M50 38V108" stroke="rgba(255,255,255,0.6)" strokeWidth="0.8" fill="none" style={{ pointerEvents: "none" }} />
      )}
    </svg>
  );
}

export function BodyPanel({ s, now, sel, onSel, onAnalyze, analyzing }) {
  const tiers = {};
  BODY_GROUPS.forEach((g) => { tiers[g] = (s.body[g] && s.body[g].tier) || 0; });
  const st = muscleStats(s.log, s.totals, sel, now);
  const t = tiers[sel];
  const gate = GATES[t + 1];
  const as = analysisState(s, now);
  const verdict = s.body[sel] && s.body[sel].verdict;
  const ov = s.overload[sel] || { sets: 0, reps: 0 };
  const last = st.daysSinceLast === null ? "NEVER" : st.daysSinceLast === 0 ? "TODAY" : `${st.daysSinceLast} DAY(S) AGO`;
  const sg = (n) => (n > 0 ? "+" + n : String(n));
  const need = (label, val, goal) => (
    <div className="sline">{label}<b>{Math.min(val, goal)} / {goal}</b></div>
  );

  return (
    <Win title="HUNTER PHYSIQUE ANALYSIS" delay={80}>
      <div className="muted small" style={{ marginBottom: 8 }}>
        TAP A MUSCLE. COLORS EVOLVE ONLY AFTER A SYSTEM ANALYSIS OF YOUR TRAINING, NOT AFTER EACH WORKOUT.
      </div>
      <div className="figs">
        <div><div className="figlbl">FRONT</div><BodyFigure view="front" tiers={tiers} sel={sel} onSel={onSel} /></div>
        <div><div className="figlbl">BACK</div><BodyFigure view="back" tiers={tiers} sel={sel} onSel={onSel} /></div>
      </div>
      <div className="legend">
        {TIERS.map((x, i) => (
          <span key={x.name} className="lg">
            <i style={{ background: x.color, boxShadow: i ? `0 0 6px ${x.color}` : "none" }} />{x.name}
          </span>
        ))}
      </div>

      <div className="bodydetail">
        <div className="between">
          <span className="tag">{GROUP_LABEL[sel]}</span>
          <span style={{ color: TIERS[t].color, fontWeight: 700, letterSpacing: "0.12em", textShadow: `0 0 8px ${TIERS[t].color}` }}>{TIERS[t].name}</span>
        </div>
        <div className="verdict">
          {verdict || (st.setsAll === 0 ? "NO DATA. THIS MUSCLE HAS NOT BEEN TRAINED." : "AWAITING SYSTEM ANALYSIS.")}
        </div>
        <div className="sline">LAST TRAINED <b>{last}</b></div>
        <div className="sline">TRAINING LOAD <b>{ov.sets || ov.reps ? `${sg(ov.sets)} SETS · ${sg(ov.reps)} REPS` : "BASELINE"}</b></div>
        {gate ? (
          <div>
            <div className="group">NEXT EVOLUTION: {TIERS[t + 1].name}</div>
            {need("TRAINING DAYS", st.sessionsAll, gate.sessionsAll)}
            {need("TOTAL SETS", st.setsAll, gate.setsAll)}
            {gate.sessions28 > 0 && need("DAYS IN LAST 28", st.sessions28, gate.sessions28)}
          </div>
        ) : (
          <div className="group">MAXIMUM EVOLUTION REACHED</div>
        )}
      </div>

      {s.analysisSummary && <div className="summary">{s.analysisSummary}</div>}

      <div className="muted small mt">
        LAST ANALYSIS: {s.analysisAt ? new Date(s.analysisAt).toLocaleDateString() : "NONE"} · PENDING: {as.newDays} TRAINING DAY(S)
        <br />
        NEXT AUTOMATIC ANALYSIS: {as.daysToAuto === 0 ? "READY WHEN ENOUGH NEW DATA EXISTS" : `IN ${as.daysToAuto} DAY(S)`}
      </div>
      <button className="btn mt" disabled={analyzing || !as.manualOk} onClick={onAnalyze}>
        {analyzing ? "THE SYSTEM IS ANALYZING..." : "Request System Analysis"}
      </button>
      {!analyzing && !as.manualOk && (
        <div className="muted tiny" style={{ marginTop: 6, textAlign: "center" }}>
          {as.daysToManual > 0 ? `AVAILABLE IN ${as.daysToManual} DAY(S) WITH NEW TRAINING DATA` : "NO NEW TRAINING DATA TO ANALYZE"}
        </div>
      )}
    </Win>
  );
}
