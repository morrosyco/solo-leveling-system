"use client";

import { useEffect, useState } from "react";
import { LIBRARY, MUSCLES } from "../lib/exercises";
import {
  RANKS, calcBMI, bmiCategory, splitFor, rankForLevel, startLevel,
  xpNeeded, todayKey, msToMidnight, fmt, penaltyItems,
} from "../lib/game";

const KEY = "solo-leveling-system-v1";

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
};

const FIT_RANKS = [
  ["E", "E-Rank (Beginner)"],
  ["D", "D-Rank (Lightly Active)"],
  ["C", "C-Rank (Intermediate)"],
  ["B", "B-Rank (Athletic)"],
];
const GOALS = ["Fat Loss", "Muscle Gain", "Endurance/Stamina"];
const REASONS = ["Too hard", "Joint pain", "No equipment", "Just don't want it"];

/* ---------- Banned exercises checklist ---------- */
function BanChecklist({ env, banned, toggle }) {
  return (
    <div className="scroll">
      {MUSCLES.map((m) => (
        <div key={m}>
          <div className="group">{m}</div>
          <div className="chips">
            {LIBRARY[env][m].map((name) => (
              <button
                key={name}
                type="button"
                className={"chip " + (banned.includes(name) ? "ban" : "")}
                onClick={() => toggle(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Player Awakening onboarding ---------- */
function Awakening({ onDone }) {
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [banned, setBanned] = useState([]);
  const [f, setF] = useState({
    name: "", gender: "Male", weight: "", height: "",
    env: "home", rank: "E", days: 3, goal: "Fat Loss",
  });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (n) => setBanned((b) => (b.includes(n) ? b.filter((x) => x !== n) : [...b, n]));

  function next() {
    setErr("");
    if (step === 0) {
      const w = Number(f.weight), h = Number(f.height);
      if (!f.name.trim()) return setErr("PLAYER NAME REQUIRED.");
      if (!(w >= 30 && w <= 300)) return setErr("WEIGHT INVALID. ENTER 30 - 300 KG.");
      if (!(h >= 100 && h <= 250)) return setErr("HEIGHT INVALID. ENTER 100 - 250 CM.");
    }
    setStep(step + 1);
  }

  function finish() {
    onDone(
      {
        name: f.name.trim(), gender: f.gender, weight: Number(f.weight), height: Number(f.height),
        env: f.env, rank: f.rank, days: f.days, goal: f.goal,
      },
      banned
    );
  }

  return (
    <div className="overlay">
      <div className="modal">
        <div className="alert">[ SYSTEM ]</div>
        <div className="sub">YOU HAVE BEEN CHOSEN. PLAYER AWAKENING - STEP {step + 1} / 4</div>
        {err && <div className="err">{err}</div>}

        {step === 0 && (
          <div>
            <label className="lb">Player Name</label>
            <input className="input" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Enter name" />
            <label className="lb">Gender</label>
            <div className="seg c2">
              {["Male", "Female"].map((g) => (
                <button key={g} className={"opt " + (f.gender === g ? "on" : "")} onClick={() => set("gender", g)}>{g}</button>
              ))}
            </div>
            <div className="grid2">
              <div>
                <label className="lb">Weight (kg)</label>
                <input className="input" type="number" inputMode="decimal" value={f.weight} onChange={(e) => set("weight", e.target.value)} />
              </div>
              <div>
                <label className="lb">Height (cm)</label>
                <input className="input" type="number" inputMode="decimal" value={f.height} onChange={(e) => set("height", e.target.value)} />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <label className="lb">Training Environment</label>
            <div className="seg">
              <button className={"opt " + (f.env === "home" ? "on" : "")} onClick={() => { set("env", "home"); setBanned([]); }}>
                Home Training (Bodyweight / Minimal Gear)
              </button>
              <button className={"opt " + (f.env === "gym" ? "on" : "")} onClick={() => { set("env", "gym"); setBanned([]); }}>
                Gym Training (Full Equipment)
              </button>
            </div>
            <label className="lb">Current Fitness Level</label>
            <div className="seg">
              {FIT_RANKS.map(([r, label]) => (
                <button key={r} className={"opt " + (f.rank === r ? "on" : "")} onClick={() => set("rank", r)}>{label}</button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <label className="lb">Training Days Per Week</label>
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

        {step === 3 && (
          <div>
            <label className="lb">Restricted / Banned Exercises ({f.env === "gym" ? "Gym" : "Home"})</label>
            <div className="muted small" style={{ marginBottom: 8 }}>
              Tap every exercise you cannot do (injury, pain, or missing gear). Banned items turn red.
            </div>
            <BanChecklist env={f.env} banned={banned} toggle={toggle} />
          </div>
        )}

        <div className="grid2 mt">
          {step > 0 ? <button className="btn ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          {step < 3 ? (
            <button className="btn" onClick={next}>Next</button>
          ) : (
            <button className="btn" onClick={finish}>Awaken</button>
          )}
        </div>
      </div>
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

  // Load / save (localStorage auto-save)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setS({ ...INITIAL, ...JSON.parse(raw) });
    } catch (e) {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }, [s, ready]);

  // Clock
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // New day check: clears old quest, triggers penalty if yesterday's quest was not completed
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

  if (!ready) return <div className="loading">SYSTEM LOADING...</div>;

  if (!s.profile) {
    return (
      <Awakening
        onDone={(profile, banned) =>
          setS({ ...INITIAL, profile, banned, level: startLevel(profile.rank), checkedDate: todayKey() })
        }
      />
    );
  }

  const p = s.profile;
  const bmi = calcBMI(p.weight, p.height);
  const cat = bmiCategory(bmi);
  const rank = rankForLevel(s.level);
  const need = xpNeeded(s.level);
  const pct = Math.min(100, Math.round((s.xp / need) * 100));
  const doneToday = s.lastDone === todayKey();
  const items = s.quest ? s.quest.items : [];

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

  async function generate() {
    setLoading(true);
    setMsg("");
    try {
      const j = await callQuest({ mode: "generate", profile: { ...p, bmi }, banned: s.banned });
      setS((prev) => ({
        ...prev,
        quest: { date: todayKey(), source: j.source, items: j.exercises.map((e) => ({ ...e, done: false })) },
      }));
    } catch (e) {
      setMsg(e.message);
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
    setLoading(true);
    setMsg("");
    const banned = alsoBan ? Array.from(new Set([...s.banned, target.name])) : s.banned;
    try {
      const j = await callQuest({
        mode: "replace",
        profile: { ...p, bmi },
        banned,
        exclude: items.map((i) => i.name),
        target,
        reason,
      });
      setS((prev) => ({
        ...prev,
        banned,
        quest: {
          ...prev.quest,
          items: prev.quest.items.map((i) => (i.id === target.id ? { ...j.exercise, done: false } : i)),
        },
      }));
    } catch (e) {
      setMsg(e.message);
    }
    setLoading(false);
  }

  function complete(id) {
    setS((prev) => {
      const it = prev.quest.items.find((i) => i.id === id);
      if (!it || it.done) return prev;
      let { level, xp, points } = prev;
      xp += it.xp;
      while (xp >= xpNeeded(level)) {
        xp -= xpNeeded(level);
        level += 1;
        points += 3;
      }
      const newItems = prev.quest.items.map((i) => (i.id === id ? { ...i, done: true } : i));
      const all = newItems.every((i) => i.done);
      return {
        ...prev, level, xp, points,
        lastDone: all ? todayKey() : prev.lastDone,
        quest: { ...prev.quest, items: newItems },
      };
    });
  }

  function spend(stat) {
    setS((prev) =>
      prev.points > 0
        ? { ...prev, points: prev.points - 1, stats: { ...prev.stats, [stat]: prev.stats[stat] + 1 } }
        : prev
    );
  }

  function toggleBan(name) {
    setS((prev) => ({
      ...prev,
      banned: prev.banned.includes(name) ? prev.banned.filter((x) => x !== name) : [...prev.banned, name],
    }));
  }

  function changeEnv(env) {
    if (env === p.env) return;
    setS((prev) => ({ ...prev, profile: { ...prev.profile, env }, quest: null }));
    setMsg("ENVIRONMENT CHANGED. GENERATE A NEW QUEST.");
  }

  function reset() {
    if (window.confirm("Erase ALL player data and re-awaken?")) {
      localStorage.removeItem(KEY);
      setS(INITIAL);
      setTab("status");
    }
  }

  const remaining = msToMidnight(now);

  const TimerPanel = (
    <div className={"panel " + (!doneToday ? "red" : "")}>
      <div className="title">[ TIME UNTIL MIDNIGHT ]</div>
      <div className={"timer " + (!doneToday ? "red" : "")}>{fmt(remaining)}</div>
      {doneToday ? (
        <div className="muted small" style={{ textAlign: "center", marginTop: 8 }}>
          DAILY QUEST COMPLETE. PENALTY AVOIDED.
        </div>
      ) : (
        <div className="warn">⚠ PENALTY QUEST WILL TRIGGER IF DAILY QUEST IS INCOMPLETE</div>
      )}
    </div>
  );

  const PenaltyPanel = s.penalty && (
    <div className="panel red">
      <div className="title">[ PENALTY QUEST ACTIVE ]</div>
      <div className="small" style={{ marginBottom: 8 }}>
        YOU FAILED YOUR PREVIOUS DAILY QUEST. COMPLETE ALL TASKS TO CLEAR THE PENALTY:
      </div>
      {penaltyItems(s.level).map((t) => (
        <div key={t} className="stat"><span>{t}</span></div>
      ))}
      <button className="btn red mt" onClick={() => setS((prev) => ({ ...prev, penalty: false }))}>
        Penalty Completed
      </button>
    </div>
  );

  return (
    <div className="app">
      {PenaltyPanel}

      {tab === "status" && (
        <div>
          <div className="panel">
            <div className="title">[ STATUS WINDOW ]</div>
            <div className="row">
              <div className="rankbig">{rank}</div>
              <div>
                <div className="name">{p.name}</div>
                <div className="muted small">LV {s.level} · {rank}-RANK HUNTER</div>
              </div>
            </div>
            <div className="bar"><div className="fill" style={{ width: pct + "%" }} /></div>
            <div className="muted small" style={{ marginTop: 6 }}>XP {s.xp} / {need}</div>
            <div className="ranks">
              {RANKS.map((r) => (
                <span key={r} className={"rk " + (r === rank ? "on" : "")}>{r}</span>
              ))}
            </div>
          </div>

          {TimerPanel}

          <div className="panel">
            <div className="between">
              <div className="title" style={{ marginBottom: 0 }}>[ STATS ]</div>
              <div className="xp">POINTS: {s.points}</div>
            </div>
            {Object.keys(s.stats).map((k) => (
              <div key={k} className="stat">
                <span>{k.toUpperCase()}</span>
                <span className="row">
                  <b>{s.stats[k]}</b>
                  <button className="btn sm" disabled={s.points < 1} onClick={() => spend(k)}>+</button>
                </span>
              </div>
            ))}
            <div className="muted small mt">+3 STAT POINTS PER LEVEL UP.</div>
          </div>

          <div className="panel scan">
            <div className="title">[ SYSTEM BODY SCAN REPORT ]</div>
            <div className="line"><span>SUBJECT</span><span className="val">{p.name} / {p.gender}</span></div>
            <div className="line"><span>BMI</span><span className="val">{bmi}</span></div>
            <div className="line"><span>CLASSIFICATION</span><span className="val">{cat.label}</span></div>
            <div className="line"><span>BODY STATUS</span><span className="val">{cat.status}</span></div>
            <div className="line"><span>ENVIRONMENT MODE</span><span className="val">{p.env === "gym" ? "GYM" : "HOME"}</span></div>
            <div className="line"><span>PRIMARY OBJECTIVE</span><span className="val">{p.goal}</span></div>
            <div className="line"><span>TRAINING FREQUENCY</span><span className="val">{p.days} DAYS / WEEK</span></div>
            <div className="line"><span>RECOMMENDED SPLIT</span><span className="val">{splitFor(p.days)}</span></div>
          </div>
        </div>
      )}

      {tab === "quests" && (
        <div>
          {TimerPanel}
          {msg && <div className="err">{msg}</div>}
          <div className="panel">
            <div className="title">[ DAILY QUEST ]</div>
            {!s.quest ? (
              <button className="btn" disabled={loading} onClick={generate}>
                {loading ? "THE SYSTEM IS COMPUTING..." : "Generate Daily Quest"}
              </button>
            ) : (
              <div className="muted small">
                {items.filter((i) => i.done).length} / {items.length} COMPLETE
                {s.quest.source && s.quest.source !== "gemini" ? " · BACKUP SYSTEM ONLINE" : ""}
              </div>
            )}
          </div>

          {loading && s.quest && <div className="muted small" style={{ textAlign: "center", marginBottom: 10 }}>THE SYSTEM IS COMPUTING...</div>}

          {items.map((it) => (
            <div key={it.id} className={"item " + (it.done ? "done" : "")}>
              <div className="between">
                <span className="tag">{it.muscle}</span>
                <span className="xp">+{it.xp} XP</span>
              </div>
              <h3>{it.name}</h3>
              <div className="cyan" style={{ color: "#22d3ee", margin: "4px 0" }}>{it.sets} x {it.reps}</div>
              <div className="muted small">{it.tip}</div>
              <div className="grid2 mt">
                <button className="btn sm" disabled={it.done || loading} onClick={() => complete(it.id)}>
                  {it.done ? "Cleared ✓" : "Complete"}
                </button>
                <button className="btn red sm" disabled={it.done || loading} onClick={() => openSwap(it)}>
                  Swap / Cannot Do
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "system" && (
        <div>
          {msg && <div className="err">{msg}</div>}
          <div className="panel">
            <div className="title">[ SYSTEM SETTINGS ]</div>
            <label className="lb">Training Environment</label>
            <div className="seg">
              <button className={"opt " + (p.env === "home" ? "on" : "")} onClick={() => changeEnv("home")}>
                Home Training (Bodyweight / Minimal Gear)
              </button>
              <button className={"opt " + (p.env === "gym" ? "on" : "")} onClick={() => changeEnv("gym")}>
                Gym Training (Full Equipment)
              </button>
            </div>
          </div>

          <div className="panel">
            <div className="title">[ EXERCISE LIBRARY / BANNED LIST ]</div>
            <div className="muted small" style={{ marginBottom: 8 }}>
              Tap to ban or un-ban. Banned exercises (red) will never be assigned. Showing {p.env === "gym" ? "GYM" : "HOME"} library.
            </div>
            <BanChecklist env={p.env} banned={s.banned} toggle={toggleBan} />
          </div>

          <button className="btn red" onClick={reset}>Reset Player / Re-Awaken</button>
        </div>
      )}

      {swap && (
        <div className="overlay">
          <div className="modal">
            <div className="alert">[ SYSTEM ]</div>
            <div className="sub">STATE REASON FOR REPLACING: {swap.name.toUpperCase()}</div>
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
              Permanently add to my Banned List
            </label>
            <div className="grid2 mt">
              <button className="btn ghost" onClick={() => setSwap(null)}>Cancel</button>
              <button className="btn" onClick={confirmSwap}>Replace</button>
            </div>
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
    </div>
  );
}
