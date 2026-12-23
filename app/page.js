"use client";

import { useEffect, useRef, useState } from "react";
import {
  LIBRARY, MUSCLES, FOCUS_LIST, FULL, INJURY_LIST, injuryBlocked, fallbackQuest, fallbackReplacement,
} from "../lib/exercises";
import {
  RANKS, RANK_LEVELS, JOBS, rankIndex, calcBMI, bmiCategory, splitFor, rankForLevel, nextRank,
  xpNeeded, todayKey, msToMidnight, fmt, penaltyItems,
} from "../lib/game";
import { BODY_GROUPS, GROUP_LABEL, TIERS, OVER0, muscleStats, analysisState, localAnalysis } from "../lib/body";
import {
  DOW, WEEK_ORDER, defaultSchedule, scheduleOf, isTrainingDay, weekKey, computeStreak, missedTraining,
} from "../lib/schedule";
import { nutrition } from "../lib/nutrition";
import { titleName, unlockedIds, makeShadow, armyBonus, DUNGEONS } from "../lib/titles";
import { sfx, initAudio } from "../lib/sfx";
import { Win, Typed, Mana, MuscleIcon, Say, Boot } from "./components/ui";
import { BodyPanel } from "./components/Body";
import { ProgressTab } from "./components/Progress";
import { ArmyTab } from "./components/Army";

const KEY = "solo-leveling-system-v1";

const INITIAL = {
  profile: null, banned: [], level: 1, xp: 0, points: 0,
  stats: { Strength: 10, Vitality: 10, Agility: 10, Intelligence: 10, Sense: 10 },
  quest: null, penalty: false, checkedDate: null, lastDone: null, avatar: null, sound: true,
  targets: [FULL], focusPromptDate: null,
  body: {}, log: [], totals: {}, analysisAt: null, analysisSummary: "", overload: {},
  doneDays: [], bestStreak: 0, shadowMark: 0, shadows: [],
  weights: [], prs: {}, prCount: 0,
  dungeon: null, dungeonClears: 0,
  title: "awakened", titlesSeen: ["awakened"],
};

const STAT_ORDER = [["Strength", "STR"], ["Vitality", "VIT"], ["Agility", "AGI"], ["Intelligence", "INT"], ["Sense", "SENSE"]];
const CONDITIONING = [
  ["Beginner", "Beginner", "Little or no training experience"],
  ["Casual", "Casual", "Occasionally active"],
  ["Athletic", "Athletic", "Trains regularly"],
];
const GOALS = ["Fat Loss", "Muscle Gain", "Endurance/Stamina"];
const REASONS = ["Too hard", "Joint pain", "No equipment", "Just don't want it"];

// E silver, D green, C blue, B purple, A gold, S crimson
const RANK_COLORS = ["#c9d6e8", "#4ade80", "#38bdf8", "#a855f7", "#fbbf24", "#ff4d6d"];

const TAB_ICONS = {
  status: (<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-5 4-8 8-8s8 3 8 8" /></>),
  quests: (<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M12 8v5M12 16.5v.5" /></>),
  progress: <path d="M5 20V11M10 20V4M15 20v-7M20 20V8" />,
  army: <path d="M4 19l2-11 4 4 2-7 2 7 4-4 2 11z" />,
  system: (<><circle cx="12" cy="12" r="3" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" /></>),
};

function licenseId(name) {
  let h = 7;
  for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 99999;
  return String(h).padStart(5, "0");
}

/* ---------- helpers ---------- */
function migrate(raw) {
  const d = { ...INITIAL, ...raw };
  if (d.profile) {
    if (!d.profile.conditioning) {
      const map = { E: "Beginner", D: "Casual", C: "Casual", B: "Athletic" };
      d.profile = { ...d.profile, conditioning: map[d.profile.rank] || "Beginner" };
      delete d.profile.rank;
    }
    if (!Array.isArray(d.profile.injuries)) d.profile = { ...d.profile, injuries: [] };
    if (!Array.isArray(d.profile.schedule) || !d.profile.schedule.length)
      d.profile = { ...d.profile, schedule: defaultSchedule(d.profile.days) };
    if (!d.analysisAt) d.analysisAt = Date.now();
    if (d.lastDone && !d.doneDays.includes(d.lastDone)) d.doneDays = [...d.doneDays, d.lastDone];
    if (!d.weights.length) d.weights = [{ day: todayKey(), kg: d.profile.weight }];
  }
  if (d.stats && d.stats.Endurance !== undefined) {
    d.stats = {
      Strength: d.stats.Strength || 10, Vitality: d.stats.Vitality || 10, Agility: d.stats.Agility || 10,
      Intelligence: 10, Sense: d.stats.Endurance || 10,
    };
  }
  return d;
}

function focusLabel(targets) {
  if (!targets || !targets.length || targets[0] === FULL) return "FULL BODY";
  return targets.map((t) => (FOCUS_LIST.find((f) => f.id === t) || { label: t }).label.toUpperCase()).join(" + ");
}

function timedSeconds(it) {
  const m = String(it.reps).match(/^(\d+)\s*(sec|min)/i);
  if (!m) return 0;
  return /min/i.test(m[2]) ? Number(m[1]) * 60 : Number(m[1]);
}
const secLabel = (n) => (n % 60 === 0 ? `${n / 60} MIN` : `${n}S`);

function restSeconds(it, profile) {
  const base = { Chest: 90, Back: 90, Legs: 90, Shoulders: 60, Arms: 60, Core: 45, Cardio: 30 }[it.muscle] || 60;
  const mult = profile.conditioning === "Beginner" ? 0.8 : profile.conditioning === "Athletic" ? 1.1 : 1;
  return Math.round((base * mult) / 5) * 5;
}

function boost(it) {
  const m = String(it.reps).match(/^(\d+)\s*(.*)$/);
  let reps = it.reps;
  if (m) {
    const n = Math.round(Number(m[1]) * 1.25);
    reps = m[2] ? `${n} ${m[2]}` : String(n);
  }
  return { ...it, sets: Math.min(6, it.sets + 1), reps, xp: 60 };
}

function localQuest(body) {
  const pr = body.profile;
  if (body.mode === "generate") {
    const targets = body.targetMuscles && body.targetMuscles.length ? body.targetMuscles : [FULL];
    const exercises = fallbackQuest(pr, body.banned, targets);
    if (exercises.length < 4) throw new Error("TOO MANY EXERCISES ARE RESTRICTED. LIFT SOME RESTRICTIONS OR INJURIES.");
    return { exercises, source: "offline" };
  }
  const exercise = fallbackReplacement(pr, body.banned, body.exclude, body.target);
  if (!exercise) throw new Error("NO REPLACEMENT AVAILABLE FOR THIS MUSCLE GROUP. LIFT A RESTRICTION.");
  return { exercise, source: "offline" };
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
    : sel.length === 1 ? "SINGLE FOCUS: 4-5 EXERCISES HITTING EVERY ANGLE OF ONE MUSCLE."
    : sel.length === 2 ? "DUAL FOCUS: EXERCISES SPLIT EVENLY. HEAVY COMPOUNDS FIRST."
    : sel.length === 3 ? "TRIPLE FOCUS: 1-2 EXERCISES PER MUSCLE FOR FULL STIMULUS."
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
              <button key={f.id} type="button" disabled={locked} className={"mcard " + (on ? "on " : "") + (locked ? "lock" : "")} onClick={() => toggle(f.id)}>
                <MuscleIcon id={f.id} />
                <b>{f.label}</b>
                <small>{f.sub}</small>
              </button>
            );
          })}
          <button type="button" className={"mcard gold " + (full ? "on" : "")} onClick={() => toggle(FULL)}>
            <MuscleIcon id={FULL} />
            <span><b>FULL BODY</b><small style={{ display: "block" }}>MASTER OPTION</small></span>
          </button>
        </div>
        <div className={"counter " + (full ? "gold" : "")}>{full ? "SELECTED: FULL BODY" : `SELECTED: ${sel.length} / 3 MUSCLES`}</div>
        <div className="muted small" style={{ textAlign: "center", marginBottom: 12 }}>{hint}</div>
        <div className="grid2">
          <button className="btn ghost" onClick={onClose}>Later</button>
          <button className="btn" disabled={!sel.length} onClick={() => onConfirm(sel)}>Synchronize</button>
        </div>
      </Win>
    </div>
  );
}

