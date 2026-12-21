
"use client";

import { useEffect, useState } from "react";
import { LIBRARY, MUSCLES } from "../lib/exercises";
import {
  RANKS,
  RANK_LEVELS,
  calcBMI,
  bmiCategory,
  splitFor,
  rankForLevel,
  nextRank,
  xpNeeded,
  todayKey,
  msToMidnight,
  fmt,
  penaltyItems,
} from "../lib/game";
import { sfx, initAudio } from "../lib/sfx";

const KEY = "solo-leveling-system-v1";

const DEFAULT_STATS = {
  Strength: 10,
  Agility: 10,
  Endurance: 10,
  Vitality: 10,
};

const DEFAULT_STATE = {
  profile: null,
  banned: [],
  level: 1,
  xp: 0,
  points: 0,
  stats: DEFAULT_STATS,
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

const DEFAULT_PROFILE = {
  name: "",
  gender: "Male",
  weight: 70,
  height: 170,
  env: "home",
  conditioning: "Beginner",
  days: 3,
  goal: "Fat Loss",
};

function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeProfile(profile) {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
    return null;
  }

  const merged = { ...DEFAULT_PROFILE, ...profile };

  const env = merged.env === "gym" ? "gym" : "home";
  const conditioning = CONDITIONING.some(([key]) => key === merged.conditioning)
    ? merged.conditioning
    : "Beginner";

  const days = Math.min(6, Math.max(2, Math.round(safeNumber(merged.days, 3))));

  return {
    ...merged,
    name: typeof merged.name === "string" ? merged.name : "",
    gender: merged.gender === "Female" ? "Female" : "Male",
    weight: safeNumber(merged.weight, 70),
    height: safeNumber(merged.height, 170),
    env,
    conditioning,
    days,
    goal: GOALS.includes(merged.goal) ? merged.goal : "Fat Loss",
  };
}

function normalizeQuestItem(item, index) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return null;
  }

  return {
    ...item,
    id: item.id ?? `restored-${index}`,
    name: typeof item.name === "string" ? item.name : "Exercise",
    muscle: typeof item.muscle === "string" ? item.muscle : "General",
    sets: item.sets ?? 1,
    reps: item.reps ?? "As instructed",
    tip: typeof item.tip === "string" ? item.tip : "",
    xp: Math.max(0, safeNumber(item.xp, 10)),
    caloriesBurned: Math.max(0, safeNumber(item.caloriesBurned, 0)),
    done: Boolean(item.done),
  };
}

function normalizeQuest(quest) {
  if (!quest || typeof quest !== "object" || Array.isArray(quest)) {
    return null;
  }

  const rawItems = Array.isArray(quest.items) ? quest.items : [];
  const items = rawItems
    .map((item, index) => normalizeQuestItem(item, index))
    .filter(Boolean);

  return {
    ...quest,
    date: typeof quest.date === "string" ? quest.date : todayKey(),
    source: typeof quest.source === "string" ? quest.source : "unknown",
    items,
  };
}

function normalizeState(saved) {
  const source =
    saved && typeof saved === "object" && !Array.isArray(saved)
      ? saved
      : {};

  const merged = {
    ...DEFAULT_STATE,
    ...source,
  };

  const oldProfile =
    merged.profile &&
    typeof merged.profile === "object" &&
    !Array.isArray(merged.profile)
      ? { ...merged.profile }
      : null;

  // Migrate the previous rank-based profile format.
  if (oldProfile && !oldProfile.conditioning && oldProfile.rank) {
    const oldRankMap = {
      E: "Beginner",
      D: "Casual",
      C: "Casual",
      B: "Athletic",
      A: "Athletic",
      S: "Athletic",
    };

    oldProfile.conditioning = oldRankMap[oldProfile.rank] || "Beginner";
    delete oldProfile.rank;
  }

  return {
    ...DEFAULT_STATE,
    ...merged,
    profile: normalizeProfile(oldProfile),
    banned: Array.isArray(merged.banned)
      ? merged.banned.filter((item) => typeof item === "string")
      : [],
    level: Math.max(1, Math.floor(safeNumber(merged.level, 1))),
    xp: Math.max(0, safeNumber(merged.xp, 0)),
    points: Math.max(0, safeNumber(merged.points, 0)),
    stats: {
      ...DEFAULT_STATS,
      ...(merged.stats && typeof merged.stats === "object" && !Array.isArray(merged.stats)
        ? merged.stats
        : {}),
    },
    quest: normalizeQuest(merged.quest),
    penalty: Boolean(merged.penalty),
    checkedDate:
      typeof merged.checkedDate === "string" ? merged.checkedDate : null,
    lastDone: typeof merged.lastDone === "string" ? merged.lastDone : null,
    avatar: typeof merged.avatar === "string" ? merged.avatar : null,
    sound: merged.sound !== false,
  };
}

