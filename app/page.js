"use client";

import { useEffect, useState } from "react";
import { LIBRARY, MUSCLES } from "../lib/exercises";
import {
  RANKS, RANK_LEVELS, calcBMI, bmiCategory, splitFor, rankForLevel,
  nextRank, xpNeeded, todayKey, msToMidnight, fmt, penaltyItems,
  calculateNutrition,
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
    env: profile.env === "gym" ? "gym" : "home",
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