function BanManager({ env, banned, onToggle, busy }) {
  return (
    <div>
      <div className="muted small" style={{ marginBottom: 8 }}>
        TAP AN EXERCISE TO RESTRICT IT. RESTRICTED EXERCISES (RED) WILL NEVER BE ASSIGNED, AND ANY MATCHING QUEST IS REPLACED INSTANTLY. LIBRARY: {env === "gym" ? "GYM" : "HOME"}.
      </div>
      <div className="scroll">
        {MUSCLES.map((m) => (
          <div key={m}>
            <div className="group">{m}</div>
            <div className="chips">
              {LIBRARY[env][m].map((name) => (
                <button key={name} type="button" disabled={busy} className={"chip " + (banned.includes(name) ? "ban" : "")} onClick={() => onToggle(name)}>{name}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function InjuryChips({ value, onToggle, busy }) {
  return (
    <div className="chips">
      {INJURY_LIST.map((a) => (
        <button key={a} type="button" disabled={busy} className={"chip " + (value.includes(a) ? "warn" : "")} onClick={() => onToggle(a)}>
          {value.includes(a) ? "⚠ " : ""}{a}
        </button>
      ))}
    </div>
  );
}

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
        <div><label className="lb" style={{ marginTop: 0 }}>Age</label><input className="input" type="number" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} /></div>
        <div><label className="lb" style={{ marginTop: 0 }}>Weight kg</label><input className="input" type="number" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} /></div>
        <div><label className="lb" style={{ marginTop: 0 }}>Height cm</label><input className="input" type="number" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} /></div>
      </div>
      <button className="btn mt" onClick={save}>Register Changes</button>
    </div>
  );
}

/* ---------- Player registration ---------- */
function Awakening({ onDone }) {
  const [stage, setStage] = useState("offer");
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
      name: f.name.trim(), age: Number(f.age), gender: f.gender, weight: Number(f.weight), height: Number(f.height),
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
            <div><label className="lb" style={{ marginTop: 0 }}>Weight (kg)</label><input className="input" type="number" inputMode="decimal" value={f.weight} onChange={(e) => set("weight", e.target.value)} /></div>
            <div><label className="lb" style={{ marginTop: 0 }}>Height (cm)</label><input className="input" type="number" inputMode="decimal" value={f.height} onChange={(e) => set("height", e.target.value)} /></div>
          </div>
        )}
        {step === 2 && (
          <div>
            <label className="lb" style={{ marginTop: 0 }}>Training Environment</label>
            <div className="seg">
              <button className={"opt " + (f.env === "home" ? "on" : "")} onClick={() => set("env", "home")}>Home Training (Bodyweight / Minimal Gear)</button>
              <button className={"opt " + (f.env === "gym" ? "on" : "")} onClick={() => set("env", "gym")}>Gym Training (Full Equipment)</button>
            </div>
            <label className="lb">Starting Conditioning</label>
            <div className="seg">
              {CONDITIONING.map(([k, label, hint]) => (
                <button key={k} className={"opt " + (f.conditioning === k ? "on" : "")} onClick={() => set("conditioning", k)}>{label}<small>{hint}</small></button>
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
            <div className="muted small mt">YOU CAN CHOOSE YOUR EXACT WEEKDAYS LATER IN THE SYSTEM TAB.</div>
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
          {step < 4 ? <button className="btn" onClick={next}>Next</button> : <button className="btn" onClick={finish}>Complete Registration</button>}
        </div>
      </Win>
    </div>
  );
}

/* ---------- Main app ---------- */
export default function Home() {
  const [s, setS] = useState(INITIAL);
  const [ready, setReady] = useState(false);
  const [booted, setBooted] = useState(false);
  const [shake, setShake] = useState(false);
  const [tab, setTab] = useState("status");
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [swap, setSwap] = useState(null);
  const [reason, setReason] = useState("Too hard");
  const [alsoBan, setAlsoBan] = useState(false);
  const [queue, setQueue] = useState([]);
  const [rankUp, setRankUp] = useState(null);
  const [arise, setArise] = useState(null);
  const [focusOpen, setFocusOpen] = useState(false);
  const [selGroup, setSelGroup] = useState("Chest");
  const [analyzing, setAnalyzing] = useState(false);
  const [timer, setTimer] = useState(null);
  const analyzingRef = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setS(migrate(JSON.parse(raw)));
    } catch (e) {}
    setReady(true);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }, [s, ready]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const unlock = () => initAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  // New day: clear old quest, penalty only for missed SCHEDULED training days, weekly dungeon expiry
  useEffect(() => {
    if (!ready || !s.profile) return;
    const t = todayKey();
    if (s.checkedDate === t) return;
    setS((p) => ({
      ...p,
      checkedDate: t,
      quest: p.quest && p.quest.date !== t ? null : p.quest,
      dungeon: p.dungeon && p.dungeon.week !== weekKey(t) ? null : p.dungeon,
      penalty: p.penalty || (p.checkedDate !== null && missedTraining(p.profile, p.doneDays, p.checkedDate, t)),
    }));
  }, [now, ready, s.profile, s.checkedDate]);

  // Muscle selector opens once on each TRAINING day
  useEffect(() => {
    if (!ready || !booted || !s.profile || focusOpen) return;
    const t = todayKey();
    if (s.checkedDate === t && !s.quest && s.focusPromptDate !== t && isTrainingDay(s.profile, t)) {
      setFocusOpen(true);
      setTab("quests");
    }
  }, [ready, booted, s.profile, s.checkedDate, s.quest, s.focusPromptDate, focusOpen]);

  useEffect(() => {
    if (!ready || !s.profile || !s.analysisAt || analyzingRef.current) return;
    if (analysisState(s, Date.now()).autoDue) runAnalysis(false);
  }, [ready, s.profile, s.analysisAt, s.log, todayKey()]);

  useEffect(() => {
    if (!ready || !s.profile) return;
    const ids = unlockedIds(titleCtx(s));
    const fresh = ids.filter((i) => !s.titlesSeen.includes(i));
    if (!fresh.length) return;
    setS((p) => ({ ...p, titlesSeen: [...p.titlesSeen, ...fresh] }));
    fresh.slice(0, 3).forEach((id) => notify(`TITLE ACQUIRED: ${titleName(id).toUpperCase()}`, "level"));
  }, [ready, s.level, s.bestStreak, s.dungeonClears, s.shadows, s.prCount, s.body]);

  useEffect(() => {
    if (!timer || now < timer.endsAt) return;
    const t = timer;
    setTimer(null);
    if (t.kind === "hold") logSet(t.itemId, t.src);
    else {
      notify("REST COMPLETE. BEGIN THE NEXT SET.");
      if (s.sound) sfx("rest");
    }
  }, [now, timer]);

  useEffect(() => {
    if (ready && s.profile && !s.profile.age) notify("PLAYER DATA INCOMPLETE: REGISTER YOUR AGE IN THE SYSTEM TAB.", "warn");
  }, [ready]);

  const headId = queue.length ? queue[0].id : null;
  useEffect(() => {
    if (!headId) return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), 2400);
    return () => clearTimeout(t);
  }, [headId]);

  function titleCtx(st) {
    return {
      best: st.bestStreak, ri: rankIndex(st.level), clears: st.dungeonClears, shadows: st.shadows.length,
      prs: st.prCount, elite: BODY_GROUPS.some((g) => st.body[g] && st.body[g].tier >= 4),
    };
  }

  function notify(text, kind = "info") {
    if (s.sound) sfx(kind === "level" ? "level" : kind === "warn" ? "warn" : "notify");
    setQueue((q) => [...q, { id: Math.random().toString(36).slice(2), text, kind }]);
  }

  function hit() {
    setShake(true);
    setTimeout(() => setShake(false), 500);
  }

  async function runAnalysis(manual) {
    if (analyzingRef.current || !s.profile) return;
    analyzingRef.current = true;
    setAnalyzing(true);
    const nowMs = Date.now();
    const muscles = {};
    BODY_GROUPS.forEach((g) => {
      muscles[g] = { tier: (s.body[g] && s.body[g].tier) || 0, overload: s.overload[g] || OVER0, ...muscleStats(s.log, s.totals, g, nowMs) };
    });
    let j;
    try {
      const r = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: { ...s.profile, level: s.level }, muscles }),
      });
      j = await r.json();
      if (!r.ok) throw new Error("x");
    } catch (e) {
      j = localAnalysis(muscles);
    }
    const nextBody = {};
    const nextOver = {};
    const ups = [];
    const loadUp = [];
    const loadDown = [];
    BODY_GROUPS.forEach((g) => {
      const m = j.muscles[g] || {};
      const old = (s.body[g] && s.body[g].tier) || 0;
      const t = typeof m.tier === "number" ? m.tier : old;
      nextBody[g] = { tier: t, verdict: m.verdict || "" };
      if (t > old) ups.push([g, t]);
      const oo = s.overload[g] || OVER0;
      const no = (j.overload && j.overload[g]) || oo;
      nextOver[g] = no;
      const delta = (no.sets - oo.sets) * 10 + (no.reps - oo.reps);
      if (delta > 0) loadUp.push(g);
      if (delta < 0) loadDown.push(g);
    });
    setS((prev) => ({ ...prev, body: nextBody, overload: nextOver, analysisAt: nowMs, analysisSummary: j.summary || "" }));
    ups.slice(0, 3).forEach(([g, t]) => notify(`MUSCLE EVOLVED: ${GROUP_LABEL[g]} → ${TIERS[t].name}`, "level"));
    loadUp.slice(0, 2).forEach((g) => notify(`TRAINING LOAD INCREASED: ${GROUP_LABEL[g]}`));
    loadDown.slice(0, 2).forEach((g) => notify(`TRAINING LOAD REDUCED: ${GROUP_LABEL[g]}`));
    if (!ups.length && !loadUp.length && !loadDown.length) notify("PHYSIQUE ANALYSIS COMPLETE. NO CHANGE YET. KEEP TRAINING.");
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
            const full = { ...profile, schedule: defaultSchedule(profile.days) };
            setS({
              ...INITIAL, profile: full, checkedDate: todayKey(), analysisAt: Date.now(),
              weights: [{ day: todayKey(), kg: profile.weight }], sound: s.sound,
            });
            setBooted(true);
            notify("PLAYER REGISTRATION COMPLETE. WELCOME, HUNTER.", "level");
          }}
        />
      </>
    );
  }

  if (!booted) {
    return (
      <>
        <Mana />
        <Boot
          name={s.profile.name}
          onDone={() => {
            setBooted(true);
            if (s.sound) sfx("boot");
          }}
        />
      </>
    );
  }

  const p = s.profile;
  const today = todayKey();
  const injuries = p.injuries || [];
  const schedule = scheduleOf(p);
  const train = isTrainingDay(p, today);
  const bmi = calcBMI(p.weight, p.height);
  const cat = bmiCategory(bmi);
  const rank = rankForLevel(s.level);
  const ri = rankIndex(s.level);
  const rc = RANK_COLORS[ri];
  const nr = nextRank(s.level);
  const need = xpNeeded(s.level);
  const pct = Math.min(100, Math.round((s.xp / need) * 100));
  const doneToday = s.lastDone === today;
  const items = s.quest ? s.quest.items : [];
  const dg = s.dungeon;
  const dItems = dg ? dg.items : [];
  const doneCount = items.filter((i) => i.done).length;
  const fatigue = Math.min(100, doneCount * 12);
  const streak = computeStreak(s.doneDays, p, today);
  const unlocked = unlockedIds(titleCtx(s));
  const nut = nutrition(p, bmi);
  const note = queue.length ? queue[0] : null;
  const payload = { ...p, injuries, bmi, level: s.level, hunterRank: rank, overload: s.overload };
  const allNames = () => [...items, ...dItems].map((i) => i.name);
  const undone = () => [...items.map((it) => ({ it, kind: "quest" })), ...dItems.map((it) => ({ it, kind: "dungeon" }))].filter((x) => !x.it.done);

  const sayText =
    tab === "status" ? `PLAYER ${p.name.toUpperCase()}. YOUR CURRENT STATUS IS DISPLAYED BELOW.`
    : tab === "quests"
      ? !train && !s.quest ? "TODAY IS A RECOVERY DAY. REST, PLAYER."
        : doneToday ? "DAILY QUEST COMPLETE. YOU HAVE GROWN STRONGER."
        : s.quest ? "THE DAILY QUEST HAS ARRIVED. COMPLETE ALL OBJECTIVES."
        : "A DAILY QUEST IS WAITING FOR YOU, PLAYER."
    : tab === "progress" ? "ANALYZING PLAYER GROWTH DATA..."
    : tab === "army" ? "YOUR SHADOWS AWAIT THEIR MONARCH."
    : "SYSTEM CONFIGURATION.";

  async function callQuest(body) {
    try {
      const r = await fetch("/api/quest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw Object.assign(new Error(j.error || "SYSTEM ERROR."), { server: true });
      return j;
    } catch (e) {
      if (e.server) throw e;
      return localQuest(body);
    }
  }

  async function generate(targets) {
    setLoading(true);
    setMsg("");
    try {
      const j = await callQuest({ mode: "generate", profile: payload, banned: s.banned, targetMuscles: targets });
      setS((prev) => ({
        ...prev,
        quest: { date: todayKey(), source: j.source, items: j.exercises.map((e) => ({ ...e, done: false, setsDone: 0 })) },
      }));
      notify("DAILY QUEST: PREPARATION TO BECOME STRONG HAS ARRIVED.");
    } catch (e) {
      setMsg(e.message);
    }
    setLoading(false);
  }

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

  async function enterDungeon() {
    setLoading(true);
    setMsg("");
    try {
      const j = await callQuest({ mode: "generate", profile: payload, banned: s.banned, targetMuscles: [FULL] });
      const d = DUNGEONS[ri];
      setS((prev) => ({
        ...prev,
        dungeon: {
          week: weekKey(todayKey()), gate: d.gate, boss: d.boss, rank, cleared: false,
          items: j.exercises.slice(0, 4).map((e) => ({ ...boost(e), done: false, setsDone: 0 })),
        },
      }));
      notify(`${rank}-RANK GATE ENTERED: ${d.gate.toUpperCase()}`, "warn");
      hit();
    } catch (e) {
      setMsg(e.message);
    }
    setLoading(false);
  }

  function patchItem(kind, id, patch) {
    const key = kind === "dungeon" ? "dungeon" : "quest";
    setS((prev) =>
      prev[key] ? { ...prev, [key]: { ...prev[key], items: prev[key].items.map((i) => (i.id === id ? { ...i, ...patch } : i)) } } : prev
    );
  }

  function setFeedback(it, kind, fb) {
    patchItem(kind, it.id, { fb });
    setS((prev) => ({ ...prev, log: prev.log.map((e) => (e.id === it.id ? { ...e, fb } : e)) }));
  }

  async function replaceItem(target, why, banned, opts = {}) {
    const kind = opts.kind === "dungeon" ? "dungeon" : "quest";
    setLoading(true);
    setMsg("");
    try {
      const j = await callQuest({
        mode: "replace", profile: opts.profile || payload, banned,
        exclude: opts.exclude || allNames(), target, reason: why, targetMuscles: s.targets,
      });
      const ex = kind === "dungeon" ? boost(j.exercise) : j.exercise;
      setS((prev) => ({
        ...prev, banned,
        [kind]: { ...prev[kind], items: prev[kind].items.map((i) => (i.id === target.id ? { ...ex, done: false, setsDone: 0 } : i)) },
      }));
      notify(`EXERCISE REPLACED: ${ex.name}`);
      setLoading(false);
      return ex.name;
    } catch (e) {
      setS((prev) => ({ ...prev, banned }));
      setMsg(e.message);
      notify("REPLACEMENT FAILED.", "warn");
      setLoading(false);
      return null;
    }
  }

  function openSwap(item, kind) {
    setReason("Too hard");
    setAlsoBan(false);
    setSwap({ item, kind });
  }

  async function confirmSwap() {
    const { item, kind } = swap;
    setSwap(null);
    const banned = alsoBan ? Array.from(new Set([...s.banned, item.name])) : s.banned;
    await replaceItem(item, reason, banned, { kind });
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
    let names = allNames();
    for (const { it, kind } of undone().filter((x) => x.it.name === name)) {
      const nn = await replaceItem(it, "Restricted exercise", banned, { kind, exclude: names });
      if (nn) names = [...names.filter((n) => n !== it.name), nn];
    }
  }

  async function toggleInjury(area) {
    const has = injuries.includes(area);
    const next = has ? injuries.filter((x) => x !== area) : [...injuries, area];
    setS((prev) => ({ ...prev, profile: { ...prev.profile, injuries: next } }));
    if (has) { notify(`INJURY CLEARED: ${area.toUpperCase()}`); return; }
    notify(`ACTIVE INJURY REGISTERED: ${area.toUpperCase()}`, "warn");
    const blocked = new Set(injuryBlocked(p.env, next));
    let names = allNames();
    for (const { it, kind } of undone().filter((x) => blocked.has(x.it.name))) {
      const nn = await replaceItem(it, "Active injury: " + area, s.banned, { kind, profile: { ...payload, injuries: next }, exclude: names });
      if (nn) names = [...names.filter((n) => n !== it.name), nn];
    }
  }

  function startRest(it) {
    const secs = restSeconds(it, p);
    setTimer({ kind: "rest", total: secs, endsAt: Date.now() + secs * 1000, label: "REST BETWEEN SETS" });
  }

  function startHold(it, kind) {
    const secs = timedSeconds(it);
    const n = (it.setsDone || 0) + 1;
    setTimer({ kind: "hold", itemId: it.id, src: kind, total: secs, endsAt: Date.now() + secs * 1000, label: `${it.name} · SET ${n}/${it.sets}` });
    notify("TIMER STARTED. FOCUS, HUNTER.");
  }

  function logSet(id, kind = "quest") {
    const list = kind === "dungeon" ? dItems : items;
    const it = list.find((i) => i.id === id);
    if (!it || it.done) return;
    const n = (it.setsDone || 0) + 1;
    const others = list.filter((i) => !i.done && i.id !== id).length;
    if (n < it.sets) {
      patchItem(kind, id, { setsDone: n });
      notify(`SET ${n} / ${it.sets} LOGGED: ${it.name}`);
      startRest(it);
      return;
    }
    complete(it, kind);
    if (others > 0) startRest(it);
  }

  function complete(it, kind) {
    const key = kind === "dungeon" ? "dungeon" : "quest";
    const list = s[key] ? s[key].items : [];
    const newList = list.map((i) => (i.id === it.id ? { ...i, done: true, setsDone: i.sets } : i));
    const all = newList.every((i) => i.done);
    const day = todayKey();
    const gain = Math.round(it.xp * (1 + armyBonus(s.shadows.length)));
    const bonus = kind === "dungeon" && all ? 150 + ri * 50 : 0;
    const oldLevel = s.level;
    const oldRank = rankForLevel(oldLevel);
    let level = s.level, xp = s.xp + gain + bonus, points = s.points;
    while (xp >= xpNeeded(level)) { xp -= xpNeeded(level); level += 1; points += 3; }
    const newRank = rankForLevel(level);

    let log = s.log, totals = s.totals;
    if (BODY_GROUPS.includes(it.muscle)) {
      const had = log.some((x) => x.day === day && x.group === it.muscle);
      const tot = totals[it.muscle] || { sets: 0, sessions: 0 };
      totals = { ...totals, [it.muscle]: { sets: tot.sets + it.sets, sessions: tot.sessions + (had ? 0 : 1) } };
      log = [...log, { id: it.id, t: Date.now(), day, group: it.muscle, name: it.name, sets: it.sets, reps: it.reps }].slice(-600);
    }

    const kg = Number(it.kg) || 0;
    const vol = it.sets * (parseInt(it.reps) || 0);
    const prev = s.prs[it.name];
    let prs = s.prs, prCount = s.prCount, newPR = false;
    if (!prev || kg > (prev.kg || 0) || (kg === (prev.kg || 0) && vol > prev.vol)) {
      prs = { ...prs, [it.name]: { kg, vol, day } };
      if (prev) { prCount += 1; newPR = true; }
    }

    let extra = {};
    let shadow = null;
    if (kind === "quest" && all) {
      const doneDays = s.doneDays.includes(day) ? s.doneDays : [...s.doneDays, day].slice(-500);
      const st = computeStreak(doneDays, p, day);
      let mark = s.shadowMark;
      if (st < mark) mark = 0;
      if (st > 0 && st % 7 === 0 && st > mark) { shadow = makeShadow(s.shadows.length + 1, day); mark = st; }
      extra = { doneDays, bestStreak: Math.max(s.bestStreak, st), shadowMark: mark, shadows: shadow ? [...s.shadows, shadow] : s.shadows, lastDone: day };
    }
    if (kind === "dungeon" && all) extra = { dungeonClears: s.dungeonClears + 1 };

    setS((prevS) => ({
      ...prevS, level, xp, points, log, totals, prs, prCount, ...extra,
      [key]: { ...prevS[key], items: newList, ...(kind === "dungeon" && all ? { cleared: true } : {}) },
    }));

    notify(
      kind === "dungeon"
        ? all ? "DUNGEON CLEARED! THE BOSS HAS BEEN DEFEATED." : `FLOOR OBJECTIVE CLEARED: +${gain} EXP`
        : all ? "DAILY QUEST: PREPARATION TO BECOME STRONG HAS BEEN COMPLETED." : `OBJECTIVE CLEARED: +${gain} EXP`
    );
    if (kind === "quest" && all) notify("YOU HAVE RECEIVED A REWARD.");
    if (bonus) notify(`DUNGEON REWARD: +${bonus} EXP`, "level");
    if (newPR) { notify(`NEW PERSONAL RECORD: ${it.name}`, "level"); if (s.sound) sfx("pr"); }
    if (level > oldLevel) { notify(`LEVEL UP! LV ${oldLevel} → LV ${level} · +${(level - oldLevel) * 3} ABILITY POINTS`, "level"); hit(); }
    if (newRank !== oldRank) { setRankUp(newRank); if (s.sound) sfx("rank"); hit(); }
    if (shadow) { setArise(shadow); if (s.sound) sfx("arise"); }
  }

  function spend(stat) {
    setS((prev) => (prev.points > 0 ? { ...prev, points: prev.points - 1, stats: { ...prev.stats, [stat]: prev.stats[stat] + 1 } } : prev));
  }

  function changeEnv(env) {
    if (env === p.env) return;
    setS((prev) => ({ ...prev, profile: { ...prev.profile, env }, quest: null, dungeon: null, focusPromptDate: null }));
    notify(`ENVIRONMENT SWITCHED: ${env === "gym" ? "GYM" : "HOME"} MODE`);
  }

  function toggleDay(d) {
    const has = schedule.includes(d);
    const next = (has ? schedule.filter((x) => x !== d) : [...schedule, d]).sort((a, b) => a - b);
    if (next.length < 2 || next.length > 6) { notify("SCHEDULE MUST HAVE 2 TO 6 TRAINING DAYS.", "warn"); return; }
    setS((prev) => ({ ...prev, profile: { ...prev.profile, schedule: next, days: next.length } }));
    notify(`TRAINING SCHEDULE UPDATED: ${next.length} DAYS / WEEK`);
  }

  function logWeight(v) {
    const w = Number(v);
    if (!(w >= 30 && w <= 300)) { notify("WEIGHT INVALID. ENTER 30 - 300 KG.", "warn"); return false; }
    setS((prev) => ({
      ...prev,
      weights: [...prev.weights.filter((x) => x.day !== todayKey()), { day: todayKey(), kg: w }].slice(-120),
      profile: { ...prev.profile, weight: w },
    }));
    notify(`WEIGH-IN RECORDED: ${w} KG`);
    return true;
  }

  function exportSave() {
    const blob = new Blob([JSON.stringify({ app: "solo-leveling-system", version: 3, exportedAt: new Date().toISOString(), data: s })], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `solo-leveling-save-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("SAVE DATA EXPORTED.");
  }

  function importSave(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const j = JSON.parse(rd.result);
        if (j.app !== "solo-leveling-system" || !j.data || !j.data.profile) throw new Error("bad");
        if (!window.confirm("Replace ALL current progress with this save file?")) return;
        setS(migrate(j.data));
        notify("SAVE DATA IMPORTED. WELCOME BACK, HUNTER.", "level");
      } catch (err) {
        notify("IMPORT FAILED. INVALID SAVE FILE.", "warn");
      }
    };
    rd.readAsText(file);
  }

  function reset() {
    if (window.confirm("Erase ALL player data and re-awaken?")) {
      localStorage.removeItem(KEY);
      setS(INITIAL);
      setBooted(false);
      setTab("status");
    }
  }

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
        setS((prev) => ({ ...prev, avatar: c.toDataURL("image/jpeg", 0.85) }));
        notify("HUNTER AVATAR REGISTERED.");
      };
      img.onerror = () => notify("AVATAR REGISTRATION FAILED.", "warn");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  const remaining = msToMidnight(now);
  const dayWarn = train && !doneToday;

  const TimerPanel = (
    <Win title={train ? "TIME REMAINING" : "RECOVERY DAY"} red={dayWarn}>
      <div className={"timer " + (dayWarn ? "red" : "")}>{fmt(remaining)}</div>
      {!train ? (
        <div className="muted small" style={{ textAlign: "center", marginTop: 8 }}>SCHEDULED REST DAY. NO PENALTY WILL BE ISSUED. MUSCLES GROW DURING RECOVERY.</div>
      ) : doneToday ? (
        <div className="muted small" style={{ textAlign: "center", marginTop: 8 }}>DAILY QUEST CLEARED. PENALTY AVOIDED.</div>
      ) : (
        <div className="warn">WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN APPROPRIATE PENALTY</div>
      )}
    </Win>
  );

  function renderCard(it, idx, kind) {
    const secs = timedSeconds(it);
    const n = it.setsDone || 0;
    const active = timer && timer.itemId === it.id;
    return (
      <Win key={kind + it.id} delay={idx * 70} className={"item " + (it.done ? "done" : "")}>
        <div className="between"><span className="tag">{it.muscle}</span><span className="xp">+{it.xp} EXP</span></div>
        <h3>{it.name}</h3>
        <div style={{ color: "#9fd8ff", margin: "2px 0 4px", fontWeight: 700 }}>
          {it.sets} SETS x {it.reps} · [{it.done ? it.sets : n}/{it.sets}]
        </div>
        <div className="muted small">{it.tip}</div>
        {it.done ? (
          <div className="fb">
            HOW WAS IT? (HELPS THE SYSTEM ADJUST YOUR TRAINING LOAD)
            <div className="chips">
              {["easy", "good", "hard"].map((f) => (
                <button key={f} className={"chip " + (it.fb === f ? "warn" : "")} onClick={() => setFeedback(it, kind, f)}>{f.toUpperCase()}</button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <div className="kg">
              <label>LOAD IN KG (OPTIONAL, TRACKS RECORDS)</label>
              <input className="input" type="number" inputMode="decimal" placeholder="0" value={it.kg || ""} onChange={(e) => patchItem(kind, it.id, { kg: e.target.value })} />
            </div>
            <div className="grid2 mt">
              <button className="btn sm" disabled={loading || active} onClick={() => (secs ? startHold(it, kind) : logSet(it.id, kind))}>
                {active ? "In progress..." : secs ? `Start ${secLabel(secs)} · Set ${n + 1}/${it.sets}` : `Log Set ${n + 1}/${it.sets}`}
              </button>
              <button className="btn red sm" disabled={loading} onClick={() => openSwap(it, kind)}>Swap / Cannot Do</button>
            </div>
          </div>
        )}
      </Win>
    );
  }

  const dgTotal = dItems.reduce((a, i) => a + i.sets, 0);
  const dgDone = dItems.reduce((a, i) => a + (i.done ? i.sets : i.setsDone || 0), 0);
  const left = timer ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : 0;

  return (
    <>
      <Mana />
      {s.penalty && <div className="alertfx" />}

      <div className="hud" style={{ "--rk": rc }}>
        <div className="hudrow">
          <span className="hudhex"><b>{rank}</b></span>
          <span className="hudname">{p.name}</span>
          <span className="hudlv">LV {s.level}</span>
        </div>
        <div className="hudbar"><div style={{ width: pct + "%" }} /></div>
      </div>

      {note && (
        <div key={note.id} className={"notify " + (note.kind === "warn" ? "red" : "")}>
          <div className="win">
            <i className="cn tl" /><i className="cn tr" /><i className="cn bl" /><i className="cn br" />
            <div className="sysbar"><span className="bang">!</span><span className="bartitle">SYSTEM NOTIFICATION</span></div>
            <div className="body msg"><Typed text={note.text} speed={12} /></div>
          </div>
        </div>
      )}

      <div className={"app " + (shake ? "shake" : "")} style={{ "--rk": rc }}>
        <Say text={sayText} />

        {s.penalty && (
          <Win title="PENALTY QUEST: SURVIVE" red>
            <div className="small" style={{ marginBottom: 8 }}>
              PLAYER, YOU HAVE FAILED TO COMPLETE THE DAILY QUEST. PENALTY ZONE ENTERED. COMPLETE ALL TASKS TO SURVIVE:
            </div>
            {penaltyItems(s.level).map((t) => (<div key={t} className="stat"><span>{t}</span></div>))}
            <button className="btn red mt" onClick={() => { setS((prev) => ({ ...prev, penalty: false })); notify("PENALTY QUEST CLEARED. YOU SURVIVED.", "level"); }}>
              Penalty Completed
            </button>
          </Win>
        )}

        {tab === "status" && (
          <div>
            <Win title="STATUS">
              <div className="license">
                <div className="lichead"><span>HUNTER ASSOCIATION</span><span>LICENSE</span></div>
                <div className="licbody">
                  <label className="hexwrap">
                    <input type="file" accept="image/*" hidden onChange={onAvatarFile} />
                    <div className="hex">
                      <div className="hexin" style={s.avatar ? { backgroundImage: `url(${s.avatar})` } : undefined}>{!s.avatar && "+"}</div>
                    </div>
                    <div className="hexbadge"><b>{rank}</b></div>
                  </label>
                  <div>
                    <div className="name">{p.name}</div>
                    <div className="lvl"><small>LEVEL</small>{s.level}</div>
                    <div className="muted tiny">TAP AVATAR TO CHANGE PHOTO</div>
                  </div>
                  <div className="rkbig">{rank}</div>
                </div>
                <div className="licfoot"><span>ID HA-{licenseId(p.name)}</span><span className="barcode" /></div>
              </div>

              <div className="sgrid">
                <div className="sline">JOB <b>{JOBS[ri]}</b></div>
                <div className="sline">TITLE <b>{titleName(s.title)}</b></div>
                <div className="sline">RANK <b>{rank}</b></div>
                <div className="sline">AGE <b>{p.age || "?"}</b></div>
                <div className="sline">HP <b>{s.stats.Vitality * 10}</b></div>
                <div className="sline">MP <b>{s.stats.Intelligence * 10}</b></div>
                <div className="sline">STREAK <b>{streak}</b></div>
                <div className="sline">SHADOWS <b>{s.shadows.length}</b></div>
                <div className="sline" style={{ gridColumn: "1 / -1" }}>FATIGUE <b>{fatigue}</b></div>
              </div>
              <div className="bar"><div className="fill" style={{ width: pct + "%" }} /></div>
              <div className="muted small" style={{ marginTop: 6 }}>EXP {s.xp} / {need}</div>
              <div className="ranks">
                {RANKS.map((r, i) => (
                  <span key={r} className={"rk " + (r === rank ? "on" : s.level >= RANK_LEVELS[i] ? "past" : "")} style={r === rank ? { "--rk": RANK_COLORS[i] } : undefined}>
                    {r}<small>LV {RANK_LEVELS[i]}+</small>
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
                    {abbr}<b>{s.stats[k]}</b>
                    <button className="btn sm" disabled={s.points < 1} onClick={() => spend(k)}>+</button>
                  </div>
                ))}
              </div>
              <div className="xp mt">AVAILABLE ABILITY POINTS: {s.points}</div>
              <div className="muted small" style={{ marginTop: 4 }}>+3 ABILITY POINTS ARE GRANTED EVERY LEVEL UP.</div>
            </Win>

            <BodyPanel s={s} now={now} sel={selGroup} onSel={setSelGroup} onAnalyze={() => runAnalysis(true)} analyzing={analyzing} />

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
              <div className="line"><span>TRAINING FREQUENCY</span><span className="val">{schedule.length} DAYS / WEEK</span></div>
              <div className="line"><span>RECOMMENDED SPLIT</span><span className="val">{splitFor(schedule.length)}</span></div>
            </Win>
          </div>
        )}

        {tab === "quests" && (
          <div>
            {TimerPanel}
            {msg && <div className="err">{msg}</div>}

            {!train && !s.quest ? (
              <Win title="RECOVERY DAY" delay={60}>
                <div className="bigtitle">TODAY IS A SCHEDULED REST DAY</div>
                <div className="muted small">REST IS WHEN MUSCLE IS BUILT. NO DAILY QUEST IS REQUIRED AND NO PENALTY WILL BE ISSUED. YOU MAY STILL TRAIN IF YOU WISH.</div>
                <button className="btn mt" onClick={() => setFocusOpen(true)}>Train Anyway (Optional)</button>
              </Win>
            ) : (
              <Win title="QUEST INFO" delay={60}>
                <div className="bigtitle">DAILY QUEST: PREPARATION TO BECOME STRONG</div>
                <button className="btn gold" disabled={loading} onClick={() => setFocusOpen(true)}>[ TARGET FOCUS: {focusLabel(s.targets)} ]</button>
                {!s.quest ? (
                  <div className="mt">
                    <div className="muted small" style={{ marginBottom: 12 }}>PLAYER, A DAILY QUEST IS WAITING. SYNCHRONIZE YOUR TARGET MUSCLES TO ACCEPT IT.</div>
                    <button className="btn" disabled={loading} onClick={() => setFocusOpen(true)}>{loading ? "THE SYSTEM IS COMPUTING..." : "Accept Quest"}</button>
                  </div>
                ) : (
                  <div>
                    <div className="group">GOAL</div>
                    {items.map((it) => (
                      <div key={it.id} className="goal"><span>{it.name}</span><span className="val">[{it.done ? it.sets : it.setsDone || 0}/{it.sets}]</span></div>
                    ))}
                    <div className="muted small mt">
                      OBJECTIVES CLEARED: {doneCount} / {items.length}
                      {s.quest.source === "offline" ? " · OFFLINE MODE" : s.quest.source && s.quest.source !== "gemini" ? " · BACKUP SYSTEM ONLINE" : ""}
                      {loading ? " · THE SYSTEM IS COMPUTING..." : ""}
                    </div>
                  </div>
                )}
                {train && <div className="warnline">WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN APPROPRIATE PENALTY.</div>}
              </Win>
            )}

            {items.map((it, idx) => renderCard(it, idx, "quest"))}

            <Win title="INSTANT DUNGEON" red delay={100}>
              {!dg ? (
                <div>
                  <div className="bigtitle">{rank}-RANK GATE DETECTED: {DUNGEONS[ri].gate.toUpperCase()}</div>
                  <div className="muted small">
                    A WEEKLY GATE HAS OPENED. DEFEAT {DUNGEONS[ri].boss.toUpperCase()} FOR A MASSIVE EXP REWARD. THE GATE CLOSES SUNDAY MIDNIGHT. NO PENALTY IF YOU IGNORE IT.
                  </div>
                  <button className="btn red mt" disabled={loading} onClick={enterDungeon}>{loading ? "THE SYSTEM IS COMPUTING..." : "Enter Dungeon"}</button>
                </div>
              ) : dg.cleared ? (
                <div>
                  <div className="bigtitle">DUNGEON CLEARED: {dg.gate.toUpperCase()}</div>
                  <div className="muted small">{dg.boss.toUpperCase()} HAS BEEN DEFEATED. A NEW GATE WILL OPEN NEXT WEEK.</div>
                </div>
              ) : (
                <div>
                  <div className="bigtitle">{dg.rank}-RANK DUNGEON: {dg.gate.toUpperCase()}</div>
                  <div className="muted small">BOSS: {dg.boss.toUpperCase()} · CLEAR EVERY FLOOR BEFORE SUNDAY MIDNIGHT.</div>
                  <div className="bossbar"><div style={{ width: (dgTotal ? 100 - (dgDone / dgTotal) * 100 : 100) + "%" }} /></div>
                  <div className="muted tiny" style={{ marginTop: 4 }}>BOSS HP: {dgTotal ? Math.round(100 - (dgDone / dgTotal) * 100) : 100}%</div>
                </div>
              )}
            </Win>

            {dg && !dg.cleared && dItems.map((it, idx) => renderCard(it, idx, "dungeon"))}

            {(s.quest || dg) && (
              <Win title="RESTRICTED / BANNED EXERCISES MANAGER" delay={120}>
                <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
              </Win>
            )}
          </div>
        )}

        {tab === "progress" && (
          <ProgressTab s={s} p={p} bmi={bmi} streak={streak} nut={nut} schedule={schedule} train={train} onWeight={logWeight} />
        )}

        {tab === "army" && (
          <ArmyTab s={s} streak={streak} unlocked={unlocked} onEquip={(id) => { setS((prev) => ({ ...prev, title: id })); notify(`TITLE EQUIPPED: ${titleName(id).toUpperCase()}`); }} />
        )}

        {tab === "system" && (
          <div>
            {msg && <div className="err">{msg}</div>}
            <Win title="SYSTEM SETTINGS">
              <label className="lb" style={{ marginTop: 0 }}>Training Environment</label>
              <div className="seg">
                <button className={"opt " + (p.env === "home" ? "on" : "")} onClick={() => changeEnv("home")}>Home Training (Bodyweight / Minimal Gear)</button>
                <button className={"opt " + (p.env === "gym" ? "on" : "")} onClick={() => changeEnv("gym")}>Gym Training (Full Equipment)</button>
              </div>
              <label className="lb">System Sounds</label>
              <button className="btn" onClick={() => setS((prev) => ({ ...prev, sound: !prev.sound }))}>SOUND: {s.sound ? "ON" : "OFF"}</button>
            </Win>

            <Win title="TRAINING SCHEDULE" delay={30}>
              <div className="muted small" style={{ marginBottom: 8 }}>
                TAP THE WEEKDAYS YOU TRAIN (2 TO 6). OTHER DAYS ARE REST DAYS: NO QUEST REQUIRED, NO PENALTY, STREAK SAFE.
              </div>
              <div className="dowrow">
                {WEEK_ORDER.map((d) => (
                  <button key={d} className={"dow btn-dow " + (schedule.includes(d) ? "on" : "")} onClick={() => toggleDay(d)}>{DOW[d]}</button>
                ))}
              </div>
            </Win>

            <Win title="PLAYER DATA" delay={60}>
              <PlayerDataForm profile={p} onSave={(vals) => { setS((prev) => ({ ...prev, profile: { ...prev.profile, ...vals } })); notify("PLAYER DATA UPDATED."); }} />
            </Win>

            <Win title="ACTIVE INJURIES" delay={90}>
              <div className="muted small" style={{ marginBottom: 10 }}>TAP AN INJURED AREA. RISKY MOVEMENTS ARE REMOVED FROM FUTURE QUESTS AND FROM TODAY'S QUEST.</div>
              <InjuryChips value={injuries} onToggle={toggleInjury} busy={loading} />
            </Win>

            <Win title="EXERCISE LIBRARY / RESTRICTIONS" delay={120}>
              <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
            </Win>

            <Win title="SAVE DATA" delay={150}>
              <div className="muted small" style={{ marginBottom: 10 }}>
                YOUR PROGRESS LIVES IN THIS BROWSER. EXPORT A SAVE FILE TO KEEP A BACKUP OR MOVE TO A NEW PHONE, THEN IMPORT IT THERE.
              </div>
              <div className="grid2">
                <button className="btn" onClick={exportSave}>Export Save</button>
                <label className="btn" style={{ textAlign: "center", cursor: "pointer" }}>
                  Import Save
                  <input type="file" accept="application/json,.json" hidden onChange={importSave} />
                </label>
              </div>
            </Win>

            <button className="btn red" onClick={reset}>Reset Player / Re-Awaken</button>
          </div>
        )}
      </div>

      {timer && (
        <div className="dock">
          <Win title={timer.kind === "hold" ? "TIMER ACTIVE" : "REST"}>
            <div className="lbl">{timer.label}</div>
            <div className="count">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</div>
            <div className="bar" style={{ marginTop: 8 }}><div className="fill" style={{ width: Math.min(100, (1 - left / timer.total) * 100) + "%" }} /></div>
            <div className="grid2 mt">
              {timer.kind === "rest" ? (
                <>
                  <button className="btn sm" onClick={() => setTimer((t) => ({ ...t, endsAt: t.endsAt + 15000, total: t.total + 15 }))}>+15s</button>
                  <button className="btn ghost sm" onClick={() => setTimer(null)}>Skip Rest</button>
                </>
              ) : (
                <>
                  <button className="btn ghost sm" onClick={() => setTimer(null)}>Cancel</button>
                  <button className="btn sm" onClick={() => setTimer((t) => ({ ...t, endsAt: Date.now() }))}>Finish Now</button>
                </>
              )}
            </div>
          </Win>
        </div>
      )}

      {focusOpen && <FocusModal initial={s.targets} onConfirm={confirmFocus} onClose={closeFocus} />}

      {swap && (
        <div className="overlay">
          <Win title="EXERCISE REPLACEMENT REQUEST">
            <div className="sub">STATE YOUR REASON FOR: {swap.item.name}</div>
            <div className="seg">
              {REASONS.map((r) => (
                <button key={r} className={"opt " + (reason === r ? "on" : "")} onClick={() => { setReason(r); setAlsoBan(r === "Joint pain" || r === "No equipment"); }}>{r}</button>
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
        <div className="rankup" style={{ "--rk": RANK_COLORS[RANKS.indexOf(rankUp)] }}>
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

      {arise && (
        <div className="arise">
          <div className="ru-inner">
            <div className="sysnote">[ ! SHADOW EXTRACTION ]</div>
            <h1>ARISE.</h1>
            <div className="ru-sub">{arise.name.toUpperCase()} THE {arise.type.toUpperCase()} · {arise.grade.toUpperCase()}<br />HAS JOINED YOUR SHADOW ARMY.</div>
            <button className="btn" onClick={() => { setArise(null); setTab("army"); }}>View Army</button>
          </div>
        </div>
      )}

      <div className="tabs">
        {[["status", "STATUS"], ["quests", "QUESTS"], ["progress", "PROGRESS"], ["army", "ARMY"], ["system", "SYSTEM"]].map(([k, label]) => (
          <button key={k} className={"tab " + (tab === k ? "on" : "")} onClick={() => { setTab(k); setMsg(""); }}>
            <svg viewBox="0 0 24 24">{TAB_ICONS[k]}</svg>
            <span>{label}</span>
          </button>
        ))}
      </div>
    </>
  );
}
