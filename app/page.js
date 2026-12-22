"use client";

import { useEffect, useRef, useState } from "react";
import { LIBRARY, MUSCLES, FOCUS_LIST, FULL, INJURY_LIST, injuryBlocked } from "../lib/exercises";
import {
  RANKS, RANK_LEVELS, JOBS, TITLES, rankIndex, calcBMI, bmiCategory, splitFor, rankForLevel,
  nextRank, xpNeeded, todayKey, msToMidnight, fmt, penaltyItems,
} from "../lib/game";
import { BODY_GROUPS, GROUP_LABEL, TIERS, GATES, muscleStats, analysisState } from "../lib/body";
import { sfx, initAudio } from "../lib/sfx";

const KEY = "solo-leveling-system-v1";

const INITIAL = {
  profile: null,
  banned: [],
  level: 1,
  xp: 0,
  points: 0,
  stats: { Strength: 10, Vitality: 10, Agility: 10, Intelligence: 10, Sense: 10 },
  quest: null,
  penalty: false,
  checkedDate: null,
  lastDone: null,
  avatar: null,
  sound: true,
  targets: [FULL],
  focusPromptDate: null,
  // body development
  body: {},
  log: [],
  totals: {},
  analysisAt: null,
  analysisSummary: "",
};

const STAT_ORDER = [["Strength", "STR"], ["Vitality", "VIT"], ["Agility", "AGI"], ["Intelligence", "INT"], ["Sense", "SENSE"]];

const CONDITIONING = [
  ["Beginner", "Beginner", "Little or no training experience"],
  ["Casual", "Casual", "Occasionally active"],
  ["Athletic", "Athletic", "Trains regularly"],
];
const GOALS = ["Fat Loss", "Muscle Gain", "Endurance/Stamina"];
const REASONS = ["Too hard", "Joint pain", "No equipment", "Just don't want it"];

function focusLabel(targets) {
  if (!targets || !targets.length || targets[0] === FULL) return "FULL BODY";
  return targets
    .map((t) => (FOCUS_LIST.find((f) => f.id === t) || { label: t }).label.toUpperCase())
    .join(" + ");
}

/* ---------- System window (double blue frame, corner brackets, "!" title bar) ---------- */
function Win({ title, children, red, delay = 0, className = "" }) {
  return (
    <div className={"wrap " + (red ? "red " : "") + className} style={{ animationDelay: delay + "ms" }}>
      <div className="win">
        <i className="cn tl" /><i className="cn tr" /><i className="cn bl" /><i className="cn br" />
        {title && (
          <div className="sysbar">
            <span className="bang">!</span>
            <span className="bartitle">{title}</span>
          </div>
        )}
        <div className="body">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Typewriter text ---------- */
function Typed({ text, speed = 24, onDone }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      setN(i);
      if (i >= text.length) {
        clearInterval(t);
        if (onDone) onDone();
      }
    }, speed);
    return () => clearInterval(t);
  }, [text, speed]);
  return (
    <span>
      {text.slice(0, n)}
      <span className="caret" />
    </span>
  );
}

/* ---------- Floating mana particles ---------- */
function Mana() {
  const [ps, setPs] = useState([]);
  useEffect(() => {
    setPs(
      Array.from({ length: 34 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        size: 2 + Math.random() * 4,
        dur: 10 + Math.random() * 14,
        delay: -Math.random() * 20,
        sway: Math.random() * 70 - 35,
        purple: Math.random() < 0.3,
      }))
    );
  }, []);
  return (
    <div className="mana" aria-hidden="true">
      {ps.map((p) => (
        <span
          key={p.id}
          className={p.purple ? "pp" : ""}
          style={{
            left: p.x + "%",
            width: p.size,
            height: p.size,
            animationDuration: p.dur + "s",
            animationDelay: p.delay + "s",
            "--sway": p.sway + "px",
          }}
        />
      ))}
    </div>
  );
}

/* ---------- Muscle group SVG icons ---------- */
function MuscleIcon({ id }) {
  const base = (
    <g fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.45" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="32" cy="8" r="5" />
      <path d="M20 16H44L42 38H22Z" />
      <path d="M20 17L12 38M44 17L52 38M24 38L23 60M40 38L41 60" />
    </g>
  );
  const hi = {
    Chest: (
      <g>
        <path d="M23 19H31V30H24Q21 25 23 19Z" />
        <path d="M33 19H41Q43 25 40 30H33Z" />
      </g>
    ),
    Back: <path d="M32 15L44 20L41 38L32 41L23 38L20 20Z" />,
    Shoulders: (
      <g>
        <circle cx="18" cy="19" r="5.5" />
        <circle cx="46" cy="19" r="5.5" />
      </g>
    ),
    Arms: (
      <g>
        <ellipse cx="15" cy="29" rx="3.5" ry="9" transform="rotate(14 15 29)" />
        <ellipse cx="49" cy="29" rx="3.5" ry="9" transform="rotate(-14 49 29)" />
      </g>
    ),
    Legs: (
      <g>
        <path d="M23 39H31L30 60H24Z" />
        <path d="M33 39H41L40 60H34Z" />
      </g>
    ),
    Core: (
      <g>
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="26" y={19 + i * 6.5} width="5" height="5" rx="1" />
            <rect x="33" y={19 + i * 6.5} width="5" height="5" rx="1" />
          </g>
        ))}
      </g>
    ),
    "Full Body": (
      <g>
        <circle cx="32" cy="8" r="5" />
        <path d="M20 16H44L42 38H22Z" />
        <path d="M13 20L20 17 17 40 11 38Z M51 20L44 17 47 40 53 38Z" />
        <path d="M23 39H31L30 60H24Z M33 39H41L40 60H34Z" />
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 64 64" width="54" height="54">
      {base}
      <g fill="currentColor" opacity="0.92">{hi[id]}</g>
    </svg>
  );
}

