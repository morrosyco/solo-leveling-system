"use client";

import { useEffect, useState } from "react";
import { LIBRARY, MUSCLES } from "../lib/exercises";
import {
  RANKS, RANK_LEVELS, calcBMI, bmiCategory, splitFor, rankForLevel,
  nextRank, xpNeeded, todayKey, msToMidnight, fmt, penaltyItems,
  calculateNutrition,
} from "../lib/game";
import { sfx, initAudio } from "../lib/sfx";

const KEY = "solo-leveling-system-v4";
const LEGACY_KEY = "solo-leveling-system-v1";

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
  language: "en",
  foodLogs: [],
  favoriteMeals: [],
  weightLogs: [],
  targetMuscles: ["Full Body"],
  focusDate: null,
};

const CONDITIONING = [
  ["Beginner", "Beginner", "Little or no training experience"],
  ["Casual", "Casual", "Occasionally active"],
  ["Athletic", "Athletic", "Trains regularly"],
];

const GOALS = ["Fat Loss", "Muscle Gain", "Endurance/Stamina"];
const REASONS = ["Too hard", "Joint pain", "No equipment", "Just don't want it"];

const MUSCLE_OPTIONS = [
  { id: "Chest", label: "CHEST", icon: "chest", detail: "Pectorals · Upper / Mid / Lower" },
  { id: "Back", label: "BACK", icon: "back", detail: "Lats · Traps · Rhomboids" },
  { id: "Shoulders", label: "SHOULDERS", icon: "shoulders", detail: "Front · Side · Rear delts" },
  { id: "Arms", label: "ARMS", icon: "arms", detail: "Biceps · Triceps" },
  { id: "Legs & Glutes", label: "LEGS & GLUTES", icon: "legs", detail: "Quads · Hamstrings · Glutes" },
  { id: "Core & Abs", label: "CORE & ABS", icon: "core", detail: "Abs · Obliques · Stability" },
];

const LANGUAGES = ["en", "ar", "fr", "es"];

