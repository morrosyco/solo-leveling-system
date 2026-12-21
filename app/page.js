
"use client";

import { useEffect, useMemo, useState } from "react";
import { LIBRARY, MUSCLES } from "../lib/exercises";
import {
  RANKS, RANK_LEVELS, calcBMI, bmiCategory, splitFor, rankForLevel,
  nextRank, xpNeeded, todayKey, msToMidnight, fmt, penaltyItems,
} from "../lib/game";
import { sfx, initAudio } from "../lib/sfx";

const KEY = "solo-leveling-system-v1";

const DEFAULT_STATE = {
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
  foodLogs: [],
  weightLogs: [],
};

const CONDITIONING = [
  ["Beginner", "Beginner", "Little or no training experience"],
  ["Casual", "Casual", "Occasionally active"],
  ["Athletic", "Athletic", "Trains regularly"],
];
const GOALS = ["Fat Loss", "Muscle Gain", "Endurance/Stamina"];
const REASONS = ["Too hard", "Joint pain", "No equipment", "Just don't want it"];

const number = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

function normalizeProfile(profile) {
  if (!profile || typeof profile !== "object") return null;
  const oldRank = profile.rank;
  const rankMap = { E: "Beginner", D: "Casual", C: "Casual", B: "Athletic" };

  return {
    ...profile,
    name: typeof profile.name === "string" ? profile.name : "Hunter",
    weight: number(profile.weight, 70),
    height: number(profile.height, 170),
    gender: profile.gender === "Female" ? "Female" : "Male",
    env: profile.env === "gym" ? "gym" : "home",
    conditioning: ["Beginner", "Casual", "Athletic"].includes(profile.conditioning)
      ? profile.conditioning
      : rankMap[oldRank] || "Beginner",
    days: Math.min(6, Math.max(2, number(profile.days, 3))),
    goal: GOALS.includes(profile.goal) ? profile.goal : "Fat Loss",
  };
}

function normalizeItem(item, index = 0) {
  if (!item || typeof item !== "object") return null;
  return {
    ...item,
    id: item.id || `quest-${index}`,
    name: String(item.name || "Exercise"),
    muscle: String(item.muscle || "General"),
    sets: item.sets ?? 3,
    reps: item.reps ?? "10",
    xp: Math.max(0, number(item.xp, 10)),
    tip: String(item.tip || ""),
    caloriesBurned: Math.max(0, number(item.caloriesBurned, 0)),
    done: Boolean(item.done),
  };
}

function normalizeState(saved) {
  const source = saved && typeof saved === "object" ? saved : {};
  const merged = { ...DEFAULT_STATE, ...source };

  const quest = merged.quest && typeof merged.quest === "object"
    ? {
        ...merged.quest,
        items: Array.isArray(merged.quest.items)
          ? merged.quest.items.map(normalizeItem).filter(Boolean)
          : [],
      }
    : null;

  return {
    ...merged,
    profile: normalizeProfile(merged.profile),
    banned: Array.isArray(merged.banned) ? merged.banned.filter(x => typeof x === "string") : [],
    level: Math.max(1, number(merged.level, 1)),
    xp: Math.max(0, number(merged.xp, 0)),
    points: Math.max(0, number(merged.points, 0)),
    stats: {
      ...DEFAULT_STATE.stats,
      ...(merged.stats && typeof merged.stats === "object" ? merged.stats : {}),
    },
    quest,
    penalty: Boolean(merged.penalty),
    sound: merged.sound !== false,
    foodLogs: Array.isArray(merged.foodLogs) ? merged.foodLogs.filter(x => x && typeof x === "object") : [],
    weightLogs: Array.isArray(merged.weightLogs) ? merged.weightLogs.filter(x => x && typeof x === "object") : [],
  };
}

