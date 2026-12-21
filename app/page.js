
"use client";

import { useEffect, useMemo, useState } from "react";
import { LIBRARY, MUSCLES } from "../lib/exercises";
import {
  RANKS, RANK_LEVELS, calcBMI, bmiCategory, splitFor, rankForLevel, nextRank,
  xpNeeded, todayKey, msToMidnight, fmt, penaltyItems,
} from "../lib/game";
import { sfx, initAudio } from "../lib/sfx";

const KEY = "solo-leveling-system-v1";
const CONDITIONING = [
  ["Beginner", "Beginner", "Little or no training experience"],
  ["Casual", "Casual", "Occasionally active"],
  ["Athletic", "Athletic", "Trains regularly"],
];
const GOALS = ["Fat Loss", "Muscle Gain", "Endurance/Stamina"];
const REASONS = ["Too hard", "Joint pain", "No equipment", "Just don't want it"];
const INJURIES = ["Knee", "Lower Back", "Shoulder", "Wrist/Elbow", "Ankle"];
const SEVERE = ["Fever", "Flu", "Acute Pain"];
const MULTIPLIERS = { Beginner: 1.2, Casual: 1.375, Athletic: 1.55 };

const INITIAL = {
  profile: null,
  banned: [],
  level: 1,
  xp: 0,
  points: 0,
  stats: { Strength: 10, Agility: 10, Endurance: 10, Vitality: 10 },
  quest: null,
  penalty: false,
  checkedDate: null,
  lastDone: null,
  avatar: null,
  sound: true,
  injury: null,
  recoveryMode: false,
  nutritionLogs: {},
  activityLogs: {},
  weightLogs: [],
  streak: 0,
  bestStreak: 0,
};

function dayKey() {
  return todayKey();
}

function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function estimateBMR(profile) {
  if (!profile) return 0;
  const age = safeNumber(profile.age, 30);
  const base = 10 * profile.weight + 6.25 * profile.height - 5 * age;
  return Math.max(1200, Math.round(base + (profile.gender === "Male" ? 5 : -161)));
}

function estimateTargets(profile) {
  const bmr = estimateBMR(profile);
  const tdee = Math.round(bmr * (MULTIPLIERS[profile?.conditioning] || 1.2));
  const goal = profile?.goal;
  let calories = tdee;
  if (goal === "Fat Loss") calories = Math.max(bmr + 200, tdee - 350);
  if (goal === "Muscle Gain") calories = Math.max(tdee + 150, bmr + 250);
  return {
    bmr,
    tdee,
    calories: Math.round(calories),
    protein: Math.round(profile.weight * (goal === "Fat Loss" ? 1.8 : 1.6)),
    fats: Math.round((calories * 0.28) / 9),
    carbs: Math.round((calories - Math.round(profile.weight * (goal === "Fat Loss" ? 1.8 : 1.6)) * 4 - Math.round((calories * 0.28) / 9) * 9) / 4),
  };
}

function caloriesForExercise(item, weight) {
  const text = `${item?.name || ""} ${item?.sets || ""} ${item?.reps || ""}`.toLowerCase();
  const duration = Math.max(5, safeNumber(item?.duration, 12));
  const cardio = /run|walk|cycle|jump|cardio|burpee|climb|skipping/.test(text);
  const met = cardio ? 6 : 4;
  return Math.max(5, Math.round((met * 3.5 * weight / 200) * duration));
}

function caloriesForActivity(type, minutes, weight) {
  const met = { Running: 9.8, Walking: 3.5, Cycling: 7.5 }[type] || 4;
  return Math.max(0, Math.round((met * 3.5 * weight / 200) * minutes));
}

function Win({ children, red, delay = 0, className = "" }) {
  return (
    <div className={"wrap " + (red ? "red " : "") + className} style={{ animationDelay: delay + "ms" }}>
      <div className="win"><div className="inner">{children}</div></div>
    </div>
  );
}

function Mana() {
  const [particles, setParticles] = useState([]);
  useEffect(() => {
    setParticles(Array.from({ length: 34 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      size: 2 + Math.random() * 4,
      dur: 10 + Math.random() * 14,
      delay: -Math.random() * 20,
      sway: Math.random() * 70 - 35,
      purple: Math.random() < 0.3,
    })));
  }, []);
  return (
    <div className="mana" aria-hidden="true">
      {particles.map((p) => (
        <span key={p.id} className={p.purple ? "pp" : ""}
          style={{
            left: p.x + "%", width: p.size, height: p.size,
            animationDuration: p.dur + "s", animationDelay: p.delay + "s",
            "--sway": p.sway + "px",
          }} />
      ))}
    </div>
  );
}