const WORDS = {
  en: {
    status: "STATUS", quests: "QUESTS", nutrition: "MANA FUEL", system: "SYSTEM",
    settings: "SYSTEM SETTINGS", close: "CLOSE", save: "SAVE CHANGES",
    name: "Player Name", age: "Age", weight: "Weight (kg)", height: "Height (cm)",
    language: "Language", environment: "Training Environment", home: "Home Training",
    gym: "Gym Training", goal: "Primary Goal", days: "Training Days Per Week",
    sound: "System Sounds", export: "Export Save Data", reset: "Reset Player / Re-Awaken",
    target: "TARGET FOCUS", selectTarget: "SELECT TARGET MUSCLE FOCUS",
    synchronization: "[ ! TARGET MUSCLE SYNCHRONIZATION ]",
    selected: "SELECTED", fullBody: "FULL BODY", accept: "CONFIRM TARGETS",
    quest: "DAILY QUEST", generate: "Accept Daily Quest", complete: "Complete",
    swap: "Swap / Cannot Do", bmr: "BMR", tdee: "TDEE", calorieTarget: "DAILY CALORIE TARGET",
    favorites: "FAVORITE MEALS", addFavorite: "Save as Favorite", logFavorite: "Log Meal",
    weightHistory: "WEIGHT HISTORY", banned: "EXERCISE RESTRICTIONS",
  },
  fr: {
    status: "STATUT", quests: "QUÊTES", nutrition: "MANA & NUTRITION", system: "SYSTÈME",
    settings: "PARAMÈTRES", close: "FERMER", save: "ENREGISTRER",
    name: "Nom du joueur", age: "Âge", weight: "Poids (kg)", height: "Taille (cm)",
    language: "Langue", environment: "Environnement", home: "Entraînement à domicile",
    gym: "Salle de sport", goal: "Objectif principal", days: "Jours d'entraînement par semaine",
    sound: "Sons du système", export: "Exporter les données", reset: "Réinitialiser le joueur",
    target: "CIBLE DU JOUR", selectTarget: "CHOISIR LES MUSCLES CIBLES",
    synchronization: "[ ! SYNCHRONISATION DES MUSCLES ]",
    selected: "SÉLECTIONNÉS", fullBody: "CORPS ENTIER", accept: "CONFIRMER",
    quest: "QUÊTE DU JOUR", generate: "Accepter la quête", complete: "Terminer",
    swap: "Remplacer / Impossible", bmr: "MB", tdee: "DÉPENSE TOTALE",
    calorieTarget: "OBJECTIF CALORIQUE", favorites: "REPAS FAVORIS",
    addFavorite: "Ajouter aux favoris", logFavorite: "Ajouter au journal",
    weightHistory: "HISTORIQUE DU POIDS", banned: "EXERCICES INTERDITS",
  },
  es: {
    status: "ESTADO", quests: "MISIONES", nutrition: "MANA Y NUTRICIÓN", system: "SISTEMA",
    settings: "AJUSTES", close: "CERRAR", save: "GUARDAR CAMBIOS",
    name: "Nombre del jugador", age: "Edad", weight: "Peso (kg)", height: "Altura (cm)",
    language: "Idioma", environment: "Entorno de entrenamiento", home: "Entrenamiento en casa",
    gym: "Gimnasio", goal: "Objetivo principal", days: "Días de entrenamiento por semana",
    sound: "Sonidos del sistema", export: "Exportar datos", reset: "Reiniciar jugador",
    target: "OBJETIVO MUSCULAR", selectTarget: "SELECCIONAR MÚSCULOS OBJETIVO",
    synchronization: "[ ! SINCRONIZACIÓN MUSCULAR ]",
    selected: "SELECCIONADOS", fullBody: "CUERPO COMPLETO", accept: "CONFIRMAR OBJETIVOS",
    quest: "MISIÓN DIARIA", generate: "Aceptar misión", complete: "Completar",
    swap: "Cambiar / No puedo", bmr: "TMB", tdee: "GASTO TOTAL",
    calorieTarget: "OBJETIVO DE CALORÍAS", favorites: "COMIDAS FAVORITAS",
    addFavorite: "Guardar favorito", logFavorite: "Registrar comida",
    weightHistory: "HISTORIAL DE PESO", banned: "EJERCICIOS RESTRINGIDOS",
  },
  ar: {
    status: "الحالة", quests: "المهام", nutrition: "التغذية", system: "النظام",
    settings: "إعدادات النظام", close: "إغلاق", save: "حفظ التغييرات",
    name: "اسم اللاعب", age: "العمر", weight: "الوزن (كغ)", height: "الطول (سم)",
    language: "اللغة", environment: "بيئة التدريب", home: "التدريب المنزلي",
    gym: "النادي الرياضي", goal: "الهدف الرئيسي", days: "أيام التدريب أسبوعياً",
    sound: "أصوات النظام", export: "تصدير البيانات", reset: "إعادة ضبط اللاعب",
    target: "التركيز العضلي", selectTarget: "اختر العضلات المستهدفة",
    synchronization: "[ ! مزامنة العضلات المستهدفة ]",
    selected: "المحدد", fullBody: "الجسم بالكامل", accept: "تأكيد الاختيار",
    quest: "المهمة اليومية", generate: "قبول المهمة", complete: "إكمال",
    swap: "استبدال / لا أستطيع", bmr: "معدل الأيض الأساسي", tdee: "الاحتياج اليومي",
    calorieTarget: "هدف السعرات", favorites: "الوجبات المفضلة",
    addFavorite: "حفظ كمفضلة", logFavorite: "إضافة للسجل",
    weightHistory: "سجل الوزن", banned: "التمارين المحظورة",
  },
};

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
    age: Math.min(100, Math.max(13, number(profile.age, 25))),
    weight: number(profile.weight, 70),
    height: number(profile.height, 170),
    gender: profile.gender === "Female" ? "Female" : "Male",
    env: String(profile.env || "").toLowerCase() === "gym" ? "gym" : "home",
    conditioning: ["Beginner", "Casual", "Athletic"].includes(profile.conditioning)
      ? profile.conditioning : rankMap[oldRank] || "Beginner",
    days: Math.min(7, Math.max(1, number(profile.days, 3))),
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
    rpe: item.rpe ?? 8,
    tempo: item.tempo || "2-0-1",
    restSeconds: Math.max(0, number(item.restSeconds, 90)),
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
          ? merged.quest.items.map(normalizeItem).filter(Boolean) : [],
      } : null;

  const targets = Array.isArray(merged.targetMuscles) && merged.targetMuscles.length
    ? merged.targetMuscles : ["Full Body"];

  return {
    ...merged,
    profile: normalizeProfile(merged.profile),
    banned: Array.isArray(merged.banned) ? merged.banned.filter(x => typeof x === "string") : [],
    level: Math.max(1, number(merged.level, 1)),
    xp: Math.max(0, number(merged.xp, 0)),
    points: Math.max(0, number(merged.points, 0)),
    stats: { ...DEFAULT_STATE.stats, ...(merged.stats || {}) },
    quest,
    penalty: Boolean(merged.penalty),
    sound: merged.sound !== false,
    language: LANGUAGES.includes(merged.language) ? merged.language : "en",
    foodLogs: Array.isArray(merged.foodLogs) ? merged.foodLogs.filter(x => x && typeof x === "object") : [],
    favoriteMeals: Array.isArray(merged.favoriteMeals) ? merged.favoriteMeals.filter(x => x && typeof x === "object") : [],
    weightLogs: Array.isArray(merged.weightLogs) ? merged.weightLogs.filter(x => x && typeof x === "object") : [],
    targetMuscles: targets.includes("Full Body") ? ["Full Body"] : targets.slice(0, 3),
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
      id: i, x: Math.random() * 100, size: 2 + Math.random() * 4,
      duration: 10 + Math.random() * 14, delay: -Math.random() * 20,
    })));
  }, []);
  return <div className="mana" aria-hidden="true">
    {particles.map(p => <span key={p.id} style={{
      left: `${p.x}%`, width: p.size, height: p.size,
      animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s`,
    }} />)}
  </div>;
}

function MuscleIcon({ type }) {
  const paths = {
    chest: <><path d="M22 17c-5-7-13-5-15 2l-2 9 12 5 3-8 3 8 12-5-2-9c-2-7-10-9-15-2Z" /><path d="M22 17v16M7 23l10 5m20-5-10 5" /></>,
    back: <><path d="M14 8 9 14l-3 16 10 7 6-8 6 8 10-7-3-16-5-6-8 8-8-8Z" /><path d="m14 8 8 8 8-8M22 16v20" /></>,
    shoulders: <><path d="M22 15c-4-8-13-7-16 0l-3 8 9 5 7-8 3-5Zm0 0c4-8 13-7 16 0l3 8-9 5-7-8-3-5Z" /><path d="M22 15v19" /></>,
    arms: <><path d="M12 9c-2 4-2 9 1 12l-4 9 6 5 8-13 8 13 6-5-4-9c3-3 3-8 1-12l-6 3-5 8-5-8-6-3Z" /><path d="m15 21 7 3 7-3" /></>,
    legs: <><path d="M13 5h8l-1 14-5 17-8-2 4-17 2-12Zm18 0h-8l1 14 5 17 8-2-4-17-2-12Z" /><path d="M12 20h8m4 0h8" /></>,
    core: <><path d="M14 5h16l3 10-4 22H13L9 15l5-10Z" /><path d="M22 8v27M14 16h16M15 24h14" /></>,
  };
  return <svg viewBox="0 0 44 44" className="muscle-svg" role="img" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[type] || paths.core}
    </g>
  </svg>;
}

function MuscleSelector({ selected, onChange, onConfirm, onClose, t }) {
  const isFull = selected.includes("Full Body");
  const toggle = (muscle) => {
    if (muscle === "Full Body") {
      onChange(["Full Body"]);
      return;
    }
    const next = selected.filter(x => x !== "Full Body");
    if (next.includes(muscle)) onChange(next.filter(x => x !== muscle));
    else if (next.length < 3) onChange([...next, muscle]);
  };

  return (
    <div className="overlay focus-overlay">
      <Win className="focus-modal">
        <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
        <div className="bigtitle">{t.synchronization}</div>
        <div className="sub">{t.selectTarget}</div>
        <div className="focus-counter">
          {t.selected}: <b>{isFull ? "FULL BODY" : `${selected.length} / 3 MUSCLES`}</b>
        </div>
        <div className="muscle-grid">
          {MUSCLE_OPTIONS.map(m => {
            const active = selected.includes(m.id);
            const locked = !active && !isFull && selected.length >= 3;
            return (
              <button type="button" key={m.id}
                className={`muscle-card ${active ? "selected" : ""} ${locked ? "locked" : ""}`}
                disabled={locked}
                onClick={() => toggle(m.id)}>
                <MuscleIcon type={m.icon} />
                <b>{m.label}</b>
                <small>{m.detail}</small>
                <span className="muscle-check">{active ? "✓ SYNCHRONIZED" : locked ? "LOCKED" : "SELECT"}</span>
              </button>
            );
          })}
        </div>
        <button type="button" className={`muscle-card full-body-card ${isFull ? "selected" : ""}`}
          onClick={() => toggle("Full Body")}>
          <div className="full-body-mark">✦</div>
          <b>{t.fullBody} · MASTER OPTION</b>
          <small>Squat / Hinge · Upper Push · Upper Pull · Core Finisher</small>
          <span className="muscle-check">{isFull ? "✓ MASTER SYNCHRONIZED" : "SELECT MASTER OPTION"}</span>
        </button>
        <div className="grid2 mt">
          {onClose && <button type="button" className="btn ghost" onClick={onClose}>{t.close}</button>}
          <button type="button" className="btn" disabled={!selected.length} onClick={onConfirm}>{t.accept}</button>
        </div>
      </Win>
    </div>
  );
}

function BanManager({ env, banned, onToggle, busy }) {
  const library = LIBRARY?.[env] || {};
  return <div>
    <div className="muted small" style={{ marginBottom: 8 }}>
      TAP AN EXERCISE TO RESTRICT IT. RESTRICTED EXERCISES WILL NOT BE ASSIGNED.
    </div>
    <div className="scroll">
      {(Array.isArray(MUSCLES) ? MUSCLES : []).map(m => <div key={m}>
        <div className="group">{m}</div>
        <div className="chips">
          {(Array.isArray(library[m]) ? library[m] : []).map(name => (
            <button key={name} type="button" disabled={busy}
              className={`chip ${banned.includes(name) ? "ban" : ""}`}
              onClick={() => onToggle(name)}>{name}</button>
          ))}
        </div>
      </div>)}
    </div>
  </div>;
}

function Awakening({ onDone }) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [f, setF] = useState({
    name: "", gender: "Male", age: "", weight: "", height: "",
    env: "home", conditioning: "Beginner", days: 3, goal: "Fat Loss",
  });
  const change = (k, v) => setF(old => ({ ...old, [k]: v }));

  function next() {
    setError("");
    if (step === 0) {
      const w = Number(f.weight), h = Number(f.height), age = Number(f.age);
      if (!f.name.trim()) return setError("PLAYER NAME REQUIRED.");
      if (!(age >= 13 && age <= 100)) return setError("AGE INVALID. ENTER 13 - 100.");
      if (!(w >= 30 && w <= 300)) return setError("WEIGHT INVALID. ENTER 30 - 300 KG.");
      if (!(h >= 100 && h <= 250)) return setError("HEIGHT INVALID. ENTER 100 - 250 CM.");
    }
    setStep(s => s + 1);
  }

  return <div className="overlay"><Win>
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
        <div><label className="lb">Age</label><input className="input" type="number" min="13" max="100" value={f.age} onChange={e => change("age", e.target.value)} /></div>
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
        {[1, 2, 3, 4, 5, 6, 7].map(d => <button key={d} className={`opt ${f.days === d ? "on" : ""}`} onClick={() => change("days", d)}>{d}</button>)}
      </div>
      <label className="lb">Primary Goal</label>
      <div className="seg">
        {GOALS.map(g => <button key={g} className={`opt ${f.goal === g ? "on" : ""}`} onClick={() => change("goal", g)}>{g}</button>)}
      </div>
    </>}
    <div className="grid2 mt">
      {step > 0 ? <button className="btn ghost" onClick={() => setStep(s => s - 1)}>Back</button> : <span />}
      {step < 2 ? <button className="btn" onClick={next}>Next</button> :
        <button className="btn" onClick={() => onDone({
          name: f.name.trim(), gender: f.gender, age: Number(f.age),
          weight: Number(f.weight), height: Number(f.height), env: f.env,
          conditioning: f.conditioning, days: f.days, goal: f.goal,
        })}>Awaken</button>}
    </div>
  </Win></div>;
}

function NutritionPanel({ profile, logs, favorites, onAdd, onDelete, onFavorite, onLogFavorite, notify, language }) {
  const [food, setFood] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState(false);
  const [manualData, setManualData] = useState({ calories: "", protein: "", carbs: "", fats: "" });
  const t = WORDS[language] || WORDS.en;
  const today = todayKey();
  const todayLogs = logs.filter(x => x.date === today);
  const totals = todayLogs.reduce((a, x) => ({
    calories: a.calories + number(x.calories),
    protein: a.protein + number(x.protein),
    carbs: a.carbs + number(x.carbs),
    fats: a.fats + number(x.fats),
  }), { calories: 0, protein: 0, carbs: 0, fats: 0 });

  const targets = calculateNutrition(profile);
  const calorieTarget = Math.max(1, number(targets.calories, 2000));
  const progress = Math.min(100, Math.round((totals.calories / calorieTarget) * 100));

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
          mode: "food", meal: food.trim(), food: food.trim(), text: food.trim(),
          profile: { ...profile, language },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "FOOD ANALYSIS FAILED.");
      const data = result.food || result.nutrition || result;
      const items = Array.isArray(data.items) ? data.items : [];
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        date: todayKey(),
        name: String(data.name || data.meal || data.food || food.trim()),
        calories: Math.max(0, number(data.calories ?? data.kcal)),
        protein: Math.max(0, number(data.protein)),
        carbs: Math.max(0, number(data.carbs)),
        fats: Math.max(0, number(data.fats ?? data.fat)),
        items,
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
      date: todayKey(), name: food.trim() || "Manual food entry",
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

  return <div>
    <Win>
      <div className="title">[ NUTRITION & MANA FUEL ]</div>
      <div className="muted small">YOUR DAILY ENERGY AND NUTRIENT STATUS</div>
      <div className="grid2 mt">
        <div className="stat"><span>{t.bmr}</span><b>{targets.bmr} kcal</b></div>
        <div className="stat"><span>{t.tdee}</span><b>{targets.tdee} kcal</b></div>
      </div>
      <div className="stat"><span>{t.calorieTarget}</span><b>{targets.calories} kcal</b></div>
      <div className="stat"><span>PROTEIN TARGET</span><b>{targets.protein} g</b></div>
      <div className="bar" style={{ marginTop: 14 }}><div className="fill" style={{ width: `${progress}%` }} /></div>
      <div className="between small mt"><span>ENERGY CONSUMED</span><b>{Math.round(totals.calories)} / {targets.calories} kcal</b></div>
      <div className="grid2 mt">
        <div className="stat"><span>PROTEIN</span><b>{totals.protein.toFixed(1)} g</b></div>
        <div className="stat"><span>CARBS</span><b>{totals.carbs.toFixed(1)} g</b></div>
        <div className="stat"><span>FATS</span><b>{totals.fats.toFixed(1)} g</b></div>
        <div className="stat"><span>REMAINING</span><b>{Math.round(targets.calories - totals.calories)} kcal</b></div>
      </div>
      <p className="muted tiny mt">BMR and TDEE are estimates based on your age, sex, height, weight and weekly training frequency.</p>
    </Win>

    <Win delay={60}>
      <div className="title">[ IDENTIFY FOOD / ANALYZE MANA ]</div>
      <form onSubmit={analyzeFood}>
        <label className="lb">What did you eat?</label>
        <textarea className="input" rows={3} value={food} onChange={e => setFood(e.target.value)}
          placeholder="Example: 2 eggs, 150g chicken breast, a bowl of rice..."
          style={{ width: "100%", resize: "vertical" }} />
        {error && <div className="err">{error}</div>}
        <button className="btn" type="submit" disabled={busy || !food.trim()}>
          {busy ? "SYSTEM ANALYZING FOOD..." : "Analyze & Add Food"}
        </button>
      </form>
      <button className="btn ghost mt" type="button" onClick={() => setManual(v => !v)}>
        {manual ? "Close Manual Entry" : "Enter Nutrition Manually"}
      </button>
      {manual && <form onSubmit={addManual} className="mt">
        <div className="muted small">ENTER VALUES FROM YOUR FOOD LABEL OR TRACKER.</div>
        <div className="grid2">
          {["calories", "protein", "carbs", "fats"].map(k => <div key={k}>
            <label className="lb">{k} {k === "calories" ? "(kcal)" : "(g)"}</label>
            <input style={fieldStyle} type="number" min="0" step="0.1" value={manualData[k]}
              onChange={e => setManualData(v => ({ ...v, [k]: e.target.value }))} required />
          </div>)}
        </div>
        <button className="btn" type="submit">Save Manual Entry</button>
      </form>}
    </Win>

    <Win delay={100}>
      <div className="title">[ {t.favorites} ]</div>
      {!favorites.length && <div className="muted small">SAVE A MEAL FROM YOUR LOG TO RE-LOG IT WITH ONE TAP.</div>}
      {favorites.map(meal => <div className="favorite-meal" key={meal.id}>
        <div><b>{meal.name}</b><div className="muted tiny">{meal.calories} kcal · P {meal.protein}g · C {meal.carbs}g · F {meal.fats}g</div></div>
        <button className="btn sm" onClick={() => onLogFavorite(meal)}>{t.logFavorite}</button>
      </div>)}
    </Win>

    <Win delay={140}>
      <div className="title">[ TODAY'S MANA LOG ]</div>
      {!todayLogs.length && <div className="muted small">NO FOOD ENTRIES REGISTERED TODAY.</div>}
      {todayLogs.map(item => <div key={item.id} className="stat" style={{ alignItems: "center", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <b>{item.name}</b>
          <div className="muted tiny">{Math.round(item.calories)} kcal · P {item.protein}g · C {item.carbs}g · F {item.fats}g</div>
          {item.items?.length > 0 && <details className="food-breakdown">
            <summary>View item-by-item breakdown</summary>
            {item.items.map((foodItem, i) => <div className="muted tiny" key={i}>
              {foodItem.name || foodItem.food} · {foodItem.portion || foodItem.quantity || "estimated portion"} · {number(foodItem.calories)} kcal
            </div>)}
          </details>}
        </div>
        <button className="btn ghost sm" onClick={() => onFavorite(item)}>{t.addFavorite}</button>
        <button className="btn red sm" onClick={() => onDelete(item.id)}>×</button>
      </div>)}
    </Win>

    <Win delay={180}>
      <div className="title">[ NUTRITION HISTORY ]</div>
      {logs.length === 0 ? <div className="muted small">YOUR FOOD HISTORY WILL APPEAR HERE.</div> :
        [...new Set(logs.map(x => x.date))].sort().reverse().slice(0, 7).map(date => {
          const day = logs.filter(x => x.date === date);
          const kcal = day.reduce((sum, x) => sum + number(x.calories), 0);
          return <div className="stat" key={date}><span>{date}</span><b>{Math.round(kcal)} kcal</b></div>;
        })}
    </Win>
  </div>;
}

function SystemClock({ remaining }) {
  return <div className="clock-wrap">
    <svg className="system-clock" viewBox="0 0 64 64" aria-label="Countdown clock">
      <circle cx="32" cy="32" r="27" className="clock-ring" />
      <circle cx="32" cy="32" r="22" className="clock-inner-ring" />
      <path d="M32 9v5M32 50v5M9 32h5M50 32h5" className="clock-ticks" />
      <path d="M32 32V17" className="clock-hand clock-hand-hour" />
      <path d="M32 32 43 25" className="clock-hand clock-hand-minute" />
      <circle cx="32" cy="32" r="3" className="clock-center" />
    </svg>
    <div className="timer">{fmt(remaining)}</div>
  </div>;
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [pendingTargets, setPendingTargets] = useState(["Full Body"]);
  const [restTimers, setRestTimers] = useState({});
  const [settingsDraft, setSettingsDraft] = useState(null);

  const language = s.language || "en";
  const t = WORDS[language] || WORDS.en;

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY) || localStorage.getItem(LEGACY_KEY);
      if (raw) {
        const loaded = normalizeState(JSON.parse(raw));
        setS(loaded);
        setPendingTargets(loaded.targetMuscles);
        if (loaded.profile && loaded.focusDate !== todayKey()) setFocusOpen(true);
      }
    } catch (e) {
      console.error("Could not load saved player data:", e);
      setS(normalizeState(null));
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(normalizeState(s))); }
    catch (e) { console.error("Could not save player data:", e); }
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
    if (s.focusDate !== today) {
      setPendingTargets(s.targetMuscles || ["Full Body"]);
      setFocusOpen(true);
    }
  }, [now, ready, s.profile, s.checkedDate, s.focusDate, s.targetMuscles]);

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

  if (!s.profile) return <>
    <Mana />
    <Awakening onDone={profile => {
      const initial = normalizeState({
        ...DEFAULT_STATE, profile, checkedDate: todayKey(),
        focusDate: null, weightLogs: [{ id: Date.now(), date: todayKey(), weight: profile.weight }],
      });
      setS(initial);
      setPendingTargets(["Full Body"]);
      setFocusOpen(true);
      notify("PLAYER AWAKENING COMPLETE. WELCOME, HUNTER.", "level");
    }} />
  </>;

  const p = s.profile;
  const bmi = calcBMI(p.weight, p.height);
  const cat = bmiCategory(bmi);
  const rank = rankForLevel(s.level);
  const nr = nextRank(s.level);
  const need = xpNeeded(s.level);
  const pct = Math.min(100, Math.round((s.xp / Math.max(1, need)) * 100));
  const doneToday = s.lastDone === todayKey();
  const items = s.quest?.items || [];
  const note = queue[0];
  const payload = {
    ...p, bmi, level: s.level, hunterRank: rank,
    targetMuscles: s.targetMuscles || ["Full Body"],
    language,
  };

  async function callQuest(body) {
    const response = await fetch("/api/quest", {
      method: "POST", headers: { "Content-Type": "application/json" },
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
      const result = await callQuest({
        mode: "quest", profile: payload, banned: s.banned,
        targetMuscles: s.targetMuscles || ["Full Body"],
      });
      const list = Array.isArray(result.exercises)
        ? result.exercises
        : Array.isArray(result.items)
          ? result.items
          : null;
      if (!list) throw new Error("INVALID QUEST RESPONSE FROM SERVER.");
      setS(prev => ({
        ...prev,
        quest: {
          date: todayKey(), source: result.source,
          items: list.map((e, i) => ({ ...normalizeItem(e, i), done: false })),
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
        mode: "replace",
        profile: payload,
        banned,
        exclude: items.map(i => i.name),
        target: { name: target.name, muscle: target.muscle, xp: target.xp },
        muscle: target.muscle,
        reason: why,
        targetMuscles: s.targetMuscles || ["Full Body"],
      });
      const nextExercise = result.exercise || result.item;
      if (!nextExercise) throw new Error("INVALID REPLACEMENT RESPONSE.");
      setS(prev => ({
        ...prev, banned,
        quest: prev.quest ? {
          ...prev.quest,
          items: prev.quest.items.map(i => i.id === target.id
            ? { ...normalizeItem(nextExercise), id: target.id, done: false } : i),
        } : prev.quest,
      }));
      notify(`EXERCISE REPLACED: ${nextExercise.name}`);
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
      ...prev, points: prev.points - 1,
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

  function saveFavorite(meal) {
    setS(prev => {
      const exists = prev.favoriteMeals.some(x => x.name.toLowerCase() === meal.name.toLowerCase());
      if (exists) return prev;
      const favorite = { ...meal, id: `favorite-${Date.now()}` };
      notify("MEAL SAVED TO FAVORITES.");
      return { ...prev, favoriteMeals: [...prev.favoriteMeals, favorite] };
    });
  }

  function logFavorite(meal) {
    addFood({ ...meal, id: `food-${Date.now()}`, date: todayKey() });
    notify("FAVORITE MEAL ADDED TO TODAY'S LOG.");
  }

  function startRest(id, seconds) {
    setRestTimers(prev => ({ ...prev, [id]: Date.now() + seconds * 1000 }));
  }

  function openSettings() {
    setSettingsDraft({ ...p, language });
    setSettingsOpen(true);
  }

  function saveSettings() {
    if (!settingsDraft?.name?.trim()) return notify("PLAYER NAME REQUIRED.", "warn");
    if (!(number(settingsDraft.age) >= 13 && number(settingsDraft.age) <= 100)) return notify("AGE MUST BE BETWEEN 13 AND 100.", "warn");
    if (!(number(settingsDraft.weight) >= 30 && number(settingsDraft.weight) <= 300)) return notify("WEIGHT MUST BE BETWEEN 30 AND 300 KG.", "warn");
    if (!(number(settingsDraft.height) >= 100 && number(settingsDraft.height) <= 250)) return notify("HEIGHT MUST BE BETWEEN 100 AND 250 CM.", "warn");

    const newWeight = number(settingsDraft.weight);
    const nextLang = LANGUAGES.includes(settingsDraft.language) ? settingsDraft.language : language;
    setS(prev => ({
      ...prev,
      language: nextLang,
      profile: normalizeProfile({ ...settingsDraft, name: settingsDraft.name.trim() }),
      weightLogs: newWeight !== prev.profile.weight
        ? [...prev.weightLogs, { id: Date.now(), date: todayKey(), weight: newWeight }]
        : prev.weightLogs,
      quest: settingsDraft.env !== prev.profile.env ? null : prev.quest,
    }));
    setSettingsOpen(false);
    notify("PLAYER PROFILE UPDATED.");
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(normalizeState(s), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `solo-leveling-save-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("PLAYER SAVE DATA EXPORTED.");
  }

  function reset() {
    if (window.confirm("Erase ALL player data and re-awaken?")) {
      localStorage.removeItem(KEY);
      localStorage.removeItem(LEGACY_KEY);
      setS(normalizeState(null));
      setSettingsOpen(false);
      setTab("status");
      setFocusOpen(false);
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
        canvas.width = 256; canvas.height = 256;
        const ctx = canvas.getContext("2d");
        if (!ctx) return notify("AVATAR PROCESSING FAILED.", "warn");
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
        try {
          setS(prev => ({ ...prev, avatar: canvas.toDataURL("image/jpeg", 0.85) }));
          notify("HUNTER AVATAR REGISTERED.");
        } catch { notify("AVATAR COULD NOT BE SAVED. IMAGE MAY BE TOO LARGE.", "warn"); }
      };
      img.onerror = () => notify("AVATAR REGISTRATION FAILED.", "warn");
      img.src = reader.result;
    };
    reader.onerror = () => notify("AVATAR FILE COULD NOT BE READ.", "warn");
    reader.readAsDataURL(file);
  }

  function confirmFocus() {
    const chosen = pendingTargets.includes("Full Body") ? ["Full Body"] : pendingTargets.slice(0, 3);
    setS(prev => ({ ...prev, targetMuscles: chosen, focusDate: todayKey(), quest: null }));
    setFocusOpen(false);
    notify(`TARGET SYNCHRONIZED: ${chosen.join(" + ").toUpperCase()}`, "level");
  }

  const remaining = msToMidnight(now);
  const timerPanel = (
    <Win red={!doneToday}>
      <div className="title">[ TIME REMAINING BEFORE PENALTY ZONE TRANSFER ]</div>
      <SystemClock remaining={remaining} />
      <div className="muted small" style={{ textAlign: "center", marginTop: 8 }}>
        {doneToday ? "DAILY QUEST CLEARED. PENALTY AVOIDED." : "WARNING: COMPLETE YOUR DAILY QUEST BEFORE THE DEADLINE."}
      </div>
    </Win>
  );

  const targetLabel = (s.targetMuscles || ["Full Body"]).join(" + ").toUpperCase();

  return <>
    <Mana />
    {note && <div key={note.id} className={`notify ${note.kind === "warn" ? "red" : ""}`}>
      <div className="frame"><div className="body">
        <div className="head">[ ! SYSTEM NOTIFICATION ]</div>
        <div className="msg">{note.text}</div>
      </div></div>
    </div>}

    <button className="settings-trigger" type="button" aria-label="Open settings" onClick={openSettings}>
      <span /><span /><span />
    </button>

    <div className="app">
      <div className="title" style={{ textAlign: "center", marginBottom: 14 }}>
        [ ! DAILY QUEST: PREPARATION TO BECOME STRONG ]
      </div>

      {s.penalty && <Win red>
        <div className="title">[ PENALTY QUEST ACTIVE ]</div>
        <div className="small">COMPLETE ALL PENALTY TASKS:</div>
        {penaltyItems(s.level).map(task => <div key={task} className="stat"><span>{task}</span></div>)}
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
          <div className="between"><div className="title">[ ABILITIES ]</div><div className="xp">STAT POINTS: {s.points}</div></div>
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
          <div className="line"><span>AGE</span><span className="val">{p.age}</span></div>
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
        <Win>
          <div className="title">[ DAILY QUEST: PREPARATION TO BECOME STRONG ]</div>
          <button className="btn ghost focus-open-button" type="button" onClick={() => {
            setPendingTargets(s.targetMuscles || ["Full Body"]);
            setFocusOpen(true);
          }}>[ TARGET FOCUS: {targetLabel} ]</button>
          {!s.quest
            ? <button className="btn mt" disabled={loading} onClick={generate}>{loading ? "THE SYSTEM IS COMPUTING..." : t.generate}</button>
            : <div className="muted small mt">OBJECTIVES CLEARED: {items.filter(i => i.done).length} / {items.length}</div>}
          <div className="warnline">WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN APPROPRIATE PENALTY.</div>
        </Win>
        {msg && <div className="err">{msg}</div>}

        {items.map((it, idx) => {
          const restEnd = restTimers[it.id];
          const restLeft = restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0;
          return <Win key={it.id} delay={idx * 60} className={`item ${it.done ? "done" : ""}`}>
            <div className="between"><span className="tag">{it.muscle}</span><span className="xp">+{it.xp} XP</span></div>
            <h3>{it.name}</h3>
            <div style={{ color: "#22d3ee", fontWeight: 700 }}>{it.sets} x {it.reps}</div>
            <div className="exercise-prescription">
              <div className="exercise-detail"><span>RPE</span><b>{it.rpe || 8}/10</b></div>
              <div className="exercise-detail"><span>TEMPO</span><b>{it.tempo || "2-0-1"}</b></div>
              <div className="exercise-detail"><span>REST</span><b>{it.restSeconds || 90}s</b></div>
            </div>
            <div className="muted small">{it.tip}</div>
            {it.caloriesBurned > 0 && <div className="muted small">ESTIMATED CALORIES: {it.caloriesBurned} kcal</div>}
            <div className="rest-timer">
              {restLeft > 0
                ? <b>REST IN PROGRESS · {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, "0")}</b>
                : <button className="btn ghost sm" type="button" onClick={() => startRest(it.id, number(it.restSeconds, 90))}>Start {it.restSeconds || 90}s Rest Timer</button>}
            </div>
            <div className="grid2 mt">
              <button className="btn sm" disabled={it.done || loading} onClick={() => complete(it.id)}>{it.done ? "Cleared ✓" : t.complete}</button>
              <button className="btn red sm" disabled={it.done || loading} onClick={() => {
                setReason("Too hard"); setAlsoBan(false); setSwap(it);
              }}>{t.swap}</button>
            </div>
          </Win>;
        })}

        {s.quest && <Win>
          <div className="title">[ RESTRICTED / BANNED EXERCISES MANAGER ]</div>
          <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
        </Win>}
      </div>}

      {tab === "nutrition" && <NutritionPanel
        profile={p} logs={s.foodLogs || []} favorites={s.favoriteMeals || []}
        onAdd={addFood} onDelete={deleteFood} onFavorite={saveFavorite}
        onLogFavorite={logFavorite} notify={notify} language={language}
      />}

      {tab === "system" && <div>
        <Win>
          <div className="title">[ SYSTEM SETTINGS ]</div>
          <label className="lb">Training Environment</label>
          <div className="seg">
            <button className={`opt ${p.env === "home" ? "on" : ""}`} onClick={() => changeEnv("home")}>{t.home}</button>
            <button className={`opt ${p.env === "gym" ? "on" : ""}`} onClick={() => changeEnv("gym")}>{t.gym}</button>
          </div>
          <label className="lb">System Sounds</label>
          <button className="btn" onClick={() => setS(prev => ({ ...prev, sound: !prev.sound }))}>SOUND: {s.sound ? "ON" : "OFF"}</button>
          <button className="btn ghost mt" onClick={openSettings}>{t.settings}</button>
        </Win>
        <Win>
          <div className="title">[ EXERCISE LIBRARY / RESTRICTIONS ]</div>
          <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
        </Win>
        <button className="btn red" onClick={reset}>{t.reset}</button>
      </div>}
    </div>

    {settingsOpen && settingsDraft && <div className="settings-backdrop" onMouseDown={e => {
      if (e.target === e.currentTarget) setSettingsOpen(false);
    }}>
      <aside className="settings-drawer">
        <div className="settings-drawer-header">
          <div className="settings-drawer-title">[ {t.settings} ]</div>
          <button className="settings-close" onClick={() => setSettingsOpen(false)}>×</button>
        </div>
        <div className="settings-drawer-content">
          <section className="settings-section">
            <div className="settings-section-title">PLAYER PROFILE</div>
            <label className="lb">{t.name}</label>
            <input className="input" value={settingsDraft.name} onChange={e => setSettingsDraft(v => ({ ...v, name: e.target.value }))} />
            <div className="grid2">
              <div><label className="lb">{t.age}</label><input className="input" type="number" min="13" max="100" value={settingsDraft.age} onChange={e => setSettingsDraft(v => ({ ...v, age: e.target.value }))} /></div>
              <div><label className="lb">{t.weight}</label><input className="input" type="number" min="30" max="300" step="0.1" value={settingsDraft.weight} onChange={e => setSettingsDraft(v => ({ ...v, weight: e.target.value }))} /></div>
              <div><label className="lb">{t.height}</label><input className="input" type="number" min="100" max="250" value={settingsDraft.height} onChange={e => setSettingsDraft(v => ({ ...v, height: e.target.value }))} /></div>
              <div><label className="lb">{t.days}</label><select className="input" value={settingsDraft.days} onChange={e => setSettingsDraft(v => ({ ...v, days: Number(e.target.value) }))}>
                {[1, 2, 3, 4, 5, 6, 7].map(d => <option key={d} value={d}>{d}</option>)}
              </select></div>
            </div>
            <label className="lb">{t.goal}</label>
            <select className="input" value={settingsDraft.goal} onChange={e => setSettingsDraft(v => ({ ...v, goal: e.target.value }))}>
              {GOALS.map(g => <option key={g}>{g}</option>)}
            </select>
            <label className="lb">{t.language}</label>
            <select className="input" value={settingsDraft.language || language} onChange={e => setSettingsDraft(v => ({ ...v, language: e.target.value }))}>
              <option value="en">English</option><option value="ar">العربية</option>
              <option value="fr">Français</option><option value="es">Español</option>
            </select>
            <label className="lb">{t.environment}</label>
            <select className="input" value={settingsDraft.env} onChange={e => setSettingsDraft(v => ({ ...v, env: e.target.value }))}>
              <option value="home">{t.home}</option><option value="gym">{t.gym}</option>
            </select>
            <label className="lb">Gender</label>
            <select className="input" value={settingsDraft.gender} onChange={e => setSettingsDraft(v => ({ ...v, gender: e.target.value }))}>
              <option>Male</option><option>Female</option>
            </select>
          </section>

          <section className="settings-section">
            <div className="settings-section-title">{t.weightHistory}</div>
            {(s.weightLogs || []).slice().reverse().slice(0, 12).map(log => (
              <div className="history-entry" key={log.id}><span>{log.date}</span><b>{log.weight} kg</b></div>
            ))}
            {!s.weightLogs?.length && <div className="muted tiny">WEIGHT UPDATES WILL BE RECORDED HERE.</div>}
          </section>

          <section className="settings-section">
            <div className="settings-section-title">{t.banned}</div>
            <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
          </section>

          <section className="settings-section">
            <div className="settings-section-title">SYSTEM DATA</div>
            <button className="btn ghost" onClick={exportData}>{t.export}</button>
            <button className="btn red mt" onClick={reset}>{t.reset}</button>
          </section>
          <div className="settings-actions">
            <button className="btn ghost" onClick={() => setSettingsOpen(false)}>{t.close}</button>
            <button className="btn" onClick={saveSettings}>{t.save}</button>
          </div>
        </div>
      </aside>
    </div>}

    {focusOpen && <MuscleSelector
      selected={pendingTargets}
      onChange={setPendingTargets}
      onConfirm={confirmFocus}
      onClose={s.focusDate ? () => setFocusOpen(false) : null}
      t={t}
    />}

    {swap && <div className="overlay"><Win>
      <div className="sysnote">[ ! SYSTEM NOTIFICATION ]</div>
      <div className="bigtitle" style={{ fontSize: 16 }}>EXERCISE REPLACEMENT REQUEST</div>
      <div className="sub">STATE YOUR REASON FOR: {swap.name}</div>
      <div className="seg">
        {REASONS.map(r => <button key={r} className={`opt ${reason === r ? "on" : ""}`} onClick={() => {
          setReason(r); setAlsoBan(r === "Joint pain" || r === "No equipment");
        }}>{r}</button>)}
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
        ["status", t.status], ["quests", t.quests],
        ["nutrition", t.nutrition], ["system", t.system],
      ].map(([key, label]) => <button key={key} className={`tab ${tab === key ? "on" : ""}`}
        onClick={() => { setTab(key); setMsg(""); }}>{label}</button>)}
    </div>
  </>;
}