/* ---------- Holographic window ---------- */

function Win({ children, red = false, delay = 0, className = "" }) {
  return (
    <div
      className={"wrap " + (red ? "red " : "") + className}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="win">
        <div className="inner">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Floating mana particles ---------- */

function Mana() {
  const [particles, setParticles] = useState([]);

  useEffect(() => {
    setParticles(
      Array.from({ length: 34 }, (_, index) => ({
        id: index,
        x: Math.random() * 100,
        size: 2 + Math.random() * 4,
        duration: 10 + Math.random() * 14,
        delay: -Math.random() * 20,
        sway: Math.random() * 70 - 35,
        purple: Math.random() < 0.3,
      }))
    );
  }, []);

  return (
    <div className="mana" aria-hidden="true">
      {particles.map((particle) => (
        <span
          key={particle.id}
          className={particle.purple ? "pp" : ""}
          style={{
            left: `${particle.x}%`,
            width: particle.size,
            height: particle.size,
            animationDuration: `${particle.duration}s`,
            animationDelay: `${particle.delay}s`,
            "--sway": `${particle.sway}px`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------- Restricted / Banned Exercises Manager ---------- */

function BanManager({ env, banned, onToggle, busy }) {
  const muscles = Array.isArray(MUSCLES) ? MUSCLES : [];
  const library = LIBRARY?.[env] ?? {};

  return (
    <div>
      <div className="muted small" style={{ marginBottom: 8 }}>
        TAP AN EXERCISE TO RESTRICT IT. RESTRICTED EXERCISES (RED) WILL NEVER
        BE ASSIGNED, AND ANY MATCHING QUEST IS REPLACED INSTANTLY.
        LIBRARY: {env === "gym" ? "GYM" : "HOME"}.
      </div>

      <div className="scroll">
        {muscles.map((muscle) => {
          const exercises = Array.isArray(library?.[muscle])
            ? library[muscle]
            : [];

          return (
            <div key={muscle}>
              <div className="group">{muscle}</div>

              <div className="chips">
                {exercises.map((name) => (
                  <button
                    key={name}
                    type="button"
                    disabled={busy}
                    className={`chip ${banned.includes(name) ? "ban" : ""}`}
                    onClick={() => onToggle(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Player Awakening ---------- */

function Awakening({ onDone }) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    gender: "Male",
    weight: "",
    height: "",
    env: "home",
    conditioning: "Beginner",
    days: 3,
    goal: "Fat Loss",
  });

  function setField(key, value) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function next() {
    setError("");

    if (step === 0) {
      const weight = Number(form.weight);
      const height = Number(form.height);

      if (!form.name.trim()) {
        setError("PLAYER NAME REQUIRED.");
        return;
      }

      if (!(weight >= 30 && weight <= 300)) {
        setError("WEIGHT INVALID. ENTER 30 - 300 KG.");
        return;
      }

      if (!(height >= 100 && height <= 250)) {
        setError("HEIGHT INVALID. ENTER 100 - 250 CM.");
        return;
      }
    }

    setStep((previous) => Math.min(2, previous + 1));
  }

  function finish() {
    onDone({
      name: form.name.trim(),
      gender: form.gender,
      weight: Number(form.weight),
      height: Number(form.height),
      env: form.env,
      conditioning: form.conditioning,
      days: form.days,
      goal: form.goal,
    });
  }

  return (
    <div className="overlay">
      <Win>
        <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
        <div className="bigtitle">PLAYER AWAKENING DETECTED</div>
        <div className="sub">
          YOU HAVE BEEN CHOSEN AS A PLAYER. REGISTER YOUR DATA. · STEP{" "}
          {step + 1} / 3
        </div>

        {error && <div className="err">{error}</div>}

        {step === 0 && (
          <div>
            <label className="lb">Player Name</label>
            <input
              className="input"
              value={form.name}
              onChange={(event) => setField("name", event.target.value)}
              placeholder="Enter name"
            />

            <label className="lb">Gender</label>
            <div className="seg c2">
              {["Male", "Female"].map((gender) => (
                <button
                  key={gender}
                  type="button"
                  className={`opt ${form.gender === gender ? "on" : ""}`}
                  onClick={() => setField("gender", gender)}
                >
                  {gender}
                </button>
              ))}
            </div>

            <div className="grid2">
              <div>
                <label className="lb">Weight (kg)</label>
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  value={form.weight}
                  onChange={(event) => setField("weight", event.target.value)}
                />
              </div>

              <div>
                <label className="lb">Height (cm)</label>
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  value={form.height}
                  onChange={(event) => setField("height", event.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <label className="lb">Training Environment</label>

            <div className="seg">
              <button
                type="button"
                className={`opt ${form.env === "home" ? "on" : ""}`}
                onClick={() => setField("env", "home")}
              >
                Home Training (Bodyweight / Minimal Gear)
              </button>

              <button
                type="button"
                className={`opt ${form.env === "gym" ? "on" : ""}`}
                onClick={() => setField("env", "gym")}
              >
                Gym Training (Full Equipment)
              </button>
            </div>

            <label className="lb">Starting Conditioning</label>

            <div className="seg">
              {CONDITIONING.map(([key, label, hint]) => (
                <button
                  key={key}
                  type="button"
                  className={`opt ${form.conditioning === key ? "on" : ""}`}
                  onClick={() => setField("conditioning", key)}
                >
                  {label}
                  <small>{hint}</small>
                </button>
              ))}
            </div>

            <div
              className="muted small mt"
              style={{ textAlign: "center" }}
            >
              ALL PLAYERS BEGIN AS LEVEL 1 · E-RANK HUNTER. RANK IS EARNED,
              NOT CHOSEN.
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <label className="lb">Training Days Per Week</label>

            <div className="seg c5">
              {[2, 3, 4, 5, 6].map((days) => (
                <button
                  key={days}
                  type="button"
                  className={`opt ${form.days === days ? "on" : ""}`}
                  onClick={() => setField("days", days)}
                >
                  {days}
                </button>
              ))}
            </div>

            <label className="lb">Primary Goal</label>

            <div className="seg">
              {GOALS.map((goal) => (
                <button
                  key={goal}
                  type="button"
                  className={`opt ${form.goal === goal ? "on" : ""}`}
                  onClick={() => setField("goal", goal)}
                >
                  {goal}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid2 mt">
          {step > 0 ? (
            <button
              type="button"
              className="btn ghost"
              onClick={() => setStep((previous) => previous - 1)}
            >
              Back
            </button>
          ) : (
            <span />
          )}

          {step < 2 ? (
            <button type="button" className="btn" onClick={next}>
              Next
            </button>
          ) : (
            <button type="button" className="btn" onClick={finish}>
              Awaken
            </button>
          )}
        </div>
      </Win>
    </div>
  );
}

/* ---------- Main app ---------- */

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

  // Load and safely normalize saved state.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);

      if (raw) {
        const saved = JSON.parse(raw);
        setS(normalizeState(saved));
      } else {
        setS(normalizeState(DEFAULT_STATE));
      }
    } catch (error) {
      console.error("Could not restore saved player data:", error);
      setS(normalizeState(DEFAULT_STATE));
    } finally {
      setReady(true);
    }
  }, []);

  // Save normalized state.
  useEffect(() => {
    if (!ready) return;

    try {
      const safeState = normalizeState(s);
      window.localStorage.setItem(KEY, JSON.stringify(safeState));
    } catch (error) {
      console.error("Could not save player data:", error);
    }
  }, [s, ready]);

  // Clock.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  // Unlock audio on the first tap.
  useEffect(() => {
    const unlock = () => {
      try {
        initAudio?.();
      } catch (error) {
        console.warn("Audio initialization failed:", error);
      }
    };

    window.addEventListener("pointerdown", unlock, { once: true });

    return () => {
      window.removeEventListener("pointerdown", unlock);
    };
  }, []);

  // New day: clear old quest and trigger penalty if yesterday was missed.
  useEffect(() => {
    if (!ready || !s.profile) return;

    const currentDate = todayKey();

    if (s.checkedDate === currentDate) return;

    setS((previous) => {
      const previousState = normalizeState(previous);

      if (previousState.checkedDate === currentDate) {
        return previousState;
      }

      return {
        ...previousState,
        checkedDate: currentDate,
        quest:
          previousState.quest?.date !== currentDate
            ? null
            : previousState.quest,
        penalty:
          previousState.penalty ||
          (previousState.checkedDate !== null &&
            previousState.lastDone !== previousState.checkedDate),
      };
    });
  }, [now, ready, s.profile, s.checkedDate]);

  // Notification banner timer.
  const headId = queue[0]?.id ?? null;

  useEffect(() => {
    if (!headId) return;

    const timer = window.setTimeout(() => {
      setQueue((previous) => previous.slice(1));
    }, 2400);

    return () => window.clearTimeout(timer);
  }, [headId]);

  function notify(text, kind = "info") {
    try {
      if (s.sound) {
        sfx?.(
          kind === "level"
            ? "level"
            : kind === "warn"
              ? "warn"
              : "notify"
        );
      }
    } catch (error) {
      console.warn("Notification sound failed:", error);
    }

    setQueue((previous) => [
      ...previous,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        text,
        kind,
      },
    ]);
  }

  async function callQuest(body) {
    const response = await fetch("/api/quest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    let result;

    try {
      result = await response.json();
    } catch {
      throw new Error("THE SYSTEM RETURNED AN INVALID RESPONSE.");
    }

    if (!response.ok) {
      throw new Error(
        typeof result?.error === "string"
          ? result.error
          : "SYSTEM ERROR."
      );
    }

    if (!result || typeof result !== "object") {
      throw new Error("THE SYSTEM RETURNED AN INVALID RESPONSE.");
    }

    return result;
  }

  if (!ready) {
    return <div className="loading">SYSTEM LOADING...</div>;
  }

  if (!s.profile) {
    return (
      <>
        <Mana />
        <Awakening
          onDone={(profile) => {
            setS(
              normalizeState({
                ...DEFAULT_STATE,
                profile,
                checkedDate: todayKey(),
              })
            );

            notify("PLAYER AWAKENING COMPLETE. WELCOME, HUNTER.", "level");
          }}
        />
      </>
    );
  }

  // Normalize again before rendering, so old or malformed data cannot
  // leave nested properties undefined.
  const safeState = normalizeState(s);
  const p = safeState.profile;

  if (!p) {
    return <div className="loading">SYSTEM LOADING...</div>;
  }

  const stats = safeState.stats;
  const banned = safeState.banned;
  const quest = safeState.quest;
  const items = Array.isArray(quest?.items) ? quest.items : [];

  const bmi = calcBMI(p.weight, p.height);
  const category = bmiCategory(bmi);
  const rank = rankForLevel(safeState.level);
  const next = nextRank(safeState.level);
  const requiredXp = xpNeeded(safeState.level);
  const percentage = Math.min(
    100,
    Math.round((safeState.xp / Math.max(1, requiredXp)) * 100)
  );

  const doneToday = safeState.lastDone === todayKey();
  const note = queue[0] ?? null;

  const payload = {
    ...p,
    bmi,
    level: safeState.level,
    hunterRank: rank,
  };

  async function generate() {
    if (loading) return;

    setLoading(true);
    setMsg("");

    try {
      const result = await callQuest({
        mode: "generate",
        profile: payload,
        banned,
      });

      if (!Array.isArray(result.exercises)) {
        throw new Error("THE SYSTEM DID NOT RETURN A VALID EXERCISE LIST.");
      }

      const newItems = result.exercises
        .map((exercise, index) =>
          normalizeQuestItem(
            {
              ...exercise,
              id: exercise?.id ?? `quest-${Date.now()}-${index}`,
              done: false,
            },
            index
          )
        )
        .filter(Boolean);

      if (newItems.length === 0) {
        throw new Error("NO VALID EXERCISES WERE RETURNED.");
      }

      setS((previous) => ({
        ...normalizeState(previous),
        quest: {
          date: todayKey(),
          source: result.source ?? "unknown",
          items: newItems,
        },
      }));

      notify("DAILY QUEST HAS ARRIVED.");
    } catch (error) {
      setMsg(error?.message || "QUEST GENERATION FAILED.");
    } finally {
      setLoading(false);
    }
  }

  // Replace one quest exercise.
  async function replaceItem(target, why, updatedBanned) {
    if (!target || loading) return;

    setLoading(true);
    setMsg("");

    try {
      const result = await callQuest({
        mode: "replace",
        profile: payload,
        banned: updatedBanned,
        exclude: items.map((item) => item.name).filter(Boolean),
        target,
        reason: why,
      });

      if (!result.exercise || typeof result.exercise !== "object") {
        throw new Error("THE SYSTEM DID NOT RETURN A VALID REPLACEMENT.");
      }

      const replacement = normalizeQuestItem(
        { ...result.exercise, done: false },
        0
      );

      if (!replacement) {
        throw new Error("THE REPLACEMENT EXERCISE IS INVALID.");
      }

      setS((previous) => {
        const normalized = normalizeState(previous);

        if (!normalized.quest) {
          return {
            ...normalized,
            banned: updatedBanned,
          };
        }

        return {
          ...normalized,
          banned: updatedBanned,
          quest: {
            ...normalized.quest,
            items: normalized.quest.items.map((item) =>
              item.id === target.id ? replacement : item
            ),
          },
        };
      });

      notify(`EXERCISE REPLACED: ${replacement.name}`);
    } catch (error) {
      setS((previous) => ({
        ...normalizeState(previous),
        banned: updatedBanned,
      }));

      setMsg(error?.message || "EXERCISE REPLACEMENT FAILED.");
      notify("REPLACEMENT FAILED.", "warn");
    } finally {
      setLoading(false);
    }
  }

  function openSwap(item) {
    if (!item) return;

    setReason("Too hard");
    setAlsoBan(false);
    setSwap(item);
  }

  async function confirmSwap() {
    if (!swap) return;

    const target = swap;
    const updatedBanned = alsoBan
      ? Array.from(new Set([...banned, target.name]))
      : banned;

    setSwap(null);

    await replaceItem(target, reason, updatedBanned);
  }

  async function toggleBan(name) {
    if (typeof name !== "string" || loading) return;

    if (banned.includes(name)) {
      setS((previous) => ({
        ...normalizeState(previous),
        banned: normalizeState(previous).banned.filter(
          (item) => item !== name
        ),
      }));

      notify(`RESTRICTION LIFTED: ${name}`);
      return;
    }

    const updatedBanned = [...banned, name];

    setS((previous) => ({
      ...normalizeState(previous),
      banned: updatedBanned,
    }));

    notify(`RESTRICTION REGISTERED: ${name}`, "warn");

    const matchingItem = items.find(
      (item) => item.name === name && !item.done
    );

    if (matchingItem) {
      await replaceItem(matchingItem, "Restricted exercise", updatedBanned);
    }
  }

  function complete(id) {
    const currentItems = items;
    const item = currentItems.find((entry) => entry.id === id);

    if (!item || item.done) return;

    const oldLevel = safeState.level;
    const oldRank = rankForLevel(oldLevel);

    let level = oldLevel;
    let xp = safeState.xp + item.xp;
    let points = safeState.points;

    while (xp >= xpNeeded(level)) {
      xp -= xpNeeded(level);
      level += 1;
      points += 3;
    }

    const updatedItems = currentItems.map((entry) =>
      entry.id === id ? { ...entry, done: true } : entry
    );

    const allComplete =
      updatedItems.length > 0 && updatedItems.every((entry) => entry.done);

    const newRank = rankForLevel(level);

    setS((previous) => {
      const normalized = normalizeState(previous);

      return {
        ...normalized,
        level,
        xp,
        points,
        lastDone: allComplete ? todayKey() : normalized.lastDone,
        quest: normalized.quest
          ? {
              ...normalized.quest,
              items: normalized.quest.items.map((entry) =>
                entry.id === id ? { ...entry, done: true } : entry
              ),
            }
          : null,
      };
    });

    notify(
      allComplete
        ? `DAILY QUEST CLEARED! +${item.xp} XP`
        : `QUEST COMPLETE: +${item.xp} XP`
    );

    if (level > oldLevel) {
      notify(
        `LEVEL UP! LV ${oldLevel} → LV ${level} · +${(level - oldLevel) * 3} STAT POINTS`,
        "level"
      );
    }

    if (newRank !== oldRank) {
      setRankUp(newRank);

      try {
        if (safeState.sound) sfx?.("rank");
      } catch (error) {
        console.warn("Rank-up sound failed:", error);
      }
    }
  }

  function spend(stat) {
    setS((previous) => {
      const normalized = normalizeState(previous);

      if (normalized.points <= 0) return normalized;
      if (!Object.prototype.hasOwnProperty.call(DEFAULT_STATS, stat)) {
        return normalized;
      }

      return {
        ...normalized,
        points: normalized.points - 1,
        stats: {
          ...DEFAULT_STATS,
          ...normalized.stats,
          [stat]: safeNumber(normalized.stats?.[stat], 0) + 1,
        },
      };
    });
  }

  function changeEnv(env) {
    if (env !== "home" && env !== "gym") return;
    if (env === p.env) return;

    setS((previous) => {
      const normalized = normalizeState(previous);

      return {
        ...normalized,
        profile: normalized.profile
          ? { ...normalized.profile, env }
          : null,
        quest: null,
      };
    });

    notify(`ENVIRONMENT SWITCHED: ${env === "gym" ? "GYM" : "HOME"} MODE`);
  }

  function reset() {
    if (window.confirm("Erase ALL player data and re-awaken?")) {
      try {
        window.localStorage.removeItem(KEY);
      } catch (error) {
        console.error("Could not clear saved data:", error);
      }

      setS(normalizeState(DEFAULT_STATE));
      setTab("status");
      setMsg("");
      setQueue([]);
      setSwap(null);
      setRankUp(null);
    }
  }

  // Avatar: select photo, center-crop, resize, and save.
  function onAvatarFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    if (!file.type?.startsWith("image/")) {
      notify("PLEASE SELECT AN IMAGE FILE.", "warn");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const image = new Image();

      image.onload = () => {
        try {
          const size = 256;
          const canvas = document.createElement("canvas");

          canvas.width = size;
          canvas.height = size;

          const context = canvas.getContext("2d");

          if (!context) {
            notify("AVATAR REGISTRATION FAILED.", "warn");
            return;
          }

          const minimum = Math.min(image.width, image.height);

          context.drawImage(
            image,
            (image.width - minimum) / 2,
            (image.height - minimum) / 2,
            minimum,
            minimum,
            0,
            0,
            size,
            size
          );

          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

          setS((previous) => ({
            ...normalizeState(previous),
            avatar: dataUrl,
          }));

          notify("HUNTER AVATAR REGISTERED.");
        } catch (error) {
          console.error("Avatar processing failed:", error);
          notify("AVATAR REGISTRATION FAILED.", "warn");
        }
      };

      image.onerror = () => {
        notify("AVATAR REGISTRATION FAILED.", "warn");
      };

      if (typeof reader.result === "string") {
        image.src = reader.result;
      }
    };

    reader.onerror = () => {
      notify("AVATAR FILE COULD NOT BE READ.", "warn");
    };

    reader.readAsDataURL(file);
  }

  const remaining = msToMidnight(now);

  const TimerPanel = (
    <Win red={!doneToday}>
      <div className="title">[ TIME REMAINING ]</div>

      <div className={`timer ${!doneToday ? "red" : ""}`}>
        {fmt(remaining)}
      </div>

      {doneToday ? (
        <div
          className="muted small"
          style={{ textAlign: "center", marginTop: 8 }}
        >
          DAILY QUEST CLEARED. PENALTY AVOIDED.
        </div>
      ) : (
        <div className="warn">
          WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN
          APPROPRIATE PENALTY
        </div>
      )}
    </Win>
  );

  return (
    <>
      <Mana />

      {note && (
        <div
          key={note.id}
          className={`notify ${note.kind === "warn" ? "red" : ""}`}
        >
          <div className="frame">
            <div className="body">
              <div className="head">[ ! SYSTEM NOTIFICATION ]</div>
              <div className="msg">{note.text}</div>
            </div>
          </div>
        </div>
      )}

      <div className="app">
        {safeState.penalty && (
          <Win red>
            <div className="title">[ PENALTY QUEST ACTIVE ]</div>

            <div className="small" style={{ marginBottom: 8 }}>
              YOU FAILED TO COMPLETE THE DAILY QUEST. THE PENALTY IS NOW
              ENFORCED. COMPLETE ALL TASKS TO SURVIVE:
            </div>

            {penaltyItems(safeState.level).map((task) => (
              <div key={task} className="stat">
                <span>{task}</span>
              </div>
            ))}

            <button
              type="button"
              className="btn red mt"
              onClick={() => {
                setS((previous) => ({
                  ...normalizeState(previous),
                  penalty: false,
                }));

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
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={onAvatarFile}
                  />

                  <div className="hex">
                    <div
                      className="hexin"
                      style={
                        safeState.avatar
                          ? { backgroundImage: `url(${safeState.avatar})` }
                          : undefined
                      }
                    >
                      {!safeState.avatar && "+"}
                    </div>
                  </div>

                  <div className="hexbadge">
                    <b>{rank}</b>
                  </div>
                </label>

                <div>
                  <div className="name">{p.name}</div>
                  <div className="rankline">
                    LV {safeState.level} · {rank}-RANK HUNTER
                  </div>
                  <div className="muted tiny">
                    TAP AVATAR TO CHANGE PHOTO
                  </div>
                </div>
              </div>

              <div className="bar">
                <div
                  className="fill"
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <div className="muted small" style={{ marginTop: 6 }}>
                EXP {safeState.xp} / {requiredXp}
              </div>

              <div className="ranks">
                {RANKS.map((currentRank, index) => (
                  <span
                    key={currentRank}
                    className={`rk ${
                      currentRank === rank
                        ? "on"
                        : safeState.level >= RANK_LEVELS[index]
                          ? "past"
                          : ""
                    }`}
                  >
                    {currentRank}
                    <small>LV {RANK_LEVELS[index]}+</small>
                  </span>
                ))}
              </div>

              {next && (
                <div className="muted small mt">
                  NEXT PROMOTION: {next.rank}-RANK AT LEVEL {next.at}
                </div>
              )}
            </Win>

            {TimerPanel}

            <Win delay={60}>
              <div className="between">
                <div className="title" style={{ marginBottom: 0 }}>
                  [ ABILITIES ]
                </div>
                <div className="xp">STAT POINTS: {safeState.points}</div>
              </div>

              {Object.keys(DEFAULT_STATS).map((key) => (
                <div key={key} className="stat">
                  <span>{key.toUpperCase()}</span>

                  <span className="row" style={{ gap: 10 }}>
                    <b>{safeNumber(stats?.[key], 0)}</b>

                    <button
                      type="button"
                      className="btn sm"
                      disabled={safeState.points < 1}
                      onClick={() => spend(key)}
                    >
                      +
                    </button>
                  </span>
                </div>
              ))}

              <div className="muted small mt">
                +3 STAT POINTS ARE GRANTED EVERY LEVEL UP.
              </div>
            </Win>

            <Win delay={120} className="scan">
              <div className="title">[ SYSTEM BODY SCAN REPORT ]</div>

              <div className="line">
                <span>SUBJECT</span>
                <span className="val">
                  {p.name} / {p.gender}
                </span>
              </div>

              <div className="line">
                <span>BMI</span>
                <span className="val">{bmi}</span>
              </div>

              <div className="line">
                <span>CLASSIFICATION</span>
                <span className="val">{category.label}</span>
              </div>

              <div className="line">
                <span>BODY STATUS</span>
                <span className="val">{category.status}</span>
              </div>

              <div className="line">
                <span>ENVIRONMENT MODE</span>
                <span className="val">
                  {p.env === "gym" ? "GYM" : "HOME"}
                </span>
              </div>

              <div className="line">
                <span>CONDITIONING</span>
                <span className="val">{p.conditioning}</span>
              </div>

              <div className="line">
                <span>PRIMARY OBJECTIVE</span>
                <span className="val">{p.goal}</span>
              </div>

              <div className="line">
                <span>TRAINING FREQUENCY</span>
                <span className="val">{p.days} DAYS / WEEK</span>
              </div>

              <div className="line">
                <span>RECOMMENDED SPLIT</span>
                <span className="val">{splitFor(p.days)}</span>
              </div>
            </Win>
          </div>
        )}

        {tab === "quests" && (
          <div>
            {TimerPanel}

            {msg && <div className="err">{msg}</div>}

            <Win delay={60}>
              <div className="title">
                [ DAILY QUEST: PREPARATION TO BECOME STRONG ]
              </div>

              {!quest ? (
                <div>
                  <div className="muted small" style={{ marginBottom: 12 }}>
                    PLAYER, A DAILY QUEST IS WAITING. ACCEPT IT AND GROW
                    STRONGER.
                  </div>

                  <button
                    type="button"
                    className="btn"
                    disabled={loading}
                    onClick={generate}
                  >
                    {loading
                      ? "THE SYSTEM IS COMPUTING..."
                      : "Accept Daily Quest"}
                  </button>
                </div>
              ) : (
                <div className="muted small">
                  OBJECTIVES CLEARED: {items.filter((item) => item.done).length}{" "}
                  / {items.length}
                  {quest.source && quest.source !== "gemini"
                    ? " · BACKUP SYSTEM ONLINE"
                    : ""}
                  {loading ? " · THE SYSTEM IS COMPUTING..." : ""}
                </div>
              )}

              <div className="warnline">
                WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN
                APPROPRIATE PENALTY.
              </div>
            </Win>

            {items.map((item, index) => (
              <Win
                key={item.id}
                delay={index * 70}
                className={`item ${item.done ? "done" : ""}`}
              >
                <div className="between">
                  <span className="tag">{item.muscle}</span>
                  <span className="xp">+{item.xp} XP</span>
                </div>

                <h3>{item.name}</h3>

                <div
                  style={{
                    color: "#22d3ee",
                    margin: "2px 0 4px",
                    fontWeight: 700,
                  }}
                >
                  {item.sets} x {item.reps}
                </div>

                <div className="muted small">{item.tip}</div>

                {item.caloriesBurned > 0 && (
                  <div className="muted small mt">
                    ESTIMATED CALORIES: {item.caloriesBurned} KCAL
                  </div>
                )}

                <div className="grid2 mt">
                  <button
                    type="button"
                    className="btn sm"
                    disabled={item.done || loading}
                    onClick={() => complete(item.id)}
                  >
                    {item.done ? "Cleared ✓" : "Complete"}
                  </button>

                  <button
                    type="button"
                    className="btn red sm"
                    disabled={item.done || loading}
                    onClick={() => openSwap(item)}
                  >
                    Swap / Cannot Do
                  </button>
                </div>
              </Win>
            ))}

            {quest && (
              <Win delay={items.length * 70}>
                <div className="title">
                  [ RESTRICTED / BANNED EXERCISES MANAGER ]
                </div>

                <BanManager
                  env={p.env}
                  banned={banned}
                  onToggle={toggleBan}
                  busy={loading}
                />
              </Win>
            )}
          </div>
        )}

        {tab === "system" && (
          <div>
            <Win>
              <div className="title">[ SYSTEM SETTINGS ]</div>

              <label className="lb" style={{ marginTop: 0 }}>
                Training Environment
              </label>

              <div className="seg">
                <button
                  type="button"
                  className={`opt ${p.env === "home" ? "on" : ""}`}
                  onClick={() => changeEnv("home")}
                >
                  Home Training (Bodyweight / Minimal Gear)
                </button>

                <button
                  type="button"
                  className={`opt ${p.env === "gym" ? "on" : ""}`}
                  onClick={() => changeEnv("gym")}
                >
                  Gym Training (Full Equipment)
                </button>
              </div>

              <label className="lb">System Sounds</label>

              <button
                type="button"
                className="btn"
                onClick={() =>
                  setS((previous) => ({
                    ...normalizeState(previous),
                    sound: !normalizeState(previous).sound,
                  }))
                }
              >
                SOUND: {safeState.sound ? "ON" : "OFF"}
              </button>
            </Win>

            <Win delay={60}>
              <div className="title">
                [ EXERCISE LIBRARY / RESTRICTIONS ]
              </div>

              <BanManager
                env={p.env}
                banned={banned}
                onToggle={toggleBan}
                busy={loading}
              />
            </Win>

            <button type="button" className="btn red" onClick={reset}>
              Reset Player / Re-Awaken
            </button>
          </div>
        )}
      </div>

      {swap && (
        <div className="overlay">
          <Win>
            <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>

            <div className="bigtitle" style={{ fontSize: 16 }}>
              EXERCISE REPLACEMENT REQUEST
            </div>

            <div className="sub">
              STATE YOUR REASON FOR: {swap.name}
            </div>

            <div className="seg">
              {REASONS.map((currentReason) => (
                <button
                  key={currentReason}
                  type="button"
                  className={`opt ${
                    reason === currentReason ? "on" : ""
                  }`}
                  onClick={() => {
                    setReason(currentReason);
                    setAlsoBan(
                      currentReason === "Joint pain" ||
                        currentReason === "No equipment"
                    );
                  }}
                >
                  {currentReason}
                </button>
              ))}
            </div>

            <label
              className="lb"
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                textTransform: "none",
                letterSpacing: 0,
              }}
            >
              <input
                type="checkbox"
                checked={alsoBan}
                onChange={(event) => setAlsoBan(event.target.checked)}
              />
              Permanently add to my Restricted List
            </label>

            <div className="grid2 mt">
              <button
                type="button"
                className="btn ghost"
                onClick={() => setSwap(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn"
                disabled={loading}
                onClick={confirmSwap}
              >
                Replace
              </button>
            </div>
          </Win>
        </div>
      )}

      {rankUp && (
        <div className="rankup">
          <div className="rings">
            <i />
            <i />
            <i />
          </div>

          <div className="ru-inner">
            <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
            <div className="ru-title">RANK UP!</div>
            <div className="rankletter">{rankUp}</div>

            <div className="ru-sub">
              YOU HAVE BEEN PROMOTED TO {rankUp}-RANK HUNTER.
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => setRankUp(null)}
            >
              Accept
            </button>
          </div>
        </div>
      )}

      <div className="tabs">
        {[
          ["status", "STATUS"],
          ["quests", "QUESTS"],
          ["system", "SYSTEM"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`tab ${tab === key ? "on" : ""}`}
            onClick={() => {
              setTab(key);
              setMsg("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
