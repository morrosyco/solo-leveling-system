"use client";

import { useEffect, useMemo, useState } from "react";
import { LIBRARY, MUSCLES } from "../lib/exercises";
import {
  RANKS, RANK_LEVELS, calcBMI, bmiCategory, splitFor, rankForLevel,
  nextRank, xpNeeded, todayKey, msToMidnight, fmt, penaltyItems,
  calculateNutrition as calculateTargets,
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
  favoriteMeals: [],
};

const CONDITIONING = [
  ["Beginner", "Beginner", "Little or no training experience"],
  ["Casual", "Casual", "Occasionally active"],
  ["Athletic", "Athletic", "Trains regularly"],
];

const GOALS = ["Fat Loss", "Muscle Gain", "Endurance/Stamina"];
const REASONS = ["Too hard", "Joint pain", "No equipment", "Just don't want it"];

const LANGUAGES = [
  ["en", "English"],
  ["ar", "العربية"],
  ["fr", "Français"],
  ["es", "Español"],
];

const DICTIONARY = {
  en: {
    status: "STATUS", quests: "QUESTS", nutrition: "MANA FUEL", system: "SYSTEM",
    settings: "SYSTEM SETTINGS", close: "Close", language: "Language",
    profile: "PLAYER PROFILE", name: "Player Name", age: "Age",
    gender: "Gender", male: "Male", female: "Female", weight: "Weight (kg)",
    height: "Height (cm)", save: "Save Changes", days: "Training Days Per Week",
    goal: "Primary Goal", environment: "Training Environment",
    home: "Home Training", gym: "Gym Training", sound: "System Sounds",
    export: "Export Save Data", reset: "Reset Player / Re-Awaken",
    weightHistory: "WEIGHT HISTORY", currentWeight: "Current Weight",
    updateWeight: "Update Weight", restricted: "Restricted Exercises",
    bmi: "BMI", bmr: "BMR", tdee: "TDEE", target: "DAILY CALORIE TARGET",
    proteinTarget: "PROTEIN TARGET", food: "What did you eat?",
    analyze: "Analyze & Add Food", analyzing: "SYSTEM ANALYZING FOOD...",
    favorites: "FAVORITE MEALS", saveFavorite: "Save as Favorite",
    addFavorite: "Add Favorite Meal", today: "TODAY'S MANA LOG",
    history: "NUTRITION HISTORY", calories: "Calories", protein: "Protein",
    carbs: "Carbs", fats: "Fats", remaining: "Remaining",
    acceptQuest: "Accept Daily Quest", complete: "Complete",
    cleared: "Cleared ✓", swap: "Swap / Cannot Do",
    rest: "Start Rest Timer", restDone: "Rest Complete",
    rpe: "RPE", tempo: "Tempo", restTime: "Rest",
    exportDone: "SAVE DATA EXPORTED.", saved: "PROFILE UPDATED.",
    weightSaved: "WEIGHT UPDATE SAVED.", favoriteSaved: "MEAL SAVED TO FAVORITES.",
    manual: "Enter Nutrition Manually", saveManual: "Save Manual Entry",
    delete: "Delete", back: "Back", next: "Next", awaken: "Awaken",
    ageRequired: "AGE REQUIRED. ENTER 13 - 100.",
  },
  fr: {
    status: "STATUT", quests: "QUÊTES", nutrition: "MANA & NUTRITION", system: "SYSTÈME",
    settings: "PARAMÈTRES DU SYSTÈME", close: "Fermer", language: "Langue",
    profile: "PROFIL DU JOUEUR", name: "Nom du joueur", age: "Âge",
    gender: "Genre", male: "Homme", female: "Femme", weight: "Poids (kg)",
    height: "Taille (cm)", save: "Enregistrer", days: "Jours d'entraînement par semaine",
    goal: "Objectif principal", environment: "Environnement d'entraînement",
    home: "Entraînement à domicile", gym: "Salle de sport", sound: "Sons du système",
    export: "Exporter les données", reset: "Réinitialiser le joueur",
    weightHistory: "HISTORIQUE DU POIDS", currentWeight: "Poids actuel",
    updateWeight: "Mettre à jour le poids", restricted: "Exercices interdits",
    bmi: "IMC", bmr: "MB", tdee: "DÉPENSE ÉNERGÉTIQUE", target: "OBJECTIF CALORIQUE QUOTIDIEN",
    proteinTarget: "OBJECTIF DE PROTÉINES", food: "Qu'avez-vous mangé ?",
    analyze: "Analyser et ajouter", analyzing: "ANALYSE EN COURS...",
    favorites: "REPAS FAVORIS", saveFavorite: "Ajouter aux favoris",
    addFavorite: "Ajouter un repas favori", today: "JOURNAL MANA DU JOUR",
    history: "HISTORIQUE NUTRITIONNEL", calories: "Calories", protein: "Protéines",
    carbs: "Glucides", fats: "Lipides", remaining: "Restant",
    acceptQuest: "Accepter la quête quotidienne", complete: "Terminer",
    cleared: "Terminé ✓", swap: "Remplacer / Impossible",
    rest: "Démarrer le repos", restDone: "Repos terminé",
    rpe: "RPE", tempo: "Tempo", restTime: "Repos",
    exportDone: "DONNÉES EXPORTÉES.", saved: "PROFIL MIS À JOUR.",
    weightSaved: "POIDS ENREGISTRÉ.", favoriteSaved: "REPAS AJOUTÉ AUX FAVORIS.",
    manual: "Saisie manuelle", saveManual: "Enregistrer",
    delete: "Supprimer", back: "Retour", next: "Suivant", awaken: "Éveil",
    ageRequired: "ÂGE REQUIS. ENTREZ 13 À 100.",
  },
  es: {
    status: "ESTADO", quests: "MISIONES", nutrition: "MANA Y NUTRICIÓN", system: "SISTEMA",
    settings: "AJUSTES DEL SISTEMA", close: "Cerrar", language: "Idioma",
    profile: "PERFIL DEL JUGADOR", name: "Nombre del jugador", age: "Edad",
    gender: "Género", male: "Hombre", female: "Mujer", weight: "Peso (kg)",
    height: "Altura (cm)", save: "Guardar cambios", days: "Días de entrenamiento por semana",
    goal: "Objetivo principal", environment: "Entorno de entrenamiento",
    home: "Entrenar en casa", gym: "Gimnasio", sound: "Sonidos del sistema",
    export: "Exportar datos", reset: "Reiniciar jugador",
    weightHistory: "HISTORIAL DE PESO", currentWeight: "Peso actual",
    updateWeight: "Actualizar peso", restricted: "Ejercicios restringidos",
    bmi: "IMC", bmr: "TMB", tdee: "GET", target: "OBJETIVO DIARIO DE CALORÍAS",
    proteinTarget: "OBJETIVO DE PROTEÍNAS", food: "¿Qué has comido?",
    analyze: "Analizar y añadir", analyzing: "ANALIZANDO ALIMENTO...",
    favorites: "COMIDAS FAVORITAS", saveFavorite: "Guardar favorito",
    addFavorite: "Añadir comida favorita", today: "REGISTRO DE MANA DE HOY",
    history: "HISTORIAL DE NUTRICIÓN", calories: "Calorías", protein: "Proteínas",
    carbs: "Carbohidratos", fats: "Grasas", remaining: "Restante",
    acceptQuest: "Aceptar misión diaria", complete: "Completar",
    cleared: "Completado ✓", swap: "Cambiar / No puedo hacerlo",
    rest: "Iniciar descanso", restDone: "Descanso terminado",
    rpe: "RPE", tempo: "Tempo", restTime: "Descanso",
    exportDone: "DATOS EXPORTADOS.", saved: "PERFIL ACTUALIZADO.",
    weightSaved: "PESO GUARDADO.", favoriteSaved: "COMIDA GUARDADA EN FAVORITOS.",
    manual: "Entrada manual", saveManual: "Guardar entrada",
    delete: "Eliminar", back: "Atrás", next: "Siguiente", awaken: "Despertar",
    ageRequired: "EDAD OBLIGATORIA. INTRODUCE 13 - 100.",
  },
  ar: {
    status: "الحالة", quests: "المهام", nutrition: "التغذية والمانا", system: "النظام",
    settings: "إعدادات النظام", close: "إغلاق", language: "اللغة",
    profile: "ملف اللاعب", name: "اسم اللاعب", age: "العمر",
    gender: "الجنس", male: "ذكر", female: "أنثى", weight: "الوزن (كغ)",
    height: "الطول (سم)", save: "حفظ التغييرات", days: "أيام التدريب أسبوعياً",
    goal: "الهدف الأساسي", environment: "بيئة التدريب",
    home: "التدريب المنزلي", gym: "النادي الرياضي", sound: "أصوات النظام",
    export: "تصدير بيانات الحفظ", reset: "إعادة ضبط اللاعب",
    weightHistory: "سجل الوزن", currentWeight: "الوزن الحالي",
    updateWeight: "تحديث الوزن", restricted: "التمارين المحظورة",
    bmi: "مؤشر كتلة الجسم", bmr: "معدل الأيض الأساسي", tdee: "إجمالي استهلاك الطاقة",
    target: "هدف السعرات اليومي", proteinTarget: "هدف البروتين",
    food: "ماذا أكلت؟", analyze: "تحليل وإضافة الطعام",
    analyzing: "النظام يحلل الطعام...", favorites: "الوجبات المفضلة",
    saveFavorite: "حفظ كمفضلة", addFavorite: "إضافة وجبة مفضلة",
    today: "سجل تغذية اليوم", history: "سجل التغذية",
    calories: "السعرات", protein: "البروتين", carbs: "الكربوهيدرات",
    fats: "الدهون", remaining: "المتبقي", acceptQuest: "قبول المهمة اليومية",
    complete: "إكمال", cleared: "تم ✓", swap: "استبدال / لا أستطيع",
    rest: "بدء وقت الراحة", restDone: "انتهت الراحة",
    rpe: "مقياس الجهد", tempo: "الإيقاع", restTime: "الراحة",
    exportDone: "تم تصدير البيانات.", saved: "تم تحديث الملف الشخصي.",
    weightSaved: "تم حفظ الوزن.", favoriteSaved: "تم حفظ الوجبة في المفضلة.",
    manual: "إدخال التغذية يدوياً", saveManual: "حفظ الإدخال",
    delete: "حذف", back: "رجوع", next: "التالي", awaken: "استيقاظ",
    ageRequired: "العمر مطلوب. أدخل عمراً بين 13 و100.",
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
    env: profile.env === "gym" ? "gym" : "home",
    conditioning: ["Beginner", "Casual", "Athletic"].includes(profile.conditioning)
      ? profile.conditioning
      : rankMap[oldRank] || "Beginner",
    days: Math.min(7, Math.max(1, number(profile.days, 3))),
    goal: GOALS.includes(profile.goal) ? profile.goal : "Fat Loss",
    language: ["en", "ar", "fr", "es"].includes(profile.language) ? profile.language : "en",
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
    rpe: item.rpe ?? "8",
    tempo: item.tempo ?? "2-0-1",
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
    favoriteMeals: Array.isArray(merged.favoriteMeals) ? merged.favoriteMeals.filter(x => x && typeof x === "object") : [],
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

function SystemClock({ remaining, done }) {
  return (
    <Win red={!done}>
      <div className="title">[ TIME REMAINING BEFORE PENALTY ZONE TRANSFER ]</div>
      <div className="system-clock">
        <svg className="clock-face" viewBox="0 0 100 100" role="img" aria-label="System countdown clock">
          <circle className="clock-ring" cx="50" cy="50" r="44" />
          <circle className="clock-inner-ring" cx="50" cy="50" r="37" />
          {Array.from({ length: 12 }, (_, i) => (
            <line key={i}
              x1="50" y1="12" x2="50" y2="17"
              transform={`rotate(${i * 30} 50 50)`}
              className="clock-tick"
            />
          ))}
          <line className="clock-hand clock-hour" x1="50" y1="50" x2="50" y2="31" />
          <line className="clock-hand clock-minute" x1="50" y1="50" x2="50" y2="20" />
          <circle cx="50" cy="50" r="3" className="clock-center" />
        </svg>
        <div className={`timer ${!done ? "red" : ""}`}>{fmt(remaining)}</div>
      </div>
      <div className="muted small" style={{ textAlign: "center", marginTop: 8 }}>
        {done ? "DAILY QUEST CLEARED. PENALTY AVOIDED." : "WARNING: COMPLETE YOUR DAILY QUEST BEFORE THE DEADLINE."}
      </div>
    </Win>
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
    name: "", age: "", gender: "Male", weight: "", height: "",
    env: "home", conditioning: "Beginner", days: 3, goal: "Fat Loss",
    language: "en",
  });

  const t = DICTIONARY[f.language] || DICTIONARY.en;
  const change = (k, v) => setF(old => ({ ...old, [k]: v }));

  function next() {
    setError("");
    if (step === 0) {
      const w = Number(f.weight), h = Number(f.height), age = Number(f.age);
      if (!f.name.trim()) return setError("PLAYER NAME REQUIRED.");
      if (!(age >= 13 && age <= 100)) return setError(t.ageRequired);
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
        <label className="lb">{t.language}</label>
        <select className="input" value={f.language} onChange={e => change("language", e.target.value)}>
          {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select>
        {error && <div className="err">{error}</div>}

        {step === 0 && <>
          <label className="lb">{t.name}</label>
          <input className="input" value={f.name} onChange={e => change("name", e.target.value)} placeholder="Enter name" />
          <label className="lb">{t.age}</label>
          <input className="input" type="number" min="13" max="100" value={f.age} onChange={e => change("age", e.target.value)} placeholder="Required" />
          <label className="lb">{t.gender}</label>
          <div className="seg c2">
            {["Male", "Female"].map(g => <button key={g} className={`opt ${f.gender === g ? "on" : ""}`} onClick={() => change("gender", g)}>{g === "Male" ? t.male : t.female}</button>)}
          </div>
          <div className="grid2">
            <div><label className="lb">{t.weight}</label><input className="input" type="number" value={f.weight} onChange={e => change("weight", e.target.value)} /></div>
            <div><label className="lb">{t.height}</label><input className="input" type="number" value={f.height} onChange={e => change("height", e.target.value)} /></div>
          </div>
        </>}

        {step === 1 && <>
          <label className="lb">{t.environment}</label>
          <div className="seg">
            {["home", "gym"].map(env => <button key={env} className={`opt ${f.env === env ? "on" : ""}`} onClick={() => change("env", env)}>{env === "home" ? t.home : t.gym}</button>)}
          </div>
          <label className="lb">Starting Conditioning</label>
          <div className="seg">
            {CONDITIONING.map(([k, label, hint]) => <button key={k} className={`opt ${f.conditioning === k ? "on" : ""}`} onClick={() => change("conditioning", k)}>{label}<small>{hint}</small></button>)}
          </div>
        </>}

        {step === 2 && <>
          <label className="lb">{t.days}</label>
          <div className="seg c5">
            {[1, 2, 3, 4, 5, 6, 7].map(d => <button key={d} className={`opt ${f.days === d ? "on" : ""}`} onClick={() => change("days", d)}>{d}</button>)}
          </div>
          <label className="lb">{t.goal}</label>
          <div className="seg">
            {GOALS.map(g => <button key={g} className={`opt ${f.goal === g ? "on" : ""}`} onClick={() => change("goal", g)}>{g}</button>)}
          </div>
        </>}

        <div className="grid2 mt">
          {step > 0 ? <button className="btn ghost" onClick={() => setStep(s => s - 1)}>{t.back}</button> : <span />}
          {step < 2
            ? <button className="btn" onClick={next}>{t.next}</button>
            : <button className="btn" onClick={() => onDone({
                name: f.name.trim(), age: Number(f.age), gender: f.gender,
                weight: Number(f.weight), height: Number(f.height),
                env: f.env, conditioning: f.conditioning, days: f.days,
                goal: f.goal, language: f.language,
              })}>{t.awaken}</button>}
        </div>
      </Win>
    </div>
  );
}

function NutritionPanel({
  profile, logs, favorites, onAdd, onDelete, onSaveFavorite,
  onDeleteFavorite, notify,
}) {
  const t = DICTIONARY[profile.language] || DICTIONARY.en;
  const [food, setFood] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState(false);
  const [manualData, setManualData] = useState({
    calories: "", protein: "", carbs: "", fats: "",
  });
  const [lastAnalysis, setLastAnalysis] = useState(null);

  const today = todayKey();
  const todayLogs = logs.filter(x => x.date === today);
  const totals = todayLogs.reduce((a, x) => ({
    calories: a.calories + number(x.calories),
    protein: a.protein + number(x.protein),
    carbs: a.carbs + number(x.carbs),
    fats: a.fats + number(x.fats),
  }), { calories: 0, protein: 0, carbs: 0, fats: 0 });

  const targets = calculateTargets(profile);
  const progress = Math.min(100, Math.round(totals.calories / Math.max(1, targets.target) * 100));

  async function analyzeFood(e) {
    e.preventDefault();
    if (!food.trim() || busy) return;
    setBusy(true);
    setError("");
    setLastAnalysis(null);

    try {
      const response = await fetch("/api/quest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "food",
          food: food.trim(),
          text: food.trim(),
          profile: {
            age: profile.age,
            weight: profile.weight,
            height: profile.height,
            gender: profile.gender,
            goal: profile.goal,
            conditioning: profile.conditioning,
            days: profile.days,
            language: profile.language,
          },
          language: profile.language,
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "FOOD ANALYSIS FAILED.");

      const data = result.food || result.nutrition || result;
      const analyzedItems = Array.isArray(data.items) ? data.items : [];

      const entries = analyzedItems.length
        ? analyzedItems.map((item, index) => ({
            id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`,
            date: todayKey(),
            name: String(item.name || item.food || `Food item ${index + 1}`),
            calories: Math.max(0, number(item.calories ?? item.kcal)),
            protein: Math.max(0, number(item.protein)),
            carbs: Math.max(0, number(item.carbs)),
            fats: Math.max(0, number(item.fats ?? item.fat)),
            portion: item.portion || item.estimatedPortion || "",
          }))
        : [{
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            date: todayKey(),
            name: String(data.name || data.food || food.trim()),
            calories: Math.max(0, number(data.calories ?? data.kcal)),
            protein: Math.max(0, number(data.protein)),
            carbs: Math.max(0, number(data.carbs)),
            fats: Math.max(0, number(data.fats ?? data.fat)),
          }];

      const validEntries = entries.filter(entry =>
        entry.calories || entry.protein || entry.carbs || entry.fats
      );

      if (!validEntries.length) {
        throw new Error("THE SYSTEM RETURNED NO NUTRITION VALUES. TRY MANUAL ENTRY.");
      }

      validEntries.forEach(onAdd);
      setLastAnalysis({
        name: String(data.name || food.trim()),
        items: validEntries,
      });
      setFood("");
      notify(`${validEntries.length} FOOD ITEM${validEntries.length === 1 ? "" : "S"} ADDED TO YOUR MANA LOG.`);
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

  function addFavoriteMeal(meal) {
    const entries = (meal.items || []).map((item, index) => ({
      ...item,
      id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`,
      date: todayKey(),
    }));
    entries.forEach(onAdd);
    notify(`FAVORITE MEAL ADDED: ${meal.name}`);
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
          <div className="stat"><span>{t.bmr}</span><b>{targets.bmr} kcal</b></div>
          <div className="stat"><span>{t.tdee}</span><b>{targets.tdee} kcal</b></div>
        </div>
        <div className="stat"><span>{t.target}</span><b>{targets.target} kcal</b></div>
        <div className="stat"><span>{t.proteinTarget}</span><b>{targets.protein} g</b></div>
        <div className="bar" style={{ marginTop: 14 }}>
          <div className="fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="between small mt">
          <span>ENERGY CONSUMED</span>
          <b>{Math.round(totals.calories)} / {targets.target} kcal</b>
        </div>
        <div className="grid2 mt">
          <div className="stat"><span>{t.protein}</span><b>{totals.protein.toFixed(1)} g</b></div>
          <div className="stat"><span>{t.carbs}</span><b>{totals.carbs.toFixed(1)} g</b></div>
          <div className="stat"><span>{t.fats}</span><b>{totals.fats.toFixed(1)} g</b></div>
          <div className="stat"><span>{t.remaining}</span><b>{Math.round(targets.target - totals.calories)} kcal</b></div>
        </div>
        <p className="muted tiny mt">
          BMR and TDEE are estimates based on your age, sex, height, weight and weekly training frequency.
        </p>
      </Win>

      <Win delay={60}>
        <div className="title">[ IDENTIFY FOOD / ANALYZE MANA ]</div>
        <form onSubmit={analyzeFood}>
          <label className="lb">{t.food}</label>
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
            {busy ? t.analyzing : t.analyze}
          </button>
        </form>

        {lastAnalysis && (
          <div className="mt">
            <div className="group">[ ITEM-BY-ITEM FOOD BREAKDOWN ]</div>
            {lastAnalysis.items.map(item => (
              <div className="stat" key={item.id}>
                <div>
                  <b>{item.name}</b>
                  {item.portion && <div className="muted tiny">{item.portion}</div>}
                  <div className="muted tiny">
                    {Math.round(item.calories)} kcal · P {item.protein}g · C {item.carbs}g · F {item.fats}g
                  </div>
                </div>
              </div>
            ))}
            <button className="btn ghost mt" type="button" onClick={() => onSaveFavorite({
              name: lastAnalysis.name,
              items: lastAnalysis.items.map(({ id, date, ...item }) => item),
            })}>
              {t.saveFavorite}
            </button>
          </div>
        )}

        <button className="btn ghost mt" type="button" onClick={() => setManual(v => !v)}>
          {manual ? "Close Manual Entry" : t.manual}
        </button>

        {manual && (
          <form onSubmit={addManual} className="mt">
            <div className="muted small">ENTER VALUES FROM YOUR FOOD LABEL OR TRACKER.</div>
            <div className="grid2">
              {["calories", "protein", "carbs", "fats"].map(k => (
                <div key={k}>
                  <label className="lb">{t[k]} {k === "calories" ? "(kcal)" : "(g)"}</label>
                  <input style={fieldStyle} type="number" min="0" step="0.1"
                    value={manualData[k]}
                    onChange={e => setManualData(v => ({ ...v, [k]: e.target.value }))}
                    required />
                </div>
              ))}
            </div>
            <button className="btn" type="submit">{t.saveManual}</button>
          </form>
        )}
      </Win>

      <Win delay={100}>
        <div className="title">[ {t.favorites} ]</div>
        {!favorites.length && <div className="muted small">NO FAVORITE MEALS SAVED YET.</div>}
        {favorites.map(meal => (
          <div className="stat favorite-meal" key={meal.id}>
            <div style={{ flex: 1 }}>
              <b>{meal.name}</b>
              {(meal.items || []).map((item, index) => (
                <div className="muted tiny" key={`${meal.id}-${index}`}>
                  {item.name}: {Math.round(number(item.calories))} kcal
                </div>
              ))}
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm" onClick={() => addFavoriteMeal(meal)}>+ Add</button>
              <button className="btn red sm" onClick={() => onDeleteFavorite(meal.id)}>×</button>
            </div>
          </div>
        ))}
      </Win>

      <Win delay={140}>
        <div className="title">[ {t.today} ]</div>
        {!todayLogs.length && <div className="muted small">NO FOOD ENTRIES REGISTERED TODAY.</div>}
        {todayLogs.map(item => (
          <div key={item.id} className="stat" style={{ alignItems: "center", gap: 10 }}>
            <div style={{ flex: 1 }}>
              <b>{item.name}</b>
              {item.portion && <div className="muted tiny">{item.portion}</div>}
              <div className="muted tiny">
                {Math.round(item.calories)} kcal · P {item.protein}g · C {item.carbs}g · F {item.fats}g
              </div>
            </div>
            <button className="btn red sm" onClick={() => onDelete(item.id)}>×</button>
          </div>
        ))}
      </Win>

      <Win delay={180}>
        <div className="title">[ {t.history} ]</div>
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [weightInput, setWeightInput] = useState("");
  const [profileDraft, setProfileDraft] = useState(null);
  const [resting, setResting] = useState(null);
  const [restNow, setRestNow] = useState(Date.now());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const loaded = normalizeState(JSON.parse(raw));
        if (loaded.profile && (!loaded.profile.age || loaded.profile.age < 13)) {
          loaded.profile.age = 25;
        }
        setS(loaded);
      }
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
    const timer = setInterval(() => setRestNow(Date.now()), 250);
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

  useEffect(() => {
    if (!ready || !s.profile) return;
    const language = s.profile.language || "en";
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [ready, s.profile?.language]);

  const headId = queue[0]?.id;
  useEffect(() => {
    if (!headId) return;
    const timer = setTimeout(() => setQueue(q => q.slice(1)), 2400);
    return () => clearTimeout(timer);
  }, [headId]);

  const t = DICTIONARY[s.profile?.language || "en"] || DICTIONARY.en;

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
        const initialWeightLog = [{
          id: `${Date.now()}`,
          date: todayKey(),
          weight: profile.weight,
        }];
        setS(normalizeState({
          ...DEFAULT_STATE,
          profile,
          weightLogs: initialWeightLog,
          checkedDate: todayKey(),
        }));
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
  const remaining = msToMidnight(now);
  const nutritionTargets = calculateTargets(p);
  const restSecondsLeft = resting
    ? Math.max(0, Math.ceil((resting.endsAt - restNow) / 1000))
    : 0;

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
      const result = await callQuest({
        mode: "quest",
        profile: payload,
        banned: s.banned,
        language: p.language,
      });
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
        mode: "replace",
        profile: payload,
        banned,
        exclude: items.map(i => i.name),
        target,
        reason: why,
        language: p.language,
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

  function saveFavorite(meal) {
    setS(prev => ({
      ...prev,
      favoriteMeals: [
        ...(prev.favoriteMeals || []),
        {
          ...meal,
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        },
      ],
    }));
    notify(t.favoriteSaved);
  }

  function deleteFavorite(id) {
    setS(prev => ({
      ...prev,
      favoriteMeals: prev.favoriteMeals.filter(meal => meal.id !== id),
    }));
  }

  function updateProfile() {
    if (!profileDraft) return;
    const age = Number(profileDraft.age);
    const weight = Number(profileDraft.weight);
    const height = Number(profileDraft.height);
    const days = Number(profileDraft.days);

    if (!(age >= 13 && age <= 100)) return notify(t.ageRequired, "warn");
    if (!(weight >= 30 && weight <= 300)) return notify("INVALID WEIGHT. ENTER 30 - 300 KG.", "warn");
    if (!(height >= 100 && height <= 250)) return notify("INVALID HEIGHT. ENTER 100 - 250 CM.", "warn");
    if (!(days >= 1 && days <= 7)) return notify("TRAINING DAYS MUST BE 1 - 7.", "warn");

    setS(prev => {
      const oldWeight = number(prev.profile.weight);
      const newWeight = weight;
      const changedWeight = oldWeight !== newWeight;
      const logs = changedWeight
        ? [...(prev.weightLogs || []), {
            id: `${Date.now()}`,
            date: todayKey(),
            weight: newWeight,
          }]
        : prev.weightLogs || [];

      return {
        ...prev,
        profile: {
          ...prev.profile,
          ...profileDraft,
          age,
          weight,
          height,
          days,
        },
        weightLogs: logs,
      };
    });
    setProfileDraft(null);
    setSettingsOpen(false);
    notify(t.saved, "level");
  }

  function updateWeight() {
    const weight = Number(weightInput);
    if (!(weight >= 30 && weight <= 300)) {
      notify("WEIGHT INVALID. ENTER 30 - 300 KG.", "warn");
      return;
    }
    setS(prev => ({
      ...prev,
      profile: { ...prev.profile, weight },
      weightLogs: [
        ...(prev.weightLogs || []),
        { id: `${Date.now()}`, date: todayKey(), weight },
      ],
    }));
    setWeightInput("");
    notify(t.weightSaved);
  }

  function exportData() {
    try {
      const data = {
        exportedAt: new Date().toISOString(),
        storage: "localStorage",
        key: KEY,
        playerData: normalizeState(s),
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `solo-leveling-save-${todayKey()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify(t.exportDone);
    } catch {
      notify("SAVE DATA EXPORT FAILED.", "warn");
    }
  }

  function reset() {
    if (window.confirm("Erase ALL player data and re-awaken?")) {
      localStorage.removeItem(KEY);
      setS(normalizeState(null));
      setTab("status");
      setSettingsOpen(false);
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

  function startRest(seconds) {
    const duration = Math.max(1, number(seconds, 90));
    setResting({
      endsAt: Date.now() + duration * 1000,
      duration,
    });
  }

  const timerPanel = (
    <SystemClock remaining={remaining} done={doneToday} />
  );

  return <>
    <Mana />

    {note && <div key={note.id} className={`notify ${note.kind === "warn" ? "red" : ""}`}>
      <div className="frame"><div className="body">
        <div className="head">[ ! SYSTEM NOTIFICATION ]</div>
        <div className="msg">{note.text}</div>
      </div></div>
    </div>}

    <button
      type="button"
      className="settings-trigger"
      aria-label="Open settings"
      onClick={() => {
        setProfileDraft({ ...p });
        setWeightInput(String(p.weight));
        setSettingsOpen(true);
      }}
    >
      <span />
      <span />
      <span />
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
          <div className="line"><span>AGE</span><span className="val">{p.age}</span></div>
          <div className="line"><span>WEIGHT</span><span className="val">{p.weight} kg</span></div>
          <div className="line"><span>HEIGHT</span><span className="val">{p.height} cm</span></div>
          <div className="line"><span>{t.bmi}</span><span className="val">{bmi}</span></div>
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
            ? <button className="btn" disabled={loading} onClick={generate}>{loading ? "THE SYSTEM IS COMPUTING..." : t.acceptQuest}</button>
            : <div className="muted small">OBJECTIVES CLEARED: {items.filter(i => i.done).length} / {items.length}</div>}
          <div className="warnline">WARNING: FAILURE TO COMPLETE THE DAILY QUEST WILL RESULT IN AN APPROPRIATE PENALTY.</div>
        </Win>

        {items.map((it, idx) => <Win key={it.id} delay={idx * 60} className={`item ${it.done ? "done" : ""}`}>
          <div className="between"><span className="tag">{it.muscle}</span><span className="xp">+{it.xp} XP</span></div>
          <h3>{it.name}</h3>
          <div style={{ color: "#22d3ee", fontWeight: 700 }}>{it.sets} x {it.reps}</div>
          <div className="muted small">{it.tip}</div>
          <div className="exercise-prescription">
            <div className="exercise-detail"><span>{t.rpe}</span><b>{it.rpe ?? "8"}/10</b></div>
            <div className="exercise-detail"><span>{t.tempo}</span><b>{it.tempo || "2-0-1"}</b></div>
            <div className="exercise-detail"><span>{t.restTime}</span><b>{it.restSeconds || 90}s</b></div>
          </div>
          {it.caloriesBurned > 0 && <div className="muted small">ESTIMATED CALORIES: {it.caloriesBurned} kcal</div>}
          <div className="grid2 mt">
            <button className="btn sm" disabled={it.done || loading} onClick={() => complete(it.id)}>{it.done ? t.cleared : t.complete}</button>
            <button className="btn red sm" disabled={it.done || loading} onClick={() => { setReason("Too hard"); setAlsoBan(false); setSwap(it); }}>{t.swap}</button>
          </div>
          {!it.done && (
            <button className="btn ghost mt" type="button" onClick={() => startRest(it.restSeconds || 90)}>
              {t.rest} ({it.restSeconds || 90}s)
            </button>
          )}
        </Win>)}

        {s.quest && <Win>
          <div className="title">[ RESTRICTED / BANNED EXERCISES MANAGER ]</div>
          <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
        </Win>}
      </div>}

      {tab === "nutrition" && <NutritionPanel
        profile={p}
        logs={s.foodLogs || []}
        favorites={s.favoriteMeals || []}
        onAdd={addFood}
        onDelete={deleteFood}
        onSaveFavorite={saveFavorite}
        onDeleteFavorite={deleteFavorite}
        notify={notify}
      />}

      {tab === "system" && <div>
        <Win>
          <div className="title">[ SYSTEM SETTINGS ]</div>
          <label className="lb">{t.environment}</label>
          <div className="seg">
            <button className={`opt ${p.env === "home" ? "on" : ""}`} onClick={() => changeEnv("home")}>{t.home}</button>
            <button className={`opt ${p.env === "gym" ? "on" : ""}`} onClick={() => changeEnv("gym")}>{t.gym}</button>
          </div>
          <label className="lb">{t.sound}</label>
          <button className="btn" onClick={() => setS(prev => ({ ...prev, sound: !prev.sound }))}>SOUND: {s.sound ? "ON" : "OFF"}</button>
          <button className="btn ghost mt" onClick={() => setSettingsOpen(true)}>OPEN FULL SETTINGS</button>
        </Win>
        <Win>
          <div className="title">[ EXERCISE LIBRARY / RESTRICTIONS ]</div>
          <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
        </Win>
        <button className="btn red" onClick={reset}>{t.reset}</button>
      </div>}
    </div>

    {resting && (
      <div className="rest-timer">
        <div className="title">[ REST TIMER ]</div>
        <div className="timer">{restSecondsLeft > 0
          ? `${Math.floor(restSecondsLeft / 60).toString().padStart(2, "0")}:${(restSecondsLeft % 60).toString().padStart(2, "0")}`
          : "00:00"}</div>
        <div className="muted small">{restSecondsLeft > 0 ? "RECOVER BEFORE YOUR NEXT SET." : t.restDone}</div>
        <button className="btn sm mt" onClick={() => setResting(null)}>Close</button>
        {restSecondsLeft === 0 && <button className="btn sm mt" onClick={() => {
          try { if (s.sound) sfx("notify"); } catch {}
          setResting(null);
        }}>Finish</button>}
      </div>
    )}

    {settingsOpen && (
      <div className="settings-backdrop" onMouseDown={e => {
        if (e.target === e.currentTarget) setSettingsOpen(false);
      }}>
        <aside className="settings-drawer">
          <div className="settings-drawer-header">
            <div>
              <div className="settings-drawer-title">{t.settings}</div>
              <div className="muted tiny">{p.name} · {rank}-RANK HUNTER</div>
            </div>
            <button className="settings-close" onClick={() => setSettingsOpen(false)} aria-label={t.close}>×</button>
          </div>

          <div className="settings-drawer-content">
            <section className="settings-section">
              <div className="settings-section-title">{t.language}</div>
              <select
                className="input"
                value={p.language || "en"}
                onChange={e => setS(prev => ({
                  ...prev,
                  profile: { ...prev.profile, language: e.target.value },
                }))}
              >
                {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
              </select>
              <div className="muted tiny mt">
                The selected language is also sent to the quest and food analysis system.
              </div>
            </section>

            <section className="settings-section">
              <div className="settings-section-title">{t.profile}</div>
              {profileDraft && <>
                <label className="lb">{t.name}</label>
                <input className="input" value={profileDraft.name}
                  onChange={e => setProfileDraft(v => ({ ...v, name: e.target.value }))} />
                <label className="lb">{t.age}</label>
                <input className="input" type="number" min="13" max="100"
                  value={profileDraft.age}
                  onChange={e => setProfileDraft(v => ({ ...v, age: e.target.value }))} />
                <label className="lb">{t.gender}</label>
                <div className="seg c2">
                  {["Male", "Female"].map(g => (
                    <button key={g} className={`opt ${profileDraft.gender === g ? "on" : ""}`}
                      onClick={() => setProfileDraft(v => ({ ...v, gender: g }))}>
                      {g === "Male" ? t.male : t.female}
                    </button>
                  ))}
                </div>
                <div className="grid2">
                  <div>
                    <label className="lb">{t.weight}</label>
                    <input className="input" type="number" min="30" max="300" step="0.1"
                      value={profileDraft.weight}
                      onChange={e => setProfileDraft(v => ({ ...v, weight: e.target.value }))} />
                  </div>
                  <div>
                    <label className="lb">{t.height}</label>
                    <input className="input" type="number" min="100" max="250"
                      value={profileDraft.height}
                      onChange={e => setProfileDraft(v => ({ ...v, height: e.target.value }))} />
                  </div>
                </div>
                <label className="lb">{t.days}</label>
                <div className="seg c5">
                  {[1, 2, 3, 4, 5, 6, 7].map(d => (
                    <button key={d} className={`opt ${Number(profileDraft.days) === d ? "on" : ""}`}
                      onClick={() => setProfileDraft(v => ({ ...v, days: d }))}>{d}</button>
                  ))}
                </div>
                <label className="lb">{t.goal}</label>
                <div className="seg">
                  {GOALS.map(g => (
                    <button key={g} className={`opt ${profileDraft.goal === g ? "on" : ""}`}
                      onClick={() => setProfileDraft(v => ({ ...v, goal: g }))}>{g}</button>
                  ))}
                </div>
                <label className="lb">{t.environment}</label>
                <div className="seg c2">
                  {["home", "gym"].map(env => (
                    <button key={env} className={`opt ${profileDraft.env === env ? "on" : ""}`}
                      onClick={() => setProfileDraft(v => ({ ...v, env }))}>
                      {env === "home" ? t.home : t.gym}
                    </button>
                  ))}
                </div>
                <label className="lb">Starting Conditioning</label>
                <div className="seg">
                  {CONDITIONING.map(([key, label]) => (
                    <button key={key} className={`opt ${profileDraft.conditioning === key ? "on" : ""}`}
                      onClick={() => setProfileDraft(v => ({ ...v, conditioning: key }))}>{label}</button>
                  ))}
                </div>
                <button className="btn mt" onClick={updateProfile}>{t.save}</button>
              </>}
            </section>

            <section className="settings-section">
              <div className="settings-section-title">{t.weightHistory}</div>
              <div className="stat">
                <span>{t.currentWeight}</span>
                <b>{p.weight} kg</b>
              </div>
              <label className="lb">{t.updateWeight}</label>
              <input className="input" type="number" min="30" max="300" step="0.1"
                value={weightInput} onChange={e => setWeightInput(e.target.value)}
                placeholder="Weight in kg" />
              <button className="btn mt" onClick={updateWeight}>{t.updateWeight}</button>
              <div className="history-list mt">
                {[...(s.weightLogs || [])].reverse().slice(0, 20).map(log => (
                  <div className="history-entry" key={log.id}>
                    <span>{log.date}</span>
                    <b>{log.weight} kg</b>
                  </div>
                ))}
                {!s.weightLogs?.length && <div className="muted tiny">NO WEIGHT HISTORY YET.</div>}
              </div>
            </section>

            <section className="settings-section">
              <div className="settings-section-title">[ LIVE BODY CALCULATIONS ]</div>
              <div className="stat"><span>{t.bmi}</span><b>{bmi}</b></div>
              <div className="stat"><span>{t.bmr}</span><b>{nutritionTargets.bmr} kcal</b></div>
              <div className="stat"><span>{t.tdee}</span><b>{nutritionTargets.tdee} kcal</b></div>
              <div className="stat"><span>{t.target}</span><b>{nutritionTargets.target} kcal</b></div>
              <div className="muted tiny mt">
                Estimates update automatically when age, weight, height, sex, training frequency or goal changes.
              </div>
            </section>

            <section className="settings-section">
              <div className="settings-section-title">{t.restricted}</div>
              <BanManager env={p.env} banned={s.banned} onToggle={toggleBan} busy={loading} />
            </section>

            <section className="settings-section">
              <div className="settings-section-title">[ DATA MANAGEMENT ]</div>
              <button className="btn ghost" onClick={exportData}>{t.export}</button>
              <button className="btn red mt" onClick={reset}>{t.reset}</button>
              <div className="muted tiny mt">Your player save is stored locally in this browser using localStorage.</div>
            </section>
          </div>
        </aside>
      </div>
    )}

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
        ["status", t.status],
        ["quests", t.quests],
        ["nutrition", t.nutrition],
        ["system", t.system],
      ].map(([key, label]) => (
        <button key={key} className={`tab ${tab === key ? "on" : ""}`}
          onClick={() => { setTab(key); setMsg(""); }}>{label}</button>
      ))}
    </div>
  </>;
}