function BanManager({ env, banned, onToggle, busy }) {
  return (
    <div>
      <div className="muted small" style={{ marginBottom: 8 }}>
        TAP AN EXERCISE TO RESTRICT IT. RESTRICTED EXERCISES WILL NOT BE ASSIGNED.
        LIBRARY: {env === "gym" ? "GYM" : "HOME"}.
      </div>
      <div className="scroll">
        {MUSCLES.map((muscle) => (
          <div key={muscle}>
            <div className="group">{muscle}</div>
            <div className="chips">
              {(LIBRARY[env]?.[muscle] || []).map((name) => (
                <button key={name} type="button" disabled={busy}
                  className={"chip " + (banned.includes(name) ? "ban" : "")}
                  onClick={() => onToggle(name)}>{name}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Awakening({ onDone }) {
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [f, setF] = useState({
    name: "", gender: "Male", weight: "", height: "", age: "30",
    env: "home", conditioning: "Beginner", days: 3, goal: "Fat Loss",
  });
  const set = (key, value) => setF((old) => ({ ...old, [key]: value }));

  function next() {
    setErr("");
    if (step === 0) {
      const w = Number(f.weight), h = Number(f.height), age = Number(f.age);
      if (!f.name.trim()) return setErr("PLAYER NAME REQUIRED.");
      if (!(w >= 30 && w <= 300)) return setErr("WEIGHT INVALID. ENTER 30 - 300 KG.");
      if (!(h >= 100 && h <= 250)) return setErr("HEIGHT INVALID. ENTER 100 - 250 CM.");
      if (!(age >= 16 && age <= 100)) return setErr("AGE INVALID. ENTER 16 - 100.");
    }
    setStep(step + 1);
  }

  function finish() {
    onDone({
      name: f.name.trim(), gender: f.gender, weight: Number(f.weight),
      height: Number(f.height), age: Number(f.age), env: f.env,
      conditioning: f.conditioning, days: f.days, goal: f.goal,
    });
  }

  return (
    <div className="overlay">
      <Win>
        <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
        <div className="bigtitle">PLAYER AWAKENING DETECTED</div>
        <div className="sub">REGISTER YOUR DATA. · STEP {step + 1} / 3</div>
        {err && <div className="err">{err}</div>}
        {step === 0 && (
          <div>
            <label className="lb">Player Name</label>
            <input className="input" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Enter name" />
            <label className="lb">Gender</label>
            <div className="seg c2">
              {["Male", "Female"].map((g) => <button key={g} className={"opt " + (f.gender === g ? "on" : "")} onClick={() => set("gender", g)}>{g}</button>)}
            </div>
            <div className="grid2">
              <div><label className="lb">Weight (kg)</label><input className="input" type="number" value={f.weight} onChange={(e) => set("weight", e.target.value)} /></div>
              <div><label className="lb">Height (cm)</label><input className="input" type="number" value={f.height} onChange={(e) => set("height", e.target.value)} /></div>
            </div>
            <label className="lb">Age</label>
            <input className="input" type="number" min="16" max="100" value={f.age} onChange={(e) => set("age", e.target.value)} />
          </div>
        )}
        {step === 1 && (
          <div>
            <label className="lb">Training Environment</label>
            <div className="seg">
              <button className={"opt " + (f.env === "home" ? "on" : "")} onClick={() => set("env", "home")}>Home Training</button>
              <button className={"opt " + (f.env === "gym" ? "on" : "")} onClick={() => set("env", "gym")}>Gym Training</button>
            </div>
            <label className="lb">Starting Conditioning</label>
            <div className="seg">
              {CONDITIONING.map(([key, label, hint]) => (
                <button key={key} className={"opt " + (f.conditioning === key ? "on" : "")} onClick={() => set("conditioning", key)}>
                  {label}<small>{hint}</small>
                </button>
              ))}
            </div>
            <div className="muted small mt" style={{ textAlign: "center" }}>ALL PLAYERS BEGIN AS LEVEL 1 · E-RANK HUNTER.</div>
          </div>
        )}
        {step === 2 && (
          <div>
            <label className="lb">Training Days Per Week</label>
            <div className="seg c5">
              {[2, 3, 4, 5, 6].map((d) => <button key={d} className={"opt " + (f.days === d ? "on" : "")} onClick={() => set("days", d)}>{d}</button>)}
            </div>
            <label className="lb">Primary Goal</label>
            <div className="seg">
              {GOALS.map((g) => <button key={g} className={"opt " + (f.goal === g ? "on" : "")} onClick={() => set("goal", g)}>{g}</button>)}
            </div>
          </div>
        )}
        <div className="grid2 mt">
          {step > 0 ? <button className="btn ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          {step < 2 ? <button className="btn" onClick={next}>Next</button> : <button className="btn" onClick={finish}>Awaken</button>}
        </div>
      </Win>
    </div>
  );
}

function NutritionPanel({ profile, logs, onAdd, targets }) {
  const [meal, setMeal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const today = logs[dayKey()] || [];
  const totals = today.reduce((a, x) => ({
    calories: a.calories + safeNumber(x.calories),
    protein: a.protein + safeNumber(x.protein),
    carbs: a.carbs + safeNumber(x.carbs),
    fats: a.fats + safeNumber(x.fats),
  }), { calories: 0, protein: 0, carbs: 0, fats: 0 });

  async function analyze() {
    if (!meal.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/quest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "food", meal: meal.trim(), profile }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "FOOD ANALYSIS FAILED.");
      const nutrition = data.food || data.nutrition || data;
      const entry = {
        id: `${Date.now()}-${Math.random()}`,
        name: nutrition.name || meal.trim(),
        calories: safeNumber(nutrition.calories),
        protein: safeNumber(nutrition.protein),
        carbs: safeNumber(nutrition.carbs),
        fats: safeNumber(nutrition.fats),
        time: new Date().toISOString(),
      };
      onAdd(entry);
      setMeal("");
    } catch (e) {
      setError(e.message || "FOOD ANALYSIS FAILED.");
    }
    setBusy(false);
  }

  const pct = (v, target) => Math.min(100, target > 0 ? (v / target) * 100 : 0);

  return (
    <Win>
      <div className="title">[ NUTRITION & MANA FUEL ]</div>
      <div className="muted small">DESCRIBE YOUR MEAL. THE SYSTEM WILL ESTIMATE ITS NUTRITION.</div>
      <textarea className="input food-input" rows={3} value={meal} onChange={(e) => setMeal(e.target.value)} placeholder="Example: 2 eggs, bread and a banana" />
      <button className="btn mt" disabled={busy || !meal.trim()} onClick={analyze}>{busy ? "ANALYZING MEAL..." : "Analyze & Log Meal"}</button>
      {error && <div className="err mt">{error}</div>}
      <div className="grid2 mt">
        <div className="metric"><span>CALORIES</span><b>{Math.round(totals.calories)} / {targets.calories}</b><div className="bar"><div className="fill" style={{ width: pct(totals.calories, targets.calories) + "%" }} /></div></div>
        <div className="metric"><span>PROTEIN</span><b>{Math.round(totals.protein)} / {targets.protein} g</b><div className="bar"><div className="fill" style={{ width: pct(totals.protein, targets.protein) + "%" }} /></div></div>
        <div className="metric"><span>CARBS</span><b>{Math.round(totals.carbs)} / {targets.carbs} g</b><div className="bar"><div className="fill" style={{ width: pct(totals.carbs, targets.carbs) + "%" }} /></div></div>
        <div className="metric"><span>FATS</span><b>{Math.round(totals.fats)} / {targets.fats} g</b><div className="bar"><div className="fill" style={{ width: pct(totals.fats, targets.fats) + "%" }} /></div></div>
      </div>
      <div className="line"><span>ESTIMATED BMR</span><b className="val">{targets.bmr} kcal</b></div>
      <div className="line"><span>ESTIMATED MAINTENANCE (TDEE)</span><b className="val">{targets.tdee} kcal</b></div>
      <div className="line"><span>DAILY CALORIE TARGET</span><b className="val">{targets.calories} kcal</b></div>
      <div className="muted tiny mt">Estimates only. Actual needs vary with activity, health, and individual metabolism. Food analysis is approximate.</div>
      <div className="title mt">[ TODAY'S FOOD LOG ]</div>
      {today.length === 0 ? <div className="muted small">NO MEALS LOGGED TODAY.</div> : today.map((x) => (
        <div className="line" key={x.id}><span>{x.name}</span><b className="val">{x.calories} kcal</b></div>
      ))}
    </Win>
  );
}

function InjuryPanel({ injury, recoveryMode, onSet, onRecover }) {
  const [type, setType] = useState("Knee");
  const [severity, setSeverity] = useState("Minor");
  const [note, setNote] = useState("");
  const [custom, setCustom] = useState("");

  function submit() {
    const selected = type === "Other" ? (custom.trim() || "Other") : type;
    onSet({ type: selected, severity, note: note.trim(), active: true, since: new Date().toISOString() });
  }

  return (
    <Win red={recoveryMode}>
      <div className="title">[ INJURY / SICKNESS OVERRIDE ]</div>
      {recoveryMode ? (
        <>
          <div className="warn">RECOVERY MODE ACTIVE. DAILY QUESTS ARE SUSPENDED AND THE PENALTY COUNTDOWN IS FROZEN.</div>
          <div className="line"><span>REPORTED CONDITION</span><b className="val">{injury?.type || "Recovery"}</b></div>
          {injury?.note && <p className="muted small">{injury.note}</p>}
          <button className="btn mt" onClick={onRecover}>I HAVE RECOVERED — RESUME QUESTS</button>
        </>
      ) : (
        <>
          <div className="muted small">REPORT AN ISSUE TO REQUEST A MODIFIED QUEST. FEVER, FLU OR ACUTE PAIN ACTIVATES RECOVERY MODE.</div>
          <label className="lb">Condition / Injury</label>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            {[...INJURIES, "Fever", "Flu", "Acute Pain", "Other"].map((x) => <option key={x}>{x}</option>)}
          </select>
          {type === "Other" && <input className="input mt" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Describe the affected area" />}
          <label className="lb">Severity</label>
          <div className="seg c2">
            {["Minor", "Severe"].map((x) => <button key={x} className={"opt " + (severity === x ? "on" : "")} onClick={() => setSeverity(x)}>{x}</button>)}
          </div>
          <label className="lb">Additional notes (optional)</label>
          <textarea className="input food-input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Movements that cause discomfort..." />
          <button className="btn red mt" onClick={submit}>Activate Injury Override</button>
          <div className="muted tiny mt">This is not medical screening. Stop activity that causes pain and seek medical advice for severe, worsening, or persistent symptoms. Do not train through fever or acute illness.</div>
        </>
      )}
    </Win>
  );
}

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
  const [activityType, setActivityType] = useState("Running");
  const [activityMinutes, setActivityMinutes] = useState("30");
  const [weightInput, setWeightInput] = useState("");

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
        d.nutritionLogs ||= {};
        d.activityLogs ||= {};
        d.weightLogs ||= [];
        d.streak ||= 0;
        d.bestStreak ||= 0;
        d.recoveryMode ||= false;
        d.injury ||= null;
        setS(d);
      }
    } catch (e) {
      console.error("Could not load saved player data.", e);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(s)); }
    catch (e) { console.error("Could not save player data.", e); }
  }, [s, ready]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const unlock = () => initAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    if (!ready || !s.profile || s.recoveryMode) return;
    const today = dayKey();
    if (s.checkedDate === today) return;
    setS((prev) => ({
      ...prev,
      checkedDate: today,
      quest: prev.quest && prev.quest.date !== today ? null : prev.quest,
      penalty: prev.penalty || (prev.checkedDate !== null && prev.lastDone !== prev.checkedDate),
    }));
  }, [now, ready, s.profile, s.checkedDate, s.recoveryMode]);

  const headId = queue.length ? queue[0].id : null;
  useEffect(() => {
    if (!headId) return;
    const timer = setTimeout(() => setQueue((q) => q.slice(1)), 2400);
    return () => clearTimeout(timer);
  }, [headId]);

  function notify(text, kind = "info") {
    if (s.sound) sfx(kind === "level" ? "level" : kind === "warn" ? "warn" : "notify");
    setQueue((q) => [...q, { id: Math.random().toString(36).slice(2), text, kind }]);
  }

  if (!ready) return <div className="loading">SYSTEM LOADING...</div>;
  if (!s.profile) return (
    <>
      <Mana />
      <Awakening onDone={(profile) => {
        setS({ ...INITIAL, profile, checkedDate: dayKey(), weightLogs: [{ date: dayKey(), weight: profile.weight }] });
        notify("PLAYER AWAKENING COMPLETE. WELCOME, HUNTER.", "level");
      }} />
    </>
  );

  const p = s.profile;
  const bmi = calcBMI(p.weight, p.height);
  const cat = bmiCategory(bmi);
  const rank = rankForLevel(s.level);
  const nr = nextRank(s.level);
  const need = xpNeeded(s.level);
  const pct = Math.min(100, Math.round((s.xp / need) * 100));
  const doneToday = s.lastDone === dayKey();
  const items = s.quest ? s.quest.items : [];
  const note = queue.length ? queue[0] : null;
  const payload = { ...p, bmi, level: s.level, hunterRank: rank };
  const targets = useMemo(() => estimateTargets(p), [p]);
  const todayActivities = s.activityLogs[dayKey()] || [];
  const totalBurned = todayActivities.reduce((n, x) => n + safeNumber(x.calories), 0);
  const nutritionToday = s.nutritionLogs[dayKey()] || [];
  const consumed = nutritionToday.reduce((n, x) => n + safeNumber(x.calories), 0);

  async function callQuest(body) {
    const response = await fetch("/api/quest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "SYSTEM ERROR.");
    return data;
  }

  async function generate() {
    if (s.recoveryMode || loading) return;
    setLoading(true);
    setMsg("");
    try {
      const data = await callQuest({
        mode: "generate", profile: payload, banned: s.banned, injury: s.injury,
      });
      setS((prev) => ({
        ...prev,
        quest: {
          date: dayKey(), source: data.source,
          items: data.exercises.map((e) => ({
            ...e, done: false,
            caloriesBurned: safeNumber(e.caloriesBurned, caloriesForExercise(e, p.weight)),
          })),
        },
      }));
      notify("DAILY QUEST HAS ARRIVED.");
    } catch (e) {
      setMsg(e.message);
    }
    setLoading(false);
  }

  async function replaceItem(target, why, banned) {
    if (s.recoveryMode) return;
    setLoading(true);
    setMsg("");
    try {
      const data = await callQuest({
        mode: "replace", profile: payload, banned, injury: s.injury,
        exclude: items.map((i) => i.name), target, reason: why,
      });
      setS((prev) => ({
        ...prev,
        banned,
        quest: {
          ...prev.quest,
          items: prev.quest.items.map((i) => i.id === target.id
            ? { ...data.exercise, done: false, caloriesBurned: safeNumber(data.exercise.caloriesBurned, caloriesForExercise(data.exercise, p.weight)) }
            : i),
        },
      }));
      notify(`EXERCISE REPLACED: ${data.exercise.name}`);
    } catch (e) {
      setS((prev) => ({ ...prev, banned }));
      setMsg(e.message);
      notify("REPLACEMENT FAILED.", "warn");
    }
    setLoading(false);
  }

  function openSwap(item) {
    setReason("Too hard");
    setAlsoBan(false);
    setSwap(item);
  }

  async function confirmSwap() {
    const target = swap;
    setSwap(null);
    if (!target) return;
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

  function complete(id) {
    if (s.recoveryMode) return;
    const item = items.find((i) => i.id === id);
    if (!item || item.done) return;
    const oldLevel = s.level;
    const oldRank = rankForLevel(oldLevel);
    let level = s.level, xp = s.xp + safeNumber(item.xp), points = s.points;
    while (xp >= xpNeeded(level)) {
      xp -= xpNeeded(level);
      level += 1;
      points += 3;
    }
    const newItems = items.map((i) => i.id === id ? { ...i, done: true } : i);
    const all = newItems.every((i) => i.done);
    const newRank = rankForLevel(level);
    const burn = safeNumber(item.caloriesBurned, caloriesForExercise(item, p.weight));
    setS((prev) => {
      const existing = prev.activityLogs[dayKey()] || [];
      return {
        ...prev, level, xp, points,
        lastDone: all ? dayKey() : prev.lastDone,
        streak: all && prev.lastDone !== dayKey() ? prev.streak + 1 : prev.streak,
        bestStreak: all ? Math.max(prev.bestStreak, prev.streak + (prev.lastDone !== dayKey() ? 1 : 0)) : prev.bestStreak,
        quest: { ...prev.quest, items: newItems },
        activityLogs: {
          ...prev.activityLogs,
          [dayKey()]: [...existing, {
            id: `quest-${item.id}`, name: item.name, type: "Quest exercise",
            minutes: null, calories: burn, date: dayKey(),
          }],
        },
      };
    });
    notify(all ? `DAILY QUEST CLEARED! +${item.xp} XP` : `QUEST COMPLETE: +${item.xp} XP`);
    if (level > oldLevel) notify(`LEVEL UP! LV ${oldLevel} → LV ${level} · +${(level - oldLevel) * 3} STAT POINTS`, "level");
    if (newRank !== oldRank) {
      setRankUp(newRank);
      if (s.sound) sfx("rank");
    }
  }

  function spend(stat) {
    setS((prev) => prev.points > 0
      ? { ...prev, points: prev.points - 1, stats: { ...prev.stats, [stat]: prev.stats[stat] + 1 } }
      : prev);
  }

  function changeEnv(env) {
    if (env === p.env) return;
    setS((prev) => ({ ...prev, profile: { ...prev.profile, env }, quest: null }));
    notify(`ENVIRONMENT SWITCHED: ${env === "gym" ? "GYM" : "HOME"} MODE`);
  }

  function setInjury(injury) {
    const severe = SEVERE.includes(injury.type) || injury.severity === "Severe";
    setS((prev) => ({
      ...prev,
      injury,
      recoveryMode: severe,
      penalty: severe ? false : prev.penalty,
      quest: severe ? null : prev.quest,
    }));
    if (severe) notify("RECOVERY MODE ACTIVATED. QUESTS AND PENALTY TIMER SUSPENDED.", "warn");
    else notify("INJURY REGISTERED. FUTURE QUESTS WILL BE MODIFIED.", "warn");
  }

  function recover() {
    setS((prev) => ({
      ...prev,
      recoveryMode: false,
      injury: null,
      quest: null,
      checkedDate: dayKey(),
      penalty: false,
    }));
    notify("RECOVERY CONFIRMED. QUEST SYSTEM RESUMED.", "level");
  }

  function addFood(entry) {
    setS((prev) => ({
      ...prev,
      nutritionLogs: {
        ...prev.nutritionLogs,
        [dayKey()]: [...(prev.nutritionLogs[dayKey()] || []), entry],
      },
    }));
    notify(`MEAL LOGGED: ${entry.calories} KCAL`);
  }

  function addActivity() {
    const minutes = safeNumber(activityMinutes);
    if (!(minutes > 0 && minutes <= 600)) {
      setMsg("ENTER AN ACTIVITY DURATION BETWEEN 1 AND 600 MINUTES.");
      return;
    }
    const calories = caloriesForActivity(activityType, minutes, p.weight);
    const entry = {
      id: `activity-${Date.now()}`, name: activityType,
      type: "Custom cardio", minutes, calories, date: dayKey(),
    };
    setS((prev) => ({
      ...prev,
      activityLogs: {
        ...prev.activityLogs,
        [dayKey()]: [...(prev.activityLogs[dayKey()] || []), entry],
      },
    }));
    setMsg("");
    notify(`${activityType.toUpperCase()} LOGGED: ${calories} KCAL`);
  }

  function addWeight() {
    const weight = safeNumber(weightInput);
    if (!(weight >= 30 && weight <= 300)) {
      setMsg("ENTER A VALID WEIGHT BETWEEN 30 AND 300 KG.");
      return;
    }
    setS((prev) => ({
      ...prev,
      profile: { ...prev.profile, weight },
      weightLogs: [...prev.weightLogs, { date: dayKey(), weight }],
    }));
    setWeightInput("");
    setMsg("");
    notify("WEIGHT CHECK-IN SAVED.");
  }

  function reset() {
    if (window.confirm("Erase ALL player data and re-awaken?")) {
      localStorage.removeItem(KEY);
      setS(INITIAL);
      setTab("status");
    }
  }

  function onAvatarFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return notify("PLEASE SELECT AN IMAGE FILE.", "warn");
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const m = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
        setS((prev) => ({ ...prev, avatar: canvas.toDataURL("image/jpeg", 0.85) }));
        notify("HUNTER AVATAR REGISTERED.");
      };
      img.onerror = () => notify("AVATAR REGISTRATION FAILED.", "warn");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  const remaining = s.recoveryMode ? 0 : msToMidnight(now);
  const timerSeconds = Math.max(0, Math.floor(remaining / 1000));
  const timerText = [
    Math.floor(timerSeconds / 3600),
    Math.floor((timerSeconds % 3600) / 60),
    timerSeconds % 60,
  ].map((v) => String(v).padStart(2, "0")).join(":");
  const ringProgress = s.recoveryMode ? 100 : Math.max(0, Math.min(100, remaining / 86400000 * 100));

  const TimerPanel = (
    <Win red={!doneToday && !s.recoveryMode}>
      <div className="title">[ ! DAILY QUEST: PREPARATION TO BECOME STRONG ]</div>
      <div className="muted small" style={{ textAlign: "center" }}>TIME REMAINING BEFORE PENALTY ZONE TRANSFER</div>
      <div className="timer-ring" style={{ "--progress": `${ringProgress}%` }}>
        <div className="timer">{s.recoveryMode ? "FROZEN" : timerText}</div>
      </div>
      {s.recoveryMode ? (
        <div className="muted small" style={{ textAlign: "center" }}>RECOVERY MODE — TIMER FROZEN</div>
      ) : doneToday ? (
        <div className="muted small" style={{ textAlign: "center", marginTop: 8 }}>DAILY QUEST CLEARED. PENALTY AVOIDED.</div>
      ) : (
        <div className="warn">WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN APPROPRIATE PENALTY.</div>
      )}
    </Win>
  );

  const history = Object.values(s.activityLogs).flat().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const totalHistoryBurn = history.reduce((n, x) => n + safeNumber(x.calories), 0);
  const weightStart = s.weightLogs[0]?.weight ?? p.weight;
  const weightChange = p.weight - weightStart;
  const projections = [4, 8, 12].map((weeks) => {
    const lossLow = weeks * 0.5;
    const lossHigh = weeks * 0.75;
    const gainLow = weeks * 0.25;
    const gainHigh = weeks * 0.4;
    return {
      weeks,
      loss: `${Math.max(0, p.weight - lossHigh).toFixed(1)}–${Math.max(0, p.weight - lossLow).toFixed(1)} kg`,
      gain: `${(p.weight + gainLow).toFixed(1)}–${(p.weight + gainHigh).toFixed(1)} kg`,
    };
  });

  return (
    <>
      <Mana />
      {note && (
        <div key={note.id} className={"notify " + (note.kind === "warn" ? "red" : "")}>
          <div className="frame"><div className="body">
            <div className="head">[ ! SYSTEM NOTIFICATION ]</div>
            <div className="msg">{note.text}</div>
          </div></div>
        </div>
      )}

      <div className="app">
        {s.penalty && !s.recoveryMode && (
          <Win red>
            <div className="title">[ PENALTY QUEST ACTIVE ]</div>
            <div className="small" style={{ marginBottom: 8 }}>YOU FAILED TO COMPLETE THE DAILY QUEST. COMPLETE ALL TASKS:</div>
            {penaltyItems(s.level).map((task) => <div key={task} className="stat"><span>{task}</span></div>)}
            <button className="btn red mt" onClick={() => {
              setS((prev) => ({ ...prev, penalty: false }));
              notify("PENALTY QUEST CLEARED. YOU SURVIVED.", "level");
            }}>Penalty Completed</button>
          </Win>
        )}

        {tab === "status" && (
          <div>
            <Win>
              <div className="title">[ STATUS ]</div>
              <div className="row">
                <label className="hexwrap">
                  <input type="file" accept="image/*" hidden onChange={onAvatarFile} />
                  <div className="hex"><div className="hexin" style={s.avatar ? { backgroundImage: `url(${s.avatar})` } : undefined}>{!s.avatar && "+"}</div></div>
                  <div className="hexbadge"><b>{rank}</b></div>
                </label>
                <div>
                  <div className="name">{p.name}</div>
                  <div className="rankline">LV {s.level} · {rank}-RANK HUNTER</div>
                  <div className="muted tiny">TAP AVATAR TO CHANGE PHOTO</div>
                </div>
              </div>
              <div className="bar"><div className="fill" style={{ width: pct + "%" }} /></div>
              <div className="muted small" style={{ marginTop: 6 }}>EXP {s.xp} / {need}</div>
              <div className="ranks">
                {RANKS.map((r, i) => <span key={r} className={"rk " + (r === rank ? "on" : s.level >= RANK_LEVELS[i] ? "past" : "")}>{r}<small>LV {RANK_LEVELS[i]}+</small></span>)}
              </div>
              {nr && <div className="muted small mt">NEXT PROMOTION: {nr.rank}-RANK AT LEVEL {nr.at}</div>}
            </Win>

            {TimerPanel}

            <Win delay={60}>
              <div className="between">
                <div className="title" style={{ marginBottom: 0 }}>[ ABILITIES ]</div>
                <div className="xp">STAT POINTS: {s.points}</div>
              </div>
              {Object.keys(s.stats).map((key) => (
                <div key={key} className="stat">
                  <span>{key.toUpperCase()}</span>
                  <span className="row" style={{ gap: 10 }}>
                    <b>{s.stats[key]}</b>
                    <button className="btn sm" disabled={s.points < 1} onClick={() => spend(key)}>+</button>
                  </span>
                </div>
              ))}
              <div className="muted small mt">+3 STAT POINTS ARE GRANTED EVERY LEVEL UP.</div>
            </Win>

            <Win delay={120} className="scan">
              <div className="title">[ SYSTEM BODY SCAN REPORT ]</div>
              <div className="line"><span>SUBJECT</span><span className="val">{p.name} / {p.gender}</span></div>
              <div className="line"><span>AGE</span><span className="val">{p.age || 30}</span></div>
              <div className="line"><span>BMI</span><span className="val">{bmi}</span></div>
              <div className="line"><span>CLASSIFICATION</span><span className="val">{cat.label}</span></div>
              <div className="line"><span>BODY STATUS</span><span className="val">{cat.status}</span></div>
              <div className="line"><span>ENVIRONMENT MODE</span><span className="val">{p.env === "gym" ? "GYM" : "HOME"}</span></div>
              <div className="line"><span>CONDITIONING</span><span className="val">{p.conditioning}</span></div>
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
            {s.recoveryMode ? (
              <Win red>
                <div className="title">[ RECOVERY MODE ]</div>
                <div className="warn">QUEST GENERATION IS DISABLED WHILE RECOVERY MODE IS ACTIVE.</div>
                {["Hydrate", "Rest", "Sleep 8 Hours"].map((task) => <div className="stat" key={task}><span>{task}</span><span className="xp">RECOVERY</span></div>)}
              </Win>
            ) : (
              <>
                <Win delay={60}>
                  <div className="title">[ DAILY QUEST: PREPARATION TO BECOME STRONG ]</div>
                  {!s.quest ? (
                    <div>
                      <div className="muted small" style={{ marginBottom: 12 }}>PLAYER, A DAILY QUEST IS WAITING. ACCEPT IT AND GROW STRONGER.</div>
                      <button className="btn" disabled={loading} onClick={generate}>{loading ? "THE SYSTEM IS COMPUTING..." : "Accept Daily Quest"}</button>
                    </div>
                  ) : (
                    <div className="muted small">
                      OBJECTIVES CLEARED: {items.filter((i) => i.done).length} / {items.length}
                      {s.quest.source && s.quest.source !== "gemini" ? " · BACKUP SYSTEM ONLINE" : ""}
                      {loading ? " · THE SYSTEM IS COMPUTING..." : ""}
                    </div>
                  )}
                  <div className="warnline">WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN APPROPRIATE PENALTY.</div>
                </Win>
                {items.map((it, idx) => (
                  <Win key={it.id} delay={idx * 70} className={"item " + (it.done ? "done" : "")}>
                    <div className="between"><span className="tag">{it.muscle}</span><span className="xp">+{it.xp} XP</span></div>
                    <h3>{it.name}</h3>
                    <div style={{ color: "#22d3ee", margin: "2px 0 4px", fontWeight: 700 }}>{it.sets} x {it.reps}</div>
                    <div className="muted small">{it.tip}</div>
                    <div className="muted small">EST. CALORIES BURNED: {it.caloriesBurned || caloriesForExercise(it, p.weight)} kcal</div>
                    <div className="grid2 mt">
                      <button className="btn sm" disabled={it.done || loading} onClick={() => complete(it.id)}>{it.done ? "Cleared ✓" : "Complete"}</button>
                      <button className="btn red sm" disabled={it.done || loading} onClick={() => openSwap(it)}>Swap / Cannot Do</button>
                    </div>
                  </Win>
                ))}
                {s.quest && (
                  <Win delay={items.length * 70}>
                    <div className="title">[ RESTRICTED / BANNED EXERCISES MANAGER ]</div>
                    <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
                  </Win>
                )}
              </>
            )}
          </div>
        )}

        {tab === "nutrition" && (
          <div>
            <NutritionPanel profile={p} logs={s.nutritionLogs} onAdd={addFood} targets={targets} />
          </div>
        )}

        {tab === "progress" && (
          <div>
            <Win>
              <div className="title">[ PROGRESS & IMPROVEMENT HISTORY ]</div>
              <div className="grid2">
                <div className="metric"><span>STREAK</span><b>{s.streak} DAYS</b></div>
                <div className="metric"><span>BEST STREAK</span><b>{s.bestStreak} DAYS</b></div>
                <div className="metric"><span>CALORIES BURNED TODAY</span><b>{Math.round(totalBurned)} kcal</b></div>
                <div className="metric"><span>ALL-TIME ACTIVITY BURN</span><b>{Math.round(totalHistoryBurn)} kcal</b></div>
              </div>
              <div className="title mt">[ LOG CARDIO / ACTIVITY ]</div>
              <label className="lb">Activity</label>
              <select className="input" value={activityType} onChange={(e) => setActivityType(e.target.value)}>
                {["Running", "Walking", "Cycling"].map((x) => <option key={x}>{x}</option>)}
              </select>
              <label className="lb">Duration (minutes)</label>
              <input className="input" type="number" min="1" max="600" value={activityMinutes} onChange={(e) => setActivityMinutes(e.target.value)} />
              <button className="btn mt" onClick={addActivity}>Log Activity</button>
              {msg && <div className="err mt">{msg}</div>}
              <div className="title mt">[ WEIGHT CHECK-IN ]</div>
              <div className="line"><span>CURRENT WEIGHT</span><b className="val">{p.weight} kg</b></div>
              <input className="input" type="number" min="30" max="300" step="0.1" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} placeholder="New weight in kg" />
              <button className="btn mt" onClick={addWeight}>Save Weight Check-in</button>
              <div className="line"><span>CHANGE SINCE FIRST LOG</span><b className="val">{weightChange > 0 ? "+" : ""}{weightChange.toFixed(1)} kg</b></div>
              <div className="title mt">[ WEIGHT HISTORY ]</div>
              {s.weightLogs.length === 0 ? <div className="muted small">NO WEIGHT CHECK-INS YET.</div> : s.weightLogs.slice().reverse().map((x, i) => (
                <div className="line" key={`${x.date}-${i}`}><span>{x.date}</span><b className="val">{x.weight} kg</b></div>
              ))}
            </Win>
            <Win>
              <div className="title">[ ACTIVITY HISTORY ]</div>
              {history.length === 0 ? <div className="muted small">NO COMPLETED ACTIVITIES LOGGED YET.</div> : history.slice(0, 60).map((x) => (
                <div className="line" key={x.id}>
                  <span>{x.name}<small className="block muted">{x.date} · {x.type}{x.minutes ? ` · ${x.minutes} min` : ""}</small></span>
                  <b className="val">{x.calories} kcal</b>
                </div>
              ))}
            </Win>
          </div>
        )}

        {tab === "projection" && (
          <div>
            <Win>
              <div className="title">[ SYSTEM PROJECTION ]</div>
              <div className="bigtitle">FUTURE VESSEL</div>
              <div className="muted small">A PROJECTION, NOT A GUARANTEE. REAL RESULTS VARY WITH TRAINING, FOOD, RECOVERY, AND INDIVIDUAL HEALTH.</div>
              <div className="grid2 mt">
                <div className="metric"><span>CURRENT WEIGHT</span><b>{p.weight} kg</b></div>
                <div className="metric"><span>PRIMARY GOAL</span><b>{p.goal}</b></div>
              </div>
              <div className="title mt">[ 4 / 8 / 12 WEEK PROJECTIONS ]</div>
              {projections.map((x) => (
                <div className="projection" key={x.weeks}>
                  <div className="between"><b>{x.weeks} WEEKS</b><span className="xp">ESTIMATED RANGE</span></div>
                  <div className="line"><span>FAT-LOSS PATH*</span><b className="val">{x.loss}</b></div>
                  <div className="line"><span>LEAN-GAIN PATH*</span><b className="val">{x.gain}</b></div>
                </div>
              ))}
              <div className="muted tiny mt">*Planning ranges use approximately 0.5–0.75 kg/week for weight loss and 0.25–0.4 kg/week for lean-mass gain as illustrative targets, not promised outcomes. Muscle gain is not a direct prediction of scale weight.</div>
              <div className="title mt">[ CALORIE TARGET ]</div>
              <div className="line"><span>ESTIMATED BMR</span><b className="val">{targets.bmr} kcal/day</b></div>
              <div className="line"><span>ESTIMATED TDEE</span><b className="val">{targets.tdee} kcal/day</b></div>
              <div className="line"><span>DAILY TARGET</span><b className="val">{targets.calories} kcal/day</b></div>
              <div className="muted tiny mt">The target uses an estimated activity multiplier and avoids setting a target below the estimated BMR. BMR is not a universal minimum-intake threshold; individual needs may be higher. Consider a qualified dietitian for a personalized plan.</div>
            </Win>
          </div>
        )}

        {tab === "system" && (
          <div>
            <Win>
              <div className="title">[ SYSTEM SETTINGS ]</div>
              <label className="lb" style={{ marginTop: 0 }}>Training Environment</label>
              <div className="seg">
                <button className={"opt " + (p.env === "home" ? "on" : "")} onClick={() => changeEnv("home")}>Home Training</button>
                <button className={"opt " + (p.env === "gym" ? "on" : "")} onClick={() => changeEnv("gym")}>Gym Training</button>
              </div>
              <label className="lb">System Sounds</label>
              <button className="btn" onClick={() => setS((prev) => ({ ...prev, sound: !prev.sound }))}>SOUND: {s.sound ? "ON" : "OFF"}</button>
            </Win>
            <InjuryPanel injury={s.injury} recoveryMode={s.recoveryMode} onSet={setInjury} onRecover={recover} />
            <Win delay={60}>
              <div className="title">[ EXERCISE LIBRARY / RESTRICTIONS ]</div>
              <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
            </Win>
            <button className="btn red" onClick={reset}>Reset Player / Re-Awaken</button>
          </div>
        )}
      </div>

      {swap && (
        <div className="overlay">
          <Win>
            <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
            <div className="bigtitle" style={{ fontSize: 16 }}>EXERCISE REPLACEMENT REQUEST</div>
            <div className="sub">STATE YOUR REASON FOR: {swap.name}</div>
            <div className="seg">
              {REASONS.map((r) => (
                <button key={r} className={"opt " + (reason === r ? "on" : "")}
                  onClick={() => { setReason(r); setAlsoBan(r === "Joint pain" || r === "No equipment"); }}>{r}</button>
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
        {[
          ["status", "STATUS"], ["quests", "QUESTS"], ["nutrition", "FUEL"],
          ["progress", "PROGRESS"], ["projection", "PROJECTION"], ["system", "SYSTEM"],
        ].map(([key, label]) => (
          <button key={key} className={"tab " + (tab === key ? "on" : "")}
            onClick={() => { setTab(key); setMsg(""); }}>{label}</button>
        ))}
      </div>
    </>
  );
}
