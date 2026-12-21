"use client";

import { useEffect, useState } from "react";
import { LIBRARY, MUSCLES } from "../lib/exercises";
import {
  RANKS, RANK_LEVELS, calcBMI, bmiCategory, splitFor, rankForLevel, nextRank,
  xpNeeded, todayKey, msToMidnight, fmt, penaltyItems,
} from "../lib/game";
import { sfx, initAudio } from "../lib/sfx";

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
  avatar: null,
  sound: true,
};

const CONDITIONING = [
  ["Beginner", "Beginner", "Little or no training experience"],
  ["Casual", "Casual", "Occasionally active"],
  ["Athletic", "Athletic", "Trains regularly"],
];
const GOALS = ["Fat Loss", "Muscle Gain", "Endurance/Stamina"];
const REASONS = ["Too hard", "Joint pain", "No equipment", "Just don't want it"];

/* ---------- Holographic window ---------- */
function Win({ children, red, delay = 0, className = "" }) {
  return (
    <div className={"wrap " + (red ? "red " : "") + className} style={{ animationDelay: delay + "ms" }}>
      <div className="win">
        <div className="inner">{children}</div>
      </div>
    </div>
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

/* ---------- Player Awakening ---------- */
function Awakening({ onDone }) {
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [f, setF] = useState({
    name: "", gender: "Male", weight: "", height: "",
    env: "home", conditioning: "Beginner", days: 3, goal: "Fat Loss",
  });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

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
    onDone({
      name: f.name.trim(), gender: f.gender, weight: Number(f.weight), height: Number(f.height),
      env: f.env, conditioning: f.conditioning, days: f.days, goal: f.goal,
    });
  }

  return (
    <div className="overlay">
      <Win>
        <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
        <div className="bigtitle">PLAYER AWAKENING DETECTED</div>
        <div className="sub">YOU HAVE BEEN CHOSEN AS A PLAYER. REGISTER YOUR DATA. · STEP {step + 1} / 3</div>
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
            <div className="muted small mt" style={{ textAlign: "center" }}>
              ALL PLAYERS BEGIN AS LEVEL 1 · E-RANK HUNTER. RANK IS EARNED, NOT CHOSEN.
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

        <div className="grid2 mt">
          {step > 0 ? <button className="btn ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          {step < 2 ? (
            <button className="btn" onClick={next}>Next</button>
          ) : (
            <button className="btn" onClick={finish}>Awaken</button>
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

  // Load (with migration from the older version that stored a chosen rank)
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

  if (!ready) return <div className="loading">SYSTEM LOADING...</div>;

  if (!s.profile) {
    return (
      <>
        <Mana />
        <Awakening
          onDone={(profile) => {
            setS({ ...INITIAL, profile, checkedDate: todayKey(), sound: s.sound });
            notify("PLAYER AWAKENING COMPLETE. WELCOME, HUNTER.", "level");
          }}
        />
      </>
    );
  }

  const p = s.profile;
  const bmi = calcBMI(p.weight, p.height);
  const cat = bmiCategory(bmi);
  const rank = rankForLevel(s.level);
  const nr = nextRank(s.level);
  const need = xpNeeded(s.level);
  const pct = Math.min(100, Math.round((s.xp / need) * 100));
  const doneToday = s.lastDone === todayKey();
  const items = s.quest ? s.quest.items : [];
  const note = queue.length ? queue[0] : null;
  const payload = { ...p, bmi, level: s.level, hunterRank: rank };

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
      const j = await callQuest({ mode: "generate", profile: payload, banned: s.banned });
      setS((prev) => ({
        ...prev,
        quest: { date: todayKey(), source: j.source, items: j.exercises.map((e) => ({ ...e, done: false })) },
      }));
      notify("DAILY QUEST HAS ARRIVED.");
    } catch (e) {
      setMsg(e.message);
    }
    setLoading(false);
  }

  // Replace one quest exercise (used by Swap and by the Banned Manager)
  async function replaceItem(target, why, banned) {
    setLoading(true);
    setMsg("");
    try {
      const j = await callQuest({
        mode: "replace",
        profile: payload,
        banned,
        exclude: items.map((i) => i.name),
        target,
        reason: why,
      });
      setS((prev) => ({
        ...prev,
        banned,
        quest: {
          ...prev.quest,
          items: prev.quest.items.map((i) => (i.id === target.id ? { ...j.exercise, done: false } : i)),
        },
      }));
      notify(`EXERCISE REPLACED: ${j.exercise.name}`);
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
    const it = items.find((i) => i.id === id);
    if (!it || it.done) return;
    const oldLevel = s.level;
    const oldRank = rankForLevel(oldLevel);
    let level = s.level, xp = s.xp + it.xp, points = s.points;
    while (xp >= xpNeeded(level)) {
      xp -= xpNeeded(level);
      level += 1;
      points += 3;
    }
    const newItems = items.map((i) => (i.id === id ? { ...i, done: true } : i));
    const all = newItems.every((i) => i.done);
    const newRank = rankForLevel(level);
    setS((prev) => ({
      ...prev, level, xp, points,
      lastDone: all ? todayKey() : prev.lastDone,
      quest: { ...prev.quest, items: newItems },
    }));
    notify(all ? `DAILY QUEST CLEARED! +${it.xp} XP` : `QUEST COMPLETE: +${it.xp} XP`);
    if (level > oldLevel) notify(`LEVEL UP! LV ${oldLevel} → LV ${level} · +${(level - oldLevel) * 3} STAT POINTS`, "level");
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
    setS((prev) => ({ ...prev, profile: { ...prev.profile, env }, quest: null }));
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
    <Win red={!doneToday}>
      <div className="title">[ TIME REMAINING ]</div>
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
          <div className="frame">
            <div className="body">
              <div className="head">[ ! SYSTEM NOTIFICATION ]</div>
              <div className="msg">{note.text}</div>
            </div>
          </div>
        </div>
      )}

      <div className="app">
        {s.penalty && (
          <Win red>
            <div className="title">[ PENALTY QUEST ACTIVE ]</div>
            <div className="small" style={{ marginBottom: 8 }}>
              YOU FAILED TO COMPLETE THE DAILY QUEST. THE PENALTY IS NOW ENFORCED. COMPLETE ALL TASKS TO SURVIVE:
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
            <Win>
              <div className="title">[ STATUS ]</div>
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
                  <div className="rankline">LV {s.level} · {rank}-RANK HUNTER</div>
                  <div className="muted tiny">TAP AVATAR TO CHANGE PHOTO</div>
                </div>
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
              {nr && (
                <div className="muted small mt">NEXT PROMOTION: {nr.rank}-RANK AT LEVEL {nr.at}</div>
              )}
            </Win>

            {TimerPanel}

            <Win delay={60}>
              <div className="between">
                <div className="title" style={{ marginBottom: 0 }}>[ ABILITIES ]</div>
                <div className="xp">STAT POINTS: {s.points}</div>
              </div>
              {Object.keys(s.stats).map((k) => (
                <div key={k} className="stat">
                  <span>{k.toUpperCase()}</span>
                  <span className="row" style={{ gap: 10 }}>
                    <b>{s.stats[k]}</b>
                    <button className="btn sm" disabled={s.points < 1} onClick={() => spend(k)}>+</button>
                  </span>
                </div>
              ))}
              <div className="muted small mt">+3 STAT POINTS ARE GRANTED EVERY LEVEL UP.</div>
            </Win>

            <Win delay={120} className="scan">
              <div className="title">[ SYSTEM BODY SCAN REPORT ]</div>
              <div className="line"><span>SUBJECT</span><span className="val">{p.name} / {p.gender}</span></div>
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

            <Win delay={60}>
              <div className="title">[ DAILY QUEST: PREPARATION TO BECOME STRONG ]</div>
              {!s.quest ? (
                <div>
                  <div className="muted small" style={{ marginBottom: 12 }}>
                    PLAYER, A DAILY QUEST IS WAITING. ACCEPT IT AND GROW STRONGER.
                  </div>
                  <button className="btn" disabled={loading} onClick={generate}>
                    {loading ? "THE SYSTEM IS COMPUTING..." : "Accept Daily Quest"}
                  </button>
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
                <div className="between">
                  <span className="tag">{it.muscle}</span>
                  <span className="xp">+{it.xp} XP</span>
                </div>
                <h3>{it.name}</h3>
                <div style={{ color: "#22d3ee", margin: "2px 0 4px", fontWeight: 700 }}>{it.sets} x {it.reps}</div>
                <div className="muted small">{it.tip}</div>
                <div className="grid2 mt">
                  <button className="btn sm" disabled={it.done || loading} onClick={() => complete(it.id)}>
                    {it.done ? "Cleared ✓" : "Complete"}
                  </button>
                  <button className="btn red sm" disabled={it.done || loading} onClick={() => openSwap(it)}>
                    Swap / Cannot Do
                  </button>
                </div>
              </Win>
            ))}

            {s.quest && (
              <Win delay={items.length * 70}>
                <div className="title">[ RESTRICTED / BANNED EXERCISES MANAGER ]</div>
                <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
              </Win>
            )}
          </div>
        )}

        {tab === "system" && (
          <div>
            <Win>
              <div className="title">[ SYSTEM SETTINGS ]</div>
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