function Win({ children, red, delay = 0, className = "" }) {
  return (
    <div className={`wrap ${red ? "red " : ""}${className}`} style={{ animationDelay: `${delay}ms` }}>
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
      duration: 10 + Math.random() * 14,
      delay: -Math.random() * 20,
    })));
  }, []);

  return (
    <div className="mana" aria-hidden="true">
      {particles.map(p => (
        <span key={p.id} style={{
          left: `${p.x}%`, width: p.size, height: p.size,
          animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s`,
        }} />
      ))}
    </div>
  );
}

function BanManager({ env, banned, onToggle, busy }) {
  const library = LIBRARY?.[env] || {};
  return (
    <div>
      <div className="muted small" style={{ marginBottom: 8 }}>
        TAP AN EXERCISE TO RESTRICT IT. RESTRICTED EXERCISES WILL NOT BE ASSIGNED.
      </div>
      <div className="scroll">
        {(Array.isArray(MUSCLES) ? MUSCLES : []).map(m => (
          <div key={m}>
            <div className="group">{m}</div>
            <div className="chips">
              {(Array.isArray(library[m]) ? library[m] : []).map(name => (
                <button key={name} type="button" disabled={busy}
                  className={`chip ${banned.includes(name) ? "ban" : ""}`}
                  onClick={() => onToggle(name)}>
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

function Awakening({ onDone }) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [f, setF] = useState({
    name: "", gender: "Male", weight: "", height: "",
    env: "home", conditioning: "Beginner", days: 3, goal: "Fat Loss",
  });
  const change = (k, v) => setF(old => ({ ...old, [k]: v }));

  function next() {
    setError("");
    if (step === 0) {
      const w = Number(f.weight), h = Number(f.height);
      if (!f.name.trim()) return setError("PLAYER NAME REQUIRED.");
      if (!(w >= 30 && w <= 300)) return setError("WEIGHT INVALID. ENTER 30 - 300 KG.");
      if (!(h >= 100 && h <= 250)) return setError("HEIGHT INVALID. ENTER 100 - 250 CM.");
    }
    setStep(s => s + 1);
  }

  return (
    <div className="overlay">
      <Win>
        <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
        <div className="bigtitle">PLAYER AWAKENING DETECTED</div>
        <div className="sub">REGISTER YOUR DATA · STEP {step + 1} / 3</div>
        {error && <div className="err">{error}</div>}

        {step === 0 && <>
          <label className="lb">Player Name</label>
          <input className="input" value={f.name} onChange={e => change("name", e.target.value)} placeholder="Enter name" />
          <label className="lb">Gender</label>
          <div className="seg c2">
            {["Male", "Female"].map(g => <button key={g} className={`opt ${f.gender === g ? "on" : ""}`} onClick={() => change("gender", g)}>{g}</button>)}
          </div>
          <div className="grid2">
            <div><label className="lb">Weight (kg)</label><input className="input" type="number" value={f.weight} onChange={e => change("weight", e.target.value)} /></div>
            <div><label className="lb">Height (cm)</label><input className="input" type="number" value={f.height} onChange={e => change("height", e.target.value)} /></div>
          </div>
        </>}

        {step === 1 && <>
          <label className="lb">Training Environment</label>
          <div className="seg">
            {["home", "gym"].map(env => <button key={env} className={`opt ${f.env === env ? "on" : ""}`} onClick={() => change("env", env)}>{env === "home" ? "Home Training" : "Gym Training"}</button>)}
          </div>
          <label className="lb">Starting Conditioning</label>
          <div className="seg">
            {CONDITIONING.map(([k, label, hint]) => <button key={k} className={`opt ${f.conditioning === k ? "on" : ""}`} onClick={() => change("conditioning", k)}>{label}<small>{hint}</small></button>)}
          </div>
        </>}

        {step === 2 && <>
          <label className="lb">Training Days Per Week</label>
          <div className="seg c5">
            {[2, 3, 4, 5, 6].map(d => <button key={d} className={`opt ${f.days === d ? "on" : ""}`} onClick={() => change("days", d)}>{d}</button>)}
          </div>
          <label className="lb">Primary Goal</label>
          <div className="seg">
            {GOALS.map(g => <button key={g} className={`opt ${f.goal === g ? "on" : ""}`} onClick={() => change("goal", g)}>{g}</button>)}
          </div>
        </>}

        <div className="grid2 mt">
          {step > 0 ? <button className="btn ghost" onClick={() => setStep(s => s - 1)}>Back</button> : <span />}
          {step < 2
            ? <button className="btn" onClick={next}>Next</button>
            : <button className="btn" onClick={() => onDone({
                name: f.name.trim(), gender: f.gender, weight: Number(f.weight),
                height: Number(f.height), env: f.env, conditioning: f.conditioning,
                days: f.days, goal: f.goal,
              })}>Awaken</button>}
        </div>
      </Win>
    </div>
  );
}

function calculateNutrition(profile) {
  if (!profile) return { bmr: 0, tdee: 0, target: 0, protein: 0 };
  const weight = number(profile.weight, 70);
  const height = number(profile.height, 170);
  const age = 25; // Default estimate until an age field is added to the player profile.
  const sexOffset = profile.gender === "Female" ? -161 : 5;

  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + sexOffset);
  const activity = profile.conditioning === "Athletic" ? 1.6
    : profile.conditioning === "Casual" ? 1.45 : 1.3;
  const tdee = Math.round(bmr * activity);

  let target = tdee;
  if (profile.goal === "Fat Loss") target = Math.max(bmr, tdee - 300);
  if (profile.goal === "Muscle Gain") target = tdee + 200;

  return {
    bmr,
    tdee,
    target: Math.round(target),
    protein: Math.round(weight * (profile.goal === "Muscle Gain" ? 1.8 : 1.6)),
  };
}

function NutritionPanel({ profile, logs, onAdd, onDelete, notify }) {
  const [food, setFood] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState(false);
  const [manualData, setManualData] = useState({
    calories: "", protein: "", carbs: "", fats: "",
  });

  const today = todayKey();
  const todayLogs = logs.filter(x => x.date === today);
  const totals = todayLogs.reduce((a, x) => ({
    calories: a.calories + number(x.calories),
    protein: a.protein + number(x.protein),
    carbs: a.carbs + number(x.carbs),
    fats: a.fats + number(x.fats),
  }), { calories: 0, protein: 0, carbs: 0, fats: 0 });

  const targets = calculateNutrition(profile);
  const progress = Math.min(100, Math.round(totals.calories / Math.max(1, targets.target) * 100));

  async function analyzeFood(e) {
    e.preventDefault();
    if (!food.trim() || busy) return;
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/quest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "food",
          food: food.trim(),
          text: food.trim(),
          profile: {
            weight: profile.weight,
            height: profile.height,
            gender: profile.gender,
            goal: profile.goal,
            conditioning: profile.conditioning,
          },
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "FOOD ANALYSIS FAILED.");

      const data = result.food || result.nutrition || result;
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        date: todayKey(),
        name: String(data.name || data.food || food.trim()),
        calories: Math.max(0, number(data.calories ?? data.kcal)),
        protein: Math.max(0, number(data.protein)),
        carbs: Math.max(0, number(data.carbs)),
        fats: Math.max(0, number(data.fats ?? data.fat)),
      };

      if (!entry.calories && !entry.protein && !entry.carbs && !entry.fats) {
        throw new Error("THE SYSTEM RETURNED NO NUTRITION VALUES. TRY MANUAL ENTRY.");
      }

      onAdd(entry);
      setFood("");
      notify("FOOD ENTRY ADDED TO YOUR MANA LOG.");
    } catch (err) {
      setError(err.message || "FOOD ANALYSIS FAILED.");
    } finally {
      setBusy(false);
    }
  }

  function addManual(e) {
    e.preventDefault();
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      date: todayKey(),
      name: food.trim() || "Manual food entry",
      calories: Math.max(0, number(manualData.calories)),
      protein: Math.max(0, number(manualData.protein)),
      carbs: Math.max(0, number(manualData.carbs)),
      fats: Math.max(0, number(manualData.fats)),
    };
    onAdd(entry);
    setManualData({ calories: "", protein: "", carbs: "", fats: "" });
    setFood("");
    setManual(false);
  }

  const fieldStyle = {
    width: "100%", boxSizing: "border-box", padding: "11px",
    color: "#e0f7ff", background: "rgba(3,15,35,.9)",
    border: "1px solid #087da8", borderRadius: 6, marginBottom: 9,
  };

  return (
    <div>
      <Win>
        <div className="title">[ NUTRITION & MANA FUEL ]</div>
        <div className="muted small">YOUR DAILY ENERGY AND NUTRIENT STATUS</div>
        <div className="grid2 mt">
          <div className="stat"><span>BMR</span><b>{targets.bmr} kcal</b></div>
          <div className="stat"><span>TDEE</span><b>{targets.tdee} kcal</b></div>
        </div>
        <div className="stat"><span>DAILY CALORIE TARGET</span><b>{targets.target} kcal</b></div>
        <div className="stat"><span>PROTEIN TARGET</span><b>{targets.protein} g</b></div>
        <div className="bar" style={{ marginTop: 14 }}>
          <div className="fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="between small mt">
          <span>ENERGY CONSUMED</span>
          <b>{Math.round(totals.calories)} / {targets.target} kcal</b>
        </div>
        <div className="grid2 mt">
          <div className="stat"><span>PROTEIN</span><b>{totals.protein.toFixed(1)} g</b></div>
          <div className="stat"><span>CARBS</span><b>{totals.carbs.toFixed(1)} g</b></div>
          <div className="stat"><span>FATS</span><b>{totals.fats.toFixed(1)} g</b></div>
          <div className="stat"><span>REMAINING</span><b>{Math.round(targets.target - totals.calories)} kcal</b></div>
        </div>
        <p className="muted tiny mt">
          BMR and TDEE are estimates. Age is currently assumed to be 25 because your profile does not yet collect age.
        </p>
      </Win>

      <Win delay={60}>
        <div className="title">[ IDENTIFY FOOD / ANALYZE MANA ]</div>
        <form onSubmit={analyzeFood}>
          <label className="lb">What did you eat?</label>
          <textarea
            className="input"
            rows={3}
            value={food}
            onChange={e => setFood(e.target.value)}
            placeholder="Example: 2 eggs, 150g chicken breast, a bowl of rice..."
            style={{ width: "100%", resize: "vertical" }}
          />
          {error && <div className="err">{error}</div>}
          <button className="btn" type="submit" disabled={busy || !food.trim()}>
            {busy ? "SYSTEM ANALYZING FOOD..." : "Analyze & Add Food"}
          </button>
        </form>

        <button className="btn ghost mt" type="button" onClick={() => setManual(v => !v)}>
          {manual ? "Close Manual Entry" : "Enter Nutrition Manually"}
        </button>

        {manual && (
          <form onSubmit={addManual} className="mt">
            <div className="muted small">ENTER VALUES FROM YOUR FOOD LABEL OR TRACKER.</div>
            <div className="grid2">
              {["calories", "protein", "carbs", "fats"].map(k => (
                <div key={k}>
                  <label className="lb">{k} {k === "calories" ? "(kcal)" : "(g)"}</label>
                  <input style={fieldStyle} type="number" min="0" step="0.1"
                    value={manualData[k]}
                    onChange={e => setManualData(v => ({ ...v, [k]: e.target.value }))}
                    required />
                </div>
              ))}
            </div>
            <button className="btn" type="submit">Save Manual Entry</button>
          </form>
        )}
      </Win>

      <Win delay={120}>
        <div className="title">[ TODAY'S MANA LOG ]</div>
        {!todayLogs.length && <div className="muted small">NO FOOD ENTRIES REGISTERED TODAY.</div>}
        {todayLogs.map(item => (
          <div key={item.id} className="stat" style={{ alignItems: "center", gap: 10 }}>
            <div style={{ flex: 1 }}>
              <b>{item.name}</b>
              <div className="muted tiny">
                {Math.round(item.calories)} kcal · P {item.protein}g · C {item.carbs}g · F {item.fats}g
              </div>
            </div>
            <button className="btn red sm" onClick={() => onDelete(item.id)}>×</button>
          </div>
        ))}
      </Win>

      <Win delay={180}>
        <div className="title">[ NUTRITION HISTORY ]</div>
        {logs.length === 0
          ? <div className="muted small">YOUR FOOD HISTORY WILL APPEAR HERE.</div>
          : [...new Set(logs.map(x => x.date))].sort().reverse().slice(0, 7).map(date => {
              const day = logs.filter(x => x.date === date);
              const kcal = day.reduce((sum, x) => sum + number(x.calories), 0);
              return <div className="stat" key={date}><span>{date}</span><b>{Math.round(kcal)} kcal</b></div>;
            })}
      </Win>
    </div>
  );
}

export default function Home() {
  const [s, setS] = useState(DEFAULT_STATE);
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

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setS(normalizeState(JSON.parse(raw)));
    } catch (e) {
      console.error("Could not load saved player data:", e);
      setS(normalizeState(null));
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(normalizeState(s)));
    } catch (e) {
      console.error("Could not save player data:", e);
    }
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
    if (!ready || !s.profile) return;
    const today = todayKey();
    if (s.checkedDate === today) return;
    setS(prev => ({
      ...prev,
      checkedDate: today,
      quest: prev.quest && prev.quest.date !== today ? null : prev.quest,
      penalty: prev.penalty || (prev.checkedDate !== null && prev.lastDone !== prev.checkedDate),
    }));
  }, [now, ready, s.profile, s.checkedDate]);

  const headId = queue[0]?.id;
  useEffect(() => {
    if (!headId) return;
    const timer = setTimeout(() => setQueue(q => q.slice(1)), 2400);
    return () => clearTimeout(timer);
  }, [headId]);

  function notify(text, kind = "info") {
    if (s.sound) {
      try { sfx(kind === "level" ? "level" : kind === "warn" ? "warn" : "notify"); } catch {}
    }
    setQueue(q => [...q, { id: Math.random().toString(36).slice(2), text, kind }]);
  }

  if (!ready) return <div className="loading">SYSTEM LOADING...</div>;

  if (!s.profile) {
    return <>
      <Mana />
      <Awakening onDone={profile => {
        setS(normalizeState({ ...DEFAULT_STATE, profile, checkedDate: todayKey() }));
        notify("PLAYER AWAKENING COMPLETE. WELCOME, HUNTER.", "level");
      }} />
    </>;
  }

  const p = s.profile;
  const bmi = calcBMI(p.weight, p.height);
  const cat = bmiCategory(bmi);
  const rank = rankForLevel(s.level);
  const nr = nextRank(s.level);
  const need = xpNeeded(s.level);
  const pct = Math.min(100, Math.round(s.xp / Math.max(1, need) * 100));
  const doneToday = s.lastDone === todayKey();
  const items = s.quest?.items || [];
  const note = queue[0];
  const payload = { ...p, bmi, level: s.level, hunterRank: rank };

  async function callQuest(body) {
    const response = await fetch("/api/quest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "SYSTEM ERROR.");
    return result;
  }

  async function generate() {
    setLoading(true);
    setMsg("");
    try {
      const result = await callQuest({ mode: "generate", profile: payload, banned: s.banned });
      if (!Array.isArray(result.exercises)) throw new Error("INVALID QUEST RESPONSE FROM SERVER.");
      setS(prev => ({
        ...prev,
        quest: {
          date: todayKey(),
          source: result.source,
          items: result.exercises.map((e, i) => ({ ...normalizeItem(e, i), done: false })),
        },
      }));
      notify("DAILY QUEST HAS ARRIVED.");
    } catch (e) {
      setMsg(e.message || "QUEST GENERATION FAILED.");
    } finally {
      setLoading(false);
    }
  }

  async function replaceItem(target, why, banned) {
    setLoading(true);
    setMsg("");
    try {
      const result = await callQuest({
        mode: "replace", profile: payload, banned,
        exclude: items.map(i => i.name), target, reason: why,
      });
      if (!result.exercise) throw new Error("INVALID REPLACEMENT RESPONSE.");
      setS(prev => ({
        ...prev,
        banned,
        quest: prev.quest ? {
          ...prev.quest,
          items: prev.quest.items.map(i => i.id === target.id
            ? { ...normalizeItem(result.exercise), done: false }
            : i),
        } : prev.quest,
      }));
      notify(`EXERCISE REPLACED: ${result.exercise.name}`);
    } catch (e) {
      setS(prev => ({ ...prev, banned }));
      setMsg(e.message || "REPLACEMENT FAILED.");
      notify("REPLACEMENT FAILED.", "warn");
    } finally {
      setLoading(false);
    }
  }

  async function toggleBan(name) {
    if (s.banned.includes(name)) {
      setS(prev => ({ ...prev, banned: prev.banned.filter(x => x !== name) }));
      notify(`RESTRICTION LIFTED: ${name}`);
      return;
    }
    const banned = [...s.banned, name];
    setS(prev => ({ ...prev, banned }));
    notify(`RESTRICTION REGISTERED: ${name}`, "warn");
    const match = items.find(i => i.name === name && !i.done);
    if (match) await replaceItem(match, "Restricted exercise", banned);
  }

  function complete(id) {
    const item = items.find(i => i.id === id);
    if (!item || item.done) return;

    const oldLevel = s.level;
    const oldRank = rankForLevel(oldLevel);
    let level = s.level;
    let xp = s.xp + number(item.xp);
    let points = s.points;

    while (xp >= xpNeeded(level)) {
      xp -= xpNeeded(level);
      level += 1;
      points += 3;
    }

    const newItems = items.map(i => i.id === id ? { ...i, done: true } : i);
    const allDone = newItems.length > 0 && newItems.every(i => i.done);
    const newRank = rankForLevel(level);

    setS(prev => ({
      ...prev, level, xp, points,
      lastDone: allDone ? todayKey() : prev.lastDone,
      quest: prev.quest ? { ...prev.quest, items: newItems } : null,
    }));

    notify(allDone ? `DAILY QUEST CLEARED! +${item.xp} XP` : `QUEST COMPLETE: +${item.xp} XP`);
    if (level > oldLevel) notify(`LEVEL UP! LV ${oldLevel} → LV ${level}`, "level");
    if (newRank !== oldRank) {
      setRankUp(newRank);
      if (s.sound) { try { sfx("rank"); } catch {} }
    }
  }

  function spend(stat) {
    setS(prev => prev.points > 0 ? {
      ...prev,
      points: prev.points - 1,
      stats: { ...prev.stats, [stat]: number(prev.stats?.[stat], 0) + 1 },
    } : prev);
  }

  function changeEnv(env) {
    if (env === p.env) return;
    setS(prev => ({ ...prev, profile: { ...prev.profile, env }, quest: null }));
    notify(`ENVIRONMENT SWITCHED: ${env.toUpperCase()} MODE`);
  }

  function addFood(entry) {
    setS(prev => ({ ...prev, foodLogs: [...(prev.foodLogs || []), entry] }));
  }

  function deleteFood(id) {
    setS(prev => ({ ...prev, foodLogs: (prev.foodLogs || []).filter(x => x.id !== id) }));
  }

  function reset() {
    if (window.confirm("Erase ALL player data and re-awaken?")) {
      localStorage.removeItem(KEY);
      setS(normalizeState(null));
      setTab("status");
    }
  }

  function onAvatarFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return notify("PLEASE SELECT AN IMAGE.", "warn");

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext("2d");
        if (!ctx) return notify("AVATAR PROCESSING FAILED.", "warn");
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
        try {
          setS(prev => ({ ...prev, avatar: canvas.toDataURL("image/jpeg", 0.85) }));
          notify("HUNTER AVATAR REGISTERED.");
        } catch {
          notify("AVATAR COULD NOT BE SAVED. IMAGE MAY BE TOO LARGE.", "warn");
        }
      };
      img.onerror = () => notify("AVATAR REGISTRATION FAILED.", "warn");
      img.src = reader.result;
    };
    reader.onerror = () => notify("AVATAR FILE COULD NOT BE READ.", "warn");
    reader.readAsDataURL(file);
  }

  const remaining = msToMidnight(now);
  const timerPanel = (
    <Win red={!doneToday}>
      <div className="title">[ TIME REMAINING BEFORE PENALTY ZONE TRANSFER ]</div>
      <div className={`timer ${!doneToday ? "red" : ""}`}>{fmt(remaining)}</div>
      <div className="muted small" style={{ textAlign: "center", marginTop: 8 }}>
        {doneToday ? "DAILY QUEST CLEARED. PENALTY AVOIDED." : "WARNING: COMPLETE YOUR DAILY QUEST BEFORE THE DEADLINE."}
      </div>
    </Win>
  );

  return <>
    <Mana />

    {note && <div key={note.id} className={`notify ${note.kind === "warn" ? "red" : ""}`}>
      <div className="frame"><div className="body">
        <div className="head">[ ! SYSTEM NOTIFICATION ]</div>
        <div className="msg">{note.text}</div>
      </div></div>
    </div>}

    <div className="app">
      <div className="title" style={{ textAlign: "center", marginBottom: 14 }}>
        [ ! DAILY QUEST: PREPARATION TO BECOME STRONG ]
      </div>

      {s.penalty && <Win red>
        <div className="title">[ PENALTY QUEST ACTIVE ]</div>
        <div className="small">COMPLETE ALL PENALTY TASKS:</div>
        {penaltyItems(s.level).map(t => <div key={t} className="stat"><span>{t}</span></div>)}
        <button className="btn red mt" onClick={() => {
          setS(prev => ({ ...prev, penalty: false }));
          notify("PENALTY QUEST CLEARED.", "level");
        }}>Penalty Completed</button>
      </Win>}

      {tab === "status" && <div>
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
          <div className="bar"><div className="fill" style={{ width: `${pct}%` }} /></div>
          <div className="muted small mt">EXP {s.xp} / {need}</div>
          <div className="ranks">
            {RANKS.map((r, i) => <span key={r} className={`rk ${r === rank ? "on" : s.level >= RANK_LEVELS[i] ? "past" : ""}`}>{r}<small>LV {RANK_LEVELS[i]}+</small></span>)}
          </div>
          {nr && <div className="muted small mt">NEXT PROMOTION: {nr.rank}-RANK AT LEVEL {nr.at}</div>}
        </Win>

        {timerPanel}

        <Win>
          <div className="between">
            <div className="title">[ ABILITIES ]</div>
            <div className="xp">STAT POINTS: {s.points}</div>
          </div>
          {Object.keys(DEFAULT_STATE.stats).map(k => <div key={k} className="stat">
            <span>{k.toUpperCase()}</span>
            <span className="row" style={{ gap: 10 }}>
              <b>{number(s.stats?.[k], 10)}</b>
              <button className="btn sm" disabled={s.points < 1} onClick={() => spend(k)}>+</button>
            </span>
          </div>)}
          <div className="muted small mt">+3 STAT POINTS ARE GRANTED EVERY LEVEL UP.</div>
        </Win>

        <Win className="scan">
          <div className="title">[ SYSTEM BODY SCAN REPORT ]</div>
          <div className="line"><span>SUBJECT</span><span className="val">{p.name} / {p.gender}</span></div>
          <div className="line"><span>BMI</span><span className="val">{bmi}</span></div>
          <div className="line"><span>CLASSIFICATION</span><span className="val">{cat?.label || "Unavailable"}</span></div>
          <div className="line"><span>BODY STATUS</span><span className="val">{cat?.status || "Unavailable"}</span></div>
          <div className="line"><span>ENVIRONMENT</span><span className="val">{p.env === "gym" ? "GYM" : "HOME"}</span></div>
          <div className="line"><span>CONDITIONING</span><span className="val">{p.conditioning}</span></div>
          <div className="line"><span>PRIMARY OBJECTIVE</span><span className="val">{p.goal}</span></div>
          <div className="line"><span>TRAINING FREQUENCY</span><span className="val">{p.days} DAYS / WEEK</span></div>
          <div className="line"><span>RECOMMENDED SPLIT</span><span className="val">{splitFor(p.days)}</span></div>
        </Win>
      </div>}

      {tab === "quests" && <div>
        {timerPanel}
        {msg && <div className="err">{msg}</div>}
        <Win>
          <div className="title">[ DAILY QUEST: PREPARATION TO BECOME STRONG ]</div>
          {!s.quest
            ? <button className="btn" disabled={loading} onClick={generate}>{loading ? "THE SYSTEM IS COMPUTING..." : "Accept Daily Quest"}</button>
            : <div className="muted small">OBJECTIVES CLEARED: {items.filter(i => i.done).length} / {items.length}</div>}
          <div className="warnline">WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN APPROPRIATE PENALTY.</div>
        </Win>

        {items.map((it, idx) => <Win key={it.id} delay={idx * 60} className={`item ${it.done ? "done" : ""}`}>
          <div className="between"><span className="tag">{it.muscle}</span><span className="xp">+{it.xp} XP</span></div>
          <h3>{it.name}</h3>
          <div style={{ color: "#22d3ee", fontWeight: 700 }}>{it.sets} x {it.reps}</div>
          <div className="muted small">{it.tip}</div>
          {it.caloriesBurned > 0 && <div className="muted small">ESTIMATED CALORIES: {it.caloriesBurned} kcal</div>}
          <div className="grid2 mt">
            <button className="btn sm" disabled={it.done || loading} onClick={() => complete(it.id)}>{it.done ? "Cleared ✓" : "Complete"}</button>
            <button className="btn red sm" disabled={it.done || loading} onClick={() => { setReason("Too hard"); setAlsoBan(false); setSwap(it); }}>Swap / Cannot Do</button>
          </div>
        </Win>)}

        {s.quest && <Win>
          <div className="title">[ RESTRICTED / BANNED EXERCISES MANAGER ]</div>
          <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
        </Win>}
      </div>}

      {tab === "nutrition" && <NutritionPanel
        profile={p}
        logs={s.foodLogs || []}
        onAdd={addFood}
        onDelete={deleteFood}
        notify={notify}
      />}

      {tab === "system" && <div>
        <Win>
          <div className="title">[ SYSTEM SETTINGS ]</div>
          <label className="lb">Training Environment</label>
          <div className="seg">
            <button className={`opt ${p.env === "home" ? "on" : ""}`} onClick={() => changeEnv("home")}>Home Training</button>
            <button className={`opt ${p.env === "gym" ? "on" : ""}`} onClick={() => changeEnv("gym")}>Gym Training</button>
          </div>
          <label className="lb">System Sounds</label>
          <button className="btn" onClick={() => setS(prev => ({ ...prev, sound: !prev.sound }))}>SOUND: {s.sound ? "ON" : "OFF"}</button>
        </Win>
        <Win>
          <div className="title">[ EXERCISE LIBRARY / RESTRICTIONS ]</div>
          <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
        </Win>
        <button className="btn red" onClick={reset}>Reset Player / Re-Awaken</button>
      </div>}
    </div>

    {swap && <div className="overlay"><Win>
      <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
      <div className="bigtitle" style={{ fontSize: 16 }}>EXERCISE REPLACEMENT REQUEST</div>
      <div className="sub">STATE YOUR REASON FOR: {swap.name}</div>
      <div className="seg">
        {REASONS.map(r => <button key={r} className={`opt ${reason === r ? "on" : ""}`} onClick={() => { setReason(r); setAlsoBan(r === "Joint pain" || r === "No equipment"); }}>{r}</button>)}
      </div>
      <label className="lb" style={{ display: "flex", gap: 8, alignItems: "center", textTransform: "none" }}>
        <input type="checkbox" checked={alsoBan} onChange={e => setAlsoBan(e.target.checked)} />
        Permanently add to my Restricted List
      </label>
      <div className="grid2 mt">
        <button className="btn ghost" onClick={() => setSwap(null)}>Cancel</button>
        <button className="btn" disabled={loading} onClick={async () => {
          const target = swap;
          setSwap(null);
          const banned = alsoBan ? [...new Set([...s.banned, target.name])] : s.banned;
          await replaceItem(target, reason, banned);
        }}>Replace</button>
      </div>
    </Win></div>}

    {rankUp && <div className="rankup">
      <div className="rings"><i /><i /><i /></div>
      <div className="ru-inner">
        <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
        <div className="ru-title">RANK UP!</div>
        <div className="rankletter">{rankUp}</div>
        <div className="ru-sub">YOU HAVE BEEN PROMOTED TO {rankUp}-RANK HUNTER.</div>
        <button className="btn" onClick={() => setRankUp(null)}>Accept</button>
      </div>
    </div>}

    <div className="tabs">
      {[
        ["status", "STATUS"],
        ["quests", "QUESTS"],
        ["nutrition", "MANA FUEL"],
        ["system", "SYSTEM"],
      ].map(([key, label]) => <button key={key} className={`tab ${tab === key ? "on" : ""}`} onClick={() => { setTab(key); setMsg(""); }}>{label}</button>)}
    </div>
  </>;
}