/* ---------- Body figure (front / back) ---------- */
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
        <path
          d="M50 74V108M40 84H60M40 94H60M41 102H59"
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="0.8"
          fill="none"
          style={{ pointerEvents: "none" }}
        />
      )}
      {view === "back" && (
        <path d="M50 38V108" stroke="rgba(255,255,255,0.6)" strokeWidth="0.8" fill="none" style={{ pointerEvents: "none" }} />
      )}
    </svg>
  );
}

/* ---------- Hunter physique analysis box ---------- */
function BodyPanel({ s, now, sel, onSel, onAnalyze, analyzing }) {
  const tiers = {};
  BODY_GROUPS.forEach((g) => {
    tiers[g] = (s.body[g] && s.body[g].tier) || 0;
  });
  const st = muscleStats(s.log, s.totals, sel, now);
  const t = tiers[sel];
  const gate = GATES[t + 1];
  const as = analysisState(s, now);
  const verdict = s.body[sel] && s.body[sel].verdict;
  const last =
    st.daysSinceLast === null ? "NEVER" : st.daysSinceLast === 0 ? "TODAY" : `${st.daysSinceLast} DAY(S) AGO`;

  const need = (label, val, goal) => (
    <div className="sline">
      {label}
      <b>{Math.min(val, goal)} / {goal}</b>
    </div>
  );

  return (
    <Win title="HUNTER PHYSIQUE ANALYSIS" delay={80}>
      <div className="muted small" style={{ marginBottom: 8 }}>
        TAP A MUSCLE. COLORS EVOLVE ONLY AFTER A SYSTEM ANALYSIS OF YOUR TRAINING, NOT AFTER EACH WORKOUT.
      </div>

      <div className="figs">
        <div>
          <div className="figlbl">FRONT</div>
          <BodyFigure view="front" tiers={tiers} sel={sel} onSel={onSel} />
        </div>
        <div>
          <div className="figlbl">BACK</div>
          <BodyFigure view="back" tiers={tiers} sel={sel} onSel={onSel} />
        </div>
      </div>

      <div className="legend">
        {TIERS.map((x, i) => (
          <span key={x.name} className="lg">
            <i style={{ background: x.color, boxShadow: i ? `0 0 6px ${x.color}` : "none" }} />
            {x.name}
          </span>
        ))}
      </div>

      <div className="bodydetail">
        <div className="between">
          <span className="tag">{GROUP_LABEL[sel]}</span>
          <span style={{ color: TIERS[t].color, fontWeight: 700, letterSpacing: "0.12em", textShadow: `0 0 8px ${TIERS[t].color}` }}>
            {TIERS[t].name}
          </span>
        </div>
        <div className="verdict">
          {verdict || (st.setsAll === 0 ? "NO DATA. THIS MUSCLE HAS NOT BEEN TRAINED." : "AWAITING SYSTEM ANALYSIS.")}
        </div>
        <div className="sline">LAST TRAINED <b>{last}</b></div>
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

/* ---------- [ ! TARGET MUSCLE SYNCHRONIZATION ] ---------- */
function FocusModal({ initial, onConfirm, onClose }) {
  const [sel, setSel] = useState(initial && initial.length ? initial : []);
  const full = sel.includes(FULL);

  function toggle(id) {
    setSel((cur) => {
      if (id === FULL) return cur.includes(FULL) ? [] : [FULL];
      if (cur.includes(FULL)) return [id];
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      if (cur.length >= 3) return cur;
      return [...cur, id];
    });
  }

  const hint = full
    ? "FULL BODY: 1 LEG COMPOUND, 1 PUSH, 1 PULL AND 1 CORE / CONDITIONING FINISHER."
    : sel.length === 1
    ? "SINGLE FOCUS: 4-5 EXERCISES HITTING EVERY ANGLE OF ONE MUSCLE."
    : sel.length === 2
    ? "DUAL FOCUS: EXERCISES SPLIT EVENLY. HEAVY COMPOUNDS FIRST."
    : sel.length === 3
    ? "TRIPLE FOCUS: 1-2 EXERCISES PER MUSCLE FOR FULL STIMULUS."
    : "SELECT 1 TO 3 MUSCLES, OR CHOOSE FULL BODY.";

  return (
    <div className="overlay">
      <Win title="TARGET MUSCLE SYNCHRONIZATION">
        <div className="sub">SELECT THE MUSCLES TO PRIORITIZE TODAY, HUNTER.</div>
        <div className="mgrid">
          {FOCUS_LIST.map((f) => {
            const on = sel.includes(f.id);
            const locked = !full && !on && sel.length >= 3;
            return (
              <button
                key={f.id}
                type="button"
                disabled={locked}
                className={"mcard " + (on ? "on " : "") + (locked ? "lock" : "")}
                onClick={() => toggle(f.id)}
              >
                <MuscleIcon id={f.id} />
                <b>{f.label}</b>
                <small>{f.sub}</small>
              </button>
            );
          })}
          <button
            type="button"
            className={"mcard gold " + (full ? "on" : "")}
            onClick={() => toggle(FULL)}
          >
            <MuscleIcon id={FULL} />
            <span>
              <b>FULL BODY</b>
              <small style={{ display: "block" }}>MASTER OPTION</small>
            </span>
          </button>
        </div>
        <div className={"counter " + (full ? "gold" : "")}>
          {full ? "SELECTED: FULL BODY" : `SELECTED: ${sel.length} / 3 MUSCLES`}
        </div>
        <div className="muted small" style={{ textAlign: "center", marginBottom: 12 }}>{hint}</div>
        <div className="grid2">
          <button className="btn ghost" onClick={onClose}>Later</button>
          <button className="btn" disabled={!sel.length} onClick={() => onConfirm(sel)}>Synchronize</button>
        </div>
      </Win>
    </div>
  );
}

/* ---------- Restricted / Banned Exercises Manager ---------- */
function BanManager({ env, banned, onToggle, busy }) {
  return (
    <div>
      <div className="muted small" style={{ marginBottom: 8 }}>
        TAP AN EXERCISE TO RESTRICT IT. RESTRICTED EXERCISES (RED) WILL NEVER BE ASSIGNED, AND ANY MATCHING QUEST IS REPLACED INSTANTLY.
        LIBRARY: {env === "gym" ? "GYM" : "HOME"}.
      </div>
      <div className="scroll">
        {MUSCLES.map((m) => (
          <div key={m}>
            <div className="group">{m}</div>
            <div className="chips">
              {LIBRARY[env][m].map((name) => (
                <button
                  key={name}
                  type="button"
                  disabled={busy}
                  className={"chip " + (banned.includes(name) ? "ban" : "")}
                  onClick={() => onToggle(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Active injuries ---------- */
function InjuryChips({ value, onToggle, busy }) {
  return (
    <div className="chips">
      {INJURY_LIST.map((a) => (
        <button
          key={a}
          type="button"
          disabled={busy}
          className={"chip " + (value.includes(a) ? "warn" : "")}
          onClick={() => onToggle(a)}
        >
          {value.includes(a) ? "⚠ " : ""}{a}
        </button>
      ))}
    </div>
  );
}

/* ---------- Player data editor (age / weight / height) ---------- */
function PlayerDataForm({ profile, onSave }) {
  const [age, setAge] = useState(profile.age || "");
  const [weight, setWeight] = useState(profile.weight);
  const [height, setHeight] = useState(profile.height);
  const [err, setErr] = useState("");

  function save() {
    const a = Number(age), w = Number(weight), h = Number(height);
    if (!(a >= 13 && a <= 90)) return setErr("AGE INVALID. ENTER 13 - 90.");
    if (!(w >= 30 && w <= 300)) return setErr("WEIGHT INVALID. ENTER 30 - 300 KG.");
    if (!(h >= 100 && h <= 250)) return setErr("HEIGHT INVALID. ENTER 100 - 250 CM.");
    setErr("");
    onSave({ age: a, weight: w, height: h });
  }

  return (
    <div>
      {err && <div className="err">{err}</div>}
      <div className="grid3">
        <div>
          <label className="lb" style={{ marginTop: 0 }}>Age</label>
          <input className="input" type="number" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} />
        </div>
        <div>
          <label className="lb" style={{ marginTop: 0 }}>Weight kg</label>
          <input className="input" type="number" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
        </div>
        <div>
          <label className="lb" style={{ marginTop: 0 }}>Height cm</label>
          <input className="input" type="number" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} />
        </div>
      </div>
      <button className="btn mt" onClick={save}>Register Changes</button>
    </div>
  );
}

/* ---------- Player registration (the System offer, then the form) ---------- */
function Awakening({ onDone }) {
  const [stage, setStage] = useState("offer"); // offer | refused | register
  const [td, setTd] = useState(false);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [f, setF] = useState({
    name: "", age: "", gender: "Male", weight: "", height: "",
    env: "home", conditioning: "Beginner", days: 3, goal: "Fat Loss", injuries: [],
  });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const toggleInjury = (a) =>
    setF((p) => ({ ...p, injuries: p.injuries.includes(a) ? p.injuries.filter((x) => x !== a) : [...p.injuries, a] }));

  if (stage !== "register") {
    const refused = stage === "refused";
    const text = refused
      ? "ERROR. THE SYSTEM DOES NOT ACCEPT REFUSAL. YOUR ANSWER HAS BEEN OVERRIDDEN. PLAYER REGISTRATION WILL NOW BEGIN."
      : "You have acquired the qualifications to be a Player. Will you accept?";
    return (
      <div className="overlay">
        <Win title="NOTIFICATION">
          <div className="bigtitle left" style={{ minHeight: 70 }}>
            <Typed key={stage} text={text} speed={28} onDone={() => setTd(true)} />
          </div>
          {td && (refused ? (
            <button className="btn mt" onClick={() => setStage("register")}>Continue</button>
          ) : (
            <div className="grid2 mt">
              <button className="btn" onClick={() => setStage("register")}>Yes</button>
              <button className="btn ghost" onClick={() => { setTd(false); setStage("refused"); }}>No</button>
            </div>
          ))}
        </Win>
      </div>
    );
  }

  function next() {
    setErr("");
    if (step === 0) {
      const a = Number(f.age);
      if (!f.name.trim()) return setErr("PLAYER NAME REQUIRED.");
      if (!(a >= 13 && a <= 90)) return setErr("AGE INVALID. ENTER 13 - 90.");
    }
    if (step === 1) {
      const w = Number(f.weight), h = Number(f.height);
      if (!(w >= 30 && w <= 300)) return setErr("WEIGHT INVALID. ENTER 30 - 300 KG.");
      if (!(h >= 100 && h <= 250)) return setErr("HEIGHT INVALID. ENTER 100 - 250 CM.");
    }
    setStep(step + 1);
  }

  function finish() {
    onDone({
      name: f.name.trim(), age: Number(f.age), gender: f.gender,
      weight: Number(f.weight), height: Number(f.height),
      env: f.env, conditioning: f.conditioning, days: f.days, goal: f.goal, injuries: f.injuries,
    });
  }

  return (
    <div className="overlay">
      <Win title={`PLAYER REGISTRATION · ${step + 1}/5`}>
        <div className="sub">ALL PLAYERS BEGIN AS LEVEL 1 · E-RANK HUNTER. RANK IS EARNED, NOT CHOSEN.</div>
        {err && <div className="err">{err}</div>}

        {step === 0 && (
          <div>
            <label className="lb" style={{ marginTop: 0 }}>Player Name</label>
            <input className="input" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Enter name" />
            <div className="grid2">
              <div>
                <label className="lb">Age</label>
                <input className="input" type="number" inputMode="numeric" value={f.age} onChange={(e) => set("age", e.target.value)} />
              </div>
              <div>
                <label className="lb">Gender</label>
                <div className="seg c2">
                  {["Male", "Female"].map((g) => (
                    <button key={g} className={"opt " + (f.gender === g ? "on" : "")} onClick={() => set("gender", g)}>{g}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid2">
            <div>
              <label className="lb" style={{ marginTop: 0 }}>Weight (kg)</label>
              <input className="input" type="number" inputMode="decimal" value={f.weight} onChange={(e) => set("weight", e.target.value)} />
            </div>
            <div>
              <label className="lb" style={{ marginTop: 0 }}>Height (cm)</label>
              <input className="input" type="number" inputMode="decimal" value={f.height} onChange={(e) => set("height", e.target.value)} />
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <label className="lb" style={{ marginTop: 0 }}>Training Environment</label>
            <div className="seg">
              <button className={"opt " + (f.env === "home" ? "on" : "")} onClick={() => set("env", "home")}>
                Home Training (Bodyweight / Minimal Gear)
              </button>
              <button className={"opt " + (f.env === "gym" ? "on" : "")} onClick={() => set("env", "gym")}>
                Gym Training (Full Equipment)
              </button>
            </div>
            <label className="lb">Starting Conditioning</label>
            <div className="seg">
              {CONDITIONING.map(([k, label, hint]) => (
                <button key={k} className={"opt " + (f.conditioning === k ? "on" : "")} onClick={() => set("conditioning", k)}>
                  {label}
                  <small>{hint}</small>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <label className="lb" style={{ marginTop: 0 }}>Training Days Per Week</label>
            <div className="seg c5">
              {[2, 3, 4, 5, 6].map((d) => (
                <button key={d} className={"opt " + (f.days === d ? "on" : "")} onClick={() => set("days", d)}>{d}</button>
              ))}
            </div>
            <label className="lb">Primary Goal</label>
            <div className="seg">
              {GOALS.map((g) => (
                <button key={g} className={"opt " + (f.goal === g ? "on" : "")} onClick={() => set("goal", g)}>{g}</button>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <label className="lb" style={{ marginTop: 0 }}>Active Injuries</label>
            <div className="muted small" style={{ marginBottom: 10 }}>
              TAP ANY AREA WITH ACTIVE PAIN OR INJURY. RISKY MOVEMENTS WILL BE REMOVED FROM YOUR QUESTS. LEAVE EMPTY IF NONE.
            </div>
            <InjuryChips value={f.injuries} onToggle={toggleInjury} />
          </div>
        )}

        <div className="grid2 mt">
          {step > 0 ? <button className="btn ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          {step < 4 ? (
            <button className="btn" onClick={next}>Next</button>
          ) : (
            <button className="btn" onClick={finish}>Complete Registration</button>
          )}
        </div>
      </Win>
    </div>
  );
}

/* ---------- Main app ---------- */
export default function Home() {
  const [s, setS] = useState(INITIAL);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("status");
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [swap, setSwap] = useState(null);
  const [reason, setReason] = useState("Too hard");
  const [alsoBan, setAlsoBan] = useState(false);
  const [queue, setQueue] = useState([]);
  const [rankUp, setRankUp] = useState(null);
  const [focusOpen, setFocusOpen] = useState(false);
  const [selGroup, setSelGroup] = useState("Chest");
  const [analyzing, setAnalyzing] = useState(false);
  const analyzingRef = useRef(false);
  const blockedRef = useRef(0);

  // Load (with migrations from older versions)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = { ...INITIAL, ...JSON.parse(raw) };
        if (d.profile && !d.profile.conditioning) {
          const map = { E: "Beginner", D: "Casual", C: "Casual", B: "Athletic" };
          d.profile = { ...d.profile, conditioning: map[d.profile.rank] || "Beginner" };
          delete d.profile.rank;
        }
        if (d.profile && !Array.isArray(d.profile.injuries)) d.profile = { ...d.profile, injuries: [] };
        if (d.stats && d.stats.Endurance !== undefined) {
          d.stats = {
            Strength: d.stats.Strength || 10,
            Vitality: d.stats.Vitality || 10,
            Agility: d.stats.Agility || 10,
            Intelligence: 10,
            Sense: d.stats.Endurance || 10,
          };
        }
        if (d.profile && !d.analysisAt) d.analysisAt = Date.now();
        setS(d);
      }
    } catch (e) {}
    setReady(true);
  }, []);

  // Auto-save
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }, [s, ready]);

  // Clock
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Unlock audio on the first tap
  useEffect(() => {
    const unlock = () => initAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  // New day: clear old quest, trigger penalty if yesterday's quest was not cleared
  useEffect(() => {
    if (!ready || !s.profile) return;
    const t = todayKey();
    if (s.checkedDate === t) return;
    setS((p) => ({
      ...p,
      checkedDate: t,
      quest: p.quest && p.quest.date !== t ? null : p.quest,
      penalty: p.penalty || (p.checkedDate !== null && p.lastDone !== p.checkedDate),
    }));
  }, [now, ready, s.profile, s.checkedDate]);

  // Right after launch / on a new training day: open the muscle selector once
  useEffect(() => {
    if (!ready || !s.profile || focusOpen) return;
    const t = todayKey();
    if (s.checkedDate === t && !s.quest && s.focusPromptDate !== t) {
      setFocusOpen(true);
      setTab("quests");
    }
  }, [ready, s.profile, s.checkedDate, s.quest, s.focusPromptDate, focusOpen]);

  // Weekly automatic physique analysis (never right after a single workout)
  useEffect(() => {
    if (!ready || !s.profile || !s.analysisAt) return;
    if (analyzingRef.current || Date.now() < blockedRef.current) return;
    if (analysisState(s, Date.now()).autoDue) runAnalysis(false);
  }, [ready, s.profile, s.analysisAt, s.log, todayKey()]);

  // Old saves had no age: ask for it
  useEffect(() => {
    if (ready && s.profile && !s.profile.age) {
      notify("PLAYER DATA INCOMPLETE: REGISTER YOUR AGE IN THE SYSTEM TAB.", "warn");
    }
  }, [ready]);

  // Notification banner timer
  const headId = queue.length ? queue[0].id : null;
  useEffect(() => {
    if (!headId) return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), 2400);
    return () => clearTimeout(t);
  }, [headId]);

  function notify(text, kind = "info") {
    if (s.sound) sfx(kind === "level" ? "level" : kind === "warn" ? "warn" : "notify");
    setQueue((q) => [...q, { id: Math.random().toString(36).slice(2), text, kind }]);
  }

  // The System analyses the training log and decides muscle color tiers
  async function runAnalysis(manual) {
    if (analyzingRef.current || !s.profile) return;
    analyzingRef.current = true;
    setAnalyzing(true);
    const nowMs = Date.now();
    const prof = s.profile;
    const muscles = {};
    BODY_GROUPS.forEach((g) => {
      muscles[g] = { tier: (s.body[g] && s.body[g].tier) || 0, ...muscleStats(s.log, s.totals, g, nowMs) };
    });
    try {
      const r = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: { ...prof, level: s.level }, muscles }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "ANALYSIS ERROR.");
      const nextBody = {};
      const ups = [];
      BODY_GROUPS.forEach((g) => {
        const m = j.muscles[g] || {};
        const old = (s.body[g] && s.body[g].tier) || 0;
        const t = typeof m.tier === "number" ? m.tier : old;
        nextBody[g] = { tier: t, verdict: m.verdict || "" };
        if (t > old) ups.push([g, t]);
      });
      setS((prev) => ({ ...prev, body: nextBody, analysisAt: nowMs, analysisSummary: j.summary || "" }));
      if (ups.length) {
        ups.slice(0, 3).forEach(([g, t]) =>
          notify(`MUSCLE EVOLVED: ${GROUP_LABEL[g]} → ${TIERS[t].name}`, "level")
        );
      } else {
        notify("PHYSIQUE ANALYSIS COMPLETE. NO EVOLUTION YET. KEEP TRAINING.");
      }
    } catch (e) {
      blockedRef.current = Date.now() + 10 * 60000;
      if (manual) notify("ANALYSIS FAILED. TRY AGAIN LATER.", "warn");
    }
    analyzingRef.current = false;
    setAnalyzing(false);
  }

  if (!ready) return <div className="loading">SYSTEM LOADING...</div>;

  if (!s.profile) {
    return (
      <>
        <Mana />
        <Awakening
          onDone={(profile) => {
            setS({ ...INITIAL, profile, checkedDate: todayKey(), analysisAt: Date.now(), sound: s.sound });
            notify("PLAYER REGISTRATION COMPLETE. WELCOME, HUNTER.", "level");
          }}
        />
      </>
    );
  }

  const p = s.profile;
  const injuries = p.injuries || [];
  const bmi = calcBMI(p.weight, p.height);
  const cat = bmiCategory(bmi);
  const rank = rankForLevel(s.level);
  const ri = rankIndex(s.level);
  const nr = nextRank(s.level);
  const need = xpNeeded(s.level);
  const pct = Math.min(100, Math.round((s.xp / need) * 100));
  const doneToday = s.lastDone === todayKey();
  const items = s.quest ? s.quest.items : [];
  const doneCount = items.filter((i) => i.done).length;
  const fatigue = Math.min(100, doneCount * 12);
  const note = queue.length ? queue[0] : null;
  const payload = { ...p, injuries, bmi, level: s.level, hunterRank: rank };

  async function callQuest(body) {
    const r = await fetch("/api/quest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "SYSTEM ERROR.");
    return j;
  }

  async function generate(targets) {
    setLoading(true);
    setMsg("");
    try {
      const j = await callQuest({ mode: "generate", profile: payload, banned: s.banned, targetMuscles: targets });
      setS((prev) => ({
        ...prev,
        quest: {
          date: todayKey(),
          source: j.source,
          items: j.exercises.map((e) => ({ ...e, done: false, setsDone: 0 })),
        },
      }));
      notify("DAILY QUEST HAS ARRIVED.");
    } catch (e) {
      setMsg(e.message);
    }
    setLoading(false);
  }

  // Switch focus on the fly: completed exercises stay, the rest are re-planned
  async function regenerateFocus(targets) {
    setLoading(true);
    setMsg("");
    try {
      const j = await callQuest({ mode: "generate", profile: payload, banned: s.banned, targetMuscles: targets });
      const keep = items.filter((i) => i.done);
      const keepNames = new Set(keep.map((k) => k.name));
      const fresh = j.exercises
        .filter((e) => !keepNames.has(e.name))
        .slice(0, Math.max(0, j.exercises.length - keep.length))
        .map((e) => ({ ...e, done: false, setsDone: 0 }));
      const all = [...keep, ...fresh];
      setS((prev) => ({
        ...prev,
        lastDone: all.length && all.every((i) => i.done) ? todayKey() : prev.lastDone,
        quest: { ...prev.quest, source: j.source, items: all },
      }));
      notify(`TARGET FOCUS UPDATED: ${focusLabel(targets)}`);
    } catch (e) {
      setMsg(e.message);
    }
    setLoading(false);
  }

  function confirmFocus(targets) {
    setFocusOpen(false);
    setTab("quests");
    setS((prev) => ({ ...prev, targets, focusPromptDate: todayKey() }));
    if (!s.quest) generate(targets);
    else regenerateFocus(targets);
  }

  function closeFocus() {
    setFocusOpen(false);
    setS((prev) => ({ ...prev, focusPromptDate: todayKey() }));
  }

  // Replace one quest exercise (Swap button, banned manager, injuries)
  async function replaceItem(target, why, banned, opts = {}) {
    setLoading(true);
    setMsg("");
    const names = opts.exclude || items.map((i) => i.name);
    try {
      const j = await callQuest({
        mode: "replace",
        profile: opts.profile || payload,
        banned,
        exclude: names,
        target,
        reason: why,
        targetMuscles: s.targets,
      });
      setS((prev) => ({
        ...prev,
        banned,
        quest: {
          ...prev.quest,
          items: prev.quest.items.map((i) => (i.id === target.id ? { ...j.exercise, done: false, setsDone: 0 } : i)),
        },
      }));
      notify(`EXERCISE REPLACED: ${j.exercise.name}`);
      setLoading(false);
      return j.exercise.name;
    } catch (e) {
      setS((prev) => ({ ...prev, banned }));
      setMsg(e.message);
      notify("REPLACEMENT FAILED.", "warn");
      setLoading(false);
      return null;
    }
  }

  function openSwap(item) {
    setReason("Too hard");
    setAlsoBan(false);
    setSwap(item);
  }

  async function confirmSwap() {
    const target = swap;
    setSwap(null);
    const banned = alsoBan ? Array.from(new Set([...s.banned, target.name])) : s.banned;
    await replaceItem(target, reason, banned);
  }

  async function toggleBan(name) {
    if (s.banned.includes(name)) {
      setS((prev) => ({ ...prev, banned: prev.banned.filter((x) => x !== name) }));
      notify(`RESTRICTION LIFTED: ${name}`);
      return;
    }
    const banned = [...s.banned, name];
    setS((prev) => ({ ...prev, banned }));
    notify(`RESTRICTION REGISTERED: ${name}`, "warn");
    const match = items.find((i) => i.name === name && !i.done);
    if (match) await replaceItem(match, "Restricted exercise", banned);
  }

  async function toggleInjury(area) {
    const has = injuries.includes(area);
    const next = has ? injuries.filter((x) => x !== area) : [...injuries, area];
    setS((prev) => ({ ...prev, profile: { ...prev.profile, injuries: next } }));
    if (has) {
      notify(`INJURY CLEARED: ${area.toUpperCase()}`);
      return;
    }
    notify(`ACTIVE INJURY REGISTERED: ${area.toUpperCase()}`, "warn");
    const blocked = new Set(injuryBlocked(p.env, next));
    let names = items.map((i) => i.name);
    for (const it of items) {
      if (it.done || !blocked.has(it.name)) continue;
      const nn = await replaceItem(it, "Active injury: " + area, s.banned, {
        profile: { ...payload, injuries: next },
        exclude: names,
      });
      if (nn) names = [...names.filter((n) => n !== it.name), nn];
    }
  }

  function logSet(id) {
    const it = items.find((i) => i.id === id);
    if (!it || it.done) return;
    const n = (it.setsDone || 0) + 1;
    if (n < it.sets) {
      setS((prev) => ({
        ...prev,
        quest: { ...prev.quest, items: prev.quest.items.map((i) => (i.id === id ? { ...i, setsDone: n } : i)) },
      }));
      notify(`SET ${n} / ${it.sets} LOGGED: ${it.name}`);
      return;
    }
    complete(it);
  }

  function complete(it) {
    const oldLevel = s.level;
    const oldRank = rankForLevel(oldLevel);
    let level = s.level, xp = s.xp + it.xp, points = s.points;
    while (xp >= xpNeeded(level)) {
      xp -= xpNeeded(level);
      level += 1;
      points += 3;
    }
    const newItems = items.map((i) => (i.id === it.id ? { ...i, done: true, setsDone: i.sets } : i));
    const all = newItems.every((i) => i.done);
    const newRank = rankForLevel(level);
    const entry = { t: Date.now(), day: todayKey(), group: it.muscle, name: it.name, sets: it.sets, reps: it.reps };
    setS((prev) => {
      let log = prev.log || [];
      let totals = prev.totals || {};
      if (BODY_GROUPS.includes(entry.group)) {
        const had = log.some((x) => x.day === entry.day && x.group === entry.group);
        const tot = totals[entry.group] || { sets: 0, sessions: 0 };
        totals = { ...totals, [entry.group]: { sets: tot.sets + entry.sets, sessions: tot.sessions + (had ? 0 : 1) } };
        log = [...log, entry].slice(-600);
      }
      return {
        ...prev, level, xp, points, log, totals,
        lastDone: all ? todayKey() : prev.lastDone,
        quest: { ...prev.quest, items: newItems },
      };
    });
    notify(all ? "DAILY QUEST: PREPARATION TO BECOME STRONG - COMPLETED." : `OBJECTIVE CLEARED: +${it.xp} EXP`);
    if (level > oldLevel) notify(`LEVEL UP! LV ${oldLevel} → LV ${level} · +${(level - oldLevel) * 3} ABILITY POINTS`, "level");
    if (newRank !== oldRank) {
      setRankUp(newRank);
      if (s.sound) sfx("rank");
    }
  }

  function spend(stat) {
    setS((prev) =>
      prev.points > 0
        ? { ...prev, points: prev.points - 1, stats: { ...prev.stats, [stat]: prev.stats[stat] + 1 } }
        : prev
    );
  }

  function changeEnv(env) {
    if (env === p.env) return;
    setS((prev) => ({ ...prev, profile: { ...prev.profile, env }, quest: null, focusPromptDate: null }));
    notify(`ENVIRONMENT SWITCHED: ${env === "gym" ? "GYM" : "HOME"} MODE`);
  }

  function reset() {
    if (window.confirm("Erase ALL player data and re-awaken?")) {
      localStorage.removeItem(KEY);
      setS(INITIAL);
      setTab("status");
    }
  }

  // Avatar: pick photo -> center-crop -> resize 256x256 with Canvas -> save in localStorage
  function onAvatarFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const c = document.createElement("canvas");
        c.width = size;
        c.height = size;
        const ctx = c.getContext("2d");
        const m = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
        const url = c.toDataURL("image/jpeg", 0.85);
        setS((prev) => ({ ...prev, avatar: url }));
        notify("HUNTER AVATAR REGISTERED.");
      };
      img.onerror = () => notify("AVATAR REGISTRATION FAILED.", "warn");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  const remaining = msToMidnight(now);

  const TimerPanel = (
    <Win title="TIME REMAINING" red={!doneToday}>
      <div className={"timer " + (!doneToday ? "red" : "")}>{fmt(remaining)}</div>
      {doneToday ? (
        <div className="muted small" style={{ textAlign: "center", marginTop: 8 }}>
          DAILY QUEST CLEARED. PENALTY AVOIDED.
        </div>
      ) : (
        <div className="warn">WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN APPROPRIATE PENALTY</div>
      )}
    </Win>
  );

  return (
    <>
      <Mana />

      {note && (
        <div key={note.id} className={"notify " + (note.kind === "warn" ? "red" : "")}>
          <div className="win">
            <i className="cn tl" /><i className="cn tr" /><i className="cn bl" /><i className="cn br" />
            <div className="sysbar">
              <span className="bang">!</span>
              <span className="bartitle">SYSTEM NOTIFICATION</span>
            </div>
            <div className="body msg"><Typed text={note.text} speed={12} /></div>
          </div>
        </div>
      )}

      <div className="app">
        {s.penalty && (
          <Win title="PENALTY QUEST: SURVIVE" red>
            <div className="small" style={{ marginBottom: 8 }}>
              PENALTY ZONE ENTERED. YOU FAILED TO COMPLETE THE DAILY QUEST. COMPLETE ALL TASKS TO SURVIVE:
            </div>
            {penaltyItems(s.level).map((t) => (
              <div key={t} className="stat"><span>{t}</span></div>
            ))}
            <button
              className="btn red mt"
              onClick={() => {
                setS((prev) => ({ ...prev, penalty: false }));
                notify("PENALTY QUEST CLEARED. YOU SURVIVED.", "level");
              }}
            >
              Penalty Completed
            </button>
          </Win>
        )}

        {tab === "status" && (
          <div>
            <Win title="STATUS">
              <div className="row">
                <label className="hexwrap">
                  <input type="file" accept="image/*" hidden onChange={onAvatarFile} />
                  <div className="hex">
                    <div className="hexin" style={s.avatar ? { backgroundImage: `url(${s.avatar})` } : undefined}>
                      {!s.avatar && "+"}
                    </div>
                  </div>
                  <div className="hexbadge"><b>{rank}</b></div>
                </label>
                <div>
                  <div className="name">{p.name}</div>
                  <div className="lvl"><small>LEVEL</small>{s.level}</div>
                  <div className="muted tiny">TAP AVATAR TO CHANGE PHOTO</div>
                </div>
              </div>

              <div className="sgrid">
                <div className="sline">JOB <b>{JOBS[ri]}</b></div>
                <div className="sline">TITLE <b>{TITLES[ri]}</b></div>
                <div className="sline">RANK <b>{rank}</b></div>
                <div className="sline">AGE <b>{p.age || "?"}</b></div>
                <div className="sline">HP <b>{s.stats.Vitality * 10}</b></div>
                <div className="sline">MP <b>{s.stats.Intelligence * 10}</b></div>
                <div className="sline" style={{ gridColumn: "1 / -1" }}>FATIGUE <b>{fatigue}</b></div>
              </div>

              <div className="bar"><div className="fill" style={{ width: pct + "%" }} /></div>
              <div className="muted small" style={{ marginTop: 6 }}>EXP {s.xp} / {need}</div>
              <div className="ranks">
                {RANKS.map((r, i) => (
                  <span key={r} className={"rk " + (r === rank ? "on" : s.level >= RANK_LEVELS[i] ? "past" : "")}>
                    {r}
                    <small>LV {RANK_LEVELS[i]}+</small>
                  </span>
                ))}
              </div>
              {nr && <div className="muted small mt">NEXT PROMOTION: {nr.rank}-RANK AT LEVEL {nr.at}</div>}
            </Win>

            {TimerPanel}

            <Win title="ABILITIES" delay={60}>
              <div className="sgrid" style={{ marginTop: 0 }}>
                {STAT_ORDER.map(([k, abbr]) => (
                  <div key={k} className="sline st">
                    {abbr}
                    <b>{s.stats[k]}</b>
                    <button className="btn sm" disabled={s.points < 1} onClick={() => spend(k)}>+</button>
                  </div>
                ))}
              </div>
              <div className="xp mt">AVAILABLE ABILITY POINTS: {s.points}</div>
              <div className="muted small" style={{ marginTop: 4 }}>+3 ABILITY POINTS ARE GRANTED EVERY LEVEL UP.</div>
            </Win>

            <BodyPanel
              s={s}
              now={now}
              sel={selGroup}
              onSel={setSelGroup}
              onAnalyze={() => runAnalysis(true)}
              analyzing={analyzing}
            />

            <Win title="SYSTEM BODY SCAN REPORT" delay={120} className="scan">
              <div className="line"><span>SUBJECT</span><span className="val">{p.name} / {p.gender}</span></div>
              <div className="line"><span>AGE</span><span className="val">{p.age || "UNREGISTERED"}</span></div>
              <div className="line"><span>BMI</span><span className="val">{bmi}</span></div>
              <div className="line"><span>CLASSIFICATION</span><span className="val">{cat.label}</span></div>
              <div className="line"><span>BODY STATUS</span><span className="val">{cat.status}</span></div>
              <div className="line"><span>ENVIRONMENT MODE</span><span className="val">{p.env === "gym" ? "GYM" : "HOME"}</span></div>
              <div className="line"><span>CONDITIONING</span><span className="val">{p.conditioning}</span></div>
              <div className="line"><span>ACTIVE INJURIES</span><span className="val">{injuries.length ? injuries.join(", ").toUpperCase() : "NONE"}</span></div>
              <div className="line"><span>PRIMARY OBJECTIVE</span><span className="val">{p.goal}</span></div>
              <div className="line"><span>TRAINING FREQUENCY</span><span className="val">{p.days} DAYS / WEEK</span></div>
              <div className="line"><span>RECOMMENDED SPLIT</span><span className="val">{splitFor(p.days)}</span></div>
            </Win>
          </div>
        )}

        {tab === "quests" && (
          <div>
            {TimerPanel}
            {msg && <div className="err">{msg}</div>}

            <Win title="QUEST INFO" delay={60}>
              <div className="bigtitle">DAILY QUEST: PREPARATION TO BECOME STRONG</div>
              <button className="btn gold" disabled={loading} onClick={() => setFocusOpen(true)}>
                [ TARGET FOCUS: {focusLabel(s.targets)} ]
              </button>
              {!s.quest ? (
                <div className="mt">
                  <div className="muted small" style={{ marginBottom: 12 }}>
                    PLAYER, A DAILY QUEST IS WAITING. SYNCHRONIZE YOUR TARGET MUSCLES TO ACCEPT IT.
                  </div>
                  <button className="btn" disabled={loading} onClick={() => setFocusOpen(true)}>
                    {loading ? "THE SYSTEM IS COMPUTING..." : "Accept Quest"}
                  </button>
                </div>
              ) : (
                <div>
                  <div className="group">GOAL</div>
                  {items.map((it) => (
                    <div key={it.id} className="goal">
                      <span>{it.name}</span>
                      <span className="val">[{it.done ? it.sets : it.setsDone || 0}/{it.sets}]</span>
                    </div>
                  ))}
                  <div className="muted small mt">
                    OBJECTIVES CLEARED: {doneCount} / {items.length}
                    {s.quest.source && s.quest.source !== "gemini" ? " · BACKUP SYSTEM ONLINE" : ""}
                    {loading ? " · THE SYSTEM IS COMPUTING..." : ""}
                  </div>
                </div>
              )}
              <div className="warnline">WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN APPROPRIATE PENALTY.</div>
            </Win>

            {items.map((it, idx) => (
              <Win key={it.id} delay={idx * 70} className={"item " + (it.done ? "done" : "")}>
                <div className="between">
                  <span className="tag">{it.muscle}</span>
                  <span className="xp">+{it.xp} EXP</span>
                </div>
                <h3>{it.name}</h3>
                <div style={{ color: "#9fd8ff", margin: "2px 0 4px", fontWeight: 700 }}>
                  {it.sets} SETS x {it.reps} · [{it.done ? it.sets : it.setsDone || 0}/{it.sets}]
                </div>
                <div className="muted small">{it.tip}</div>
                <div className="grid2 mt">
                  <button className="btn sm" disabled={it.done || loading} onClick={() => logSet(it.id)}>
                    {it.done ? "Cleared ✓" : `Log Set ${(it.setsDone || 0) + 1}/${it.sets}`}
                  </button>
                  <button className="btn red sm" disabled={it.done || loading} onClick={() => openSwap(it)}>
                    Swap / Cannot Do
                  </button>
                </div>
              </Win>
            ))}

            {s.quest && (
              <Win title="RESTRICTED / BANNED EXERCISES MANAGER" delay={items.length * 70}>
                <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
              </Win>
            )}
          </div>
        )}

        {tab === "system" && (
          <div>
            {msg && <div className="err">{msg}</div>}
            <Win title="SYSTEM SETTINGS">
              <label className="lb" style={{ marginTop: 0 }}>Training Environment</label>
              <div className="seg">
                <button className={"opt " + (p.env === "home" ? "on" : "")} onClick={() => changeEnv("home")}>
                  Home Training (Bodyweight / Minimal Gear)
                </button>
                <button className={"opt " + (p.env === "gym" ? "on" : "")} onClick={() => changeEnv("gym")}>
                  Gym Training (Full Equipment)
                </button>
              </div>
              <label className="lb">System Sounds</label>
              <button className="btn" onClick={() => setS((prev) => ({ ...prev, sound: !prev.sound }))}>
                SOUND: {s.sound ? "ON" : "OFF"}
              </button>
            </Win>

            <Win title="PLAYER DATA" delay={40}>
              <PlayerDataForm
                profile={p}
                onSave={(vals) => {
                  setS((prev) => ({ ...prev, profile: { ...prev.profile, ...vals } }));
                  notify("PLAYER DATA UPDATED.");
                }}
              />
            </Win>

            <Win title="ACTIVE INJURIES" delay={80}>
              <div className="muted small" style={{ marginBottom: 10 }}>
                TAP AN INJURED AREA. RISKY MOVEMENTS ARE REMOVED FROM FUTURE QUESTS AND FROM TODAY'S QUEST.
              </div>
              <InjuryChips value={injuries} onToggle={toggleInjury} busy={loading} />
            </Win>

            <Win title="EXERCISE LIBRARY / RESTRICTIONS" delay={120}>
              <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
            </Win>

            <button className="btn red" onClick={reset}>Reset Player / Re-Awaken</button>
          </div>
        )}
      </div>

      {focusOpen && <FocusModal initial={s.targets} onConfirm={confirmFocus} onClose={closeFocus} />}

      {swap && (
        <div className="overlay">
          <Win title="EXERCISE REPLACEMENT REQUEST">
            <div className="sub">STATE YOUR REASON FOR: {swap.name}</div>
            <div className="seg">
              {REASONS.map((r) => (
                <button
                  key={r}
                  className={"opt " + (reason === r ? "on" : "")}
                  onClick={() => { setReason(r); setAlsoBan(r === "Joint pain" || r === "No equipment"); }}
                >
                  {r}
                </button>
              ))}
            </div>
            <label className="lb" style={{ display: "flex", gap: 8, alignItems: "center", textTransform: "none", letterSpacing: 0 }}>
              <input type="checkbox" checked={alsoBan} onChange={(e) => setAlsoBan(e.target.checked)} />
              Permanently add to my Restricted List
            </label>
            <div className="grid2 mt">
              <button className="btn ghost" onClick={() => setSwap(null)}>Cancel</button>
              <button className="btn" onClick={confirmSwap}>Replace</button>
            </div>
          </Win>
        </div>
      )}

      {rankUp && (
        <div className="rankup">
          <div className="rings"><i /><i /><i /></div>
          <div className="ru-inner">
            <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
            <div className="ru-title">RANK UP!</div>
            <div className="rankletter">{rankUp}</div>
            <div className="ru-sub">YOU HAVE BEEN PROMOTED TO {rankUp}-RANK HUNTER.</div>
            <button className="btn" onClick={() => setRankUp(null)}>Accept</button>
          </div>
        </div>
      )}

      <div className="tabs">
        {[["status", "STATUS"], ["quests", "QUESTS"], ["system", "SYSTEM"]].map(([k, label]) => (
          <button key={k} className={"tab " + (tab === k ? "on" : "")} onClick={() => { setTab(k); setMsg(""); }}>
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
