export const RANKS = ["E", "D", "C", "B", "A", "S"];

// E: levels 1–9, D: 10–19, C: 20–34,
// B: 35–49, A: 50–74, S: 75+
export const RANK_LEVELS = [1, 10, 20, 35, 50, 75];

const safeNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

export function rankForLevel(level) {
  const currentLevel = Math.max(1, safeNumber(level, 1));
  let index = 0;

  RANK_LEVELS.forEach((requiredLevel, i) => {
    if (currentLevel >= requiredLevel) index = i;
  });

  return RANKS[index];
}

export function nextRank(level) {
  const currentLevel = Math.max(1, safeNumber(level, 1));
  const index = RANK_LEVELS.findIndex(
    (requiredLevel) => requiredLevel > currentLevel
  );

  if (index === -1) return null;

  return {
    rank: RANKS[index],
    at: RANK_LEVELS[index],
  };
}

export const xpNeeded = (level) => {
  const currentLevel = Math.max(1, safeNumber(level, 1));
  return 100 + (currentLevel - 1) * 15;
};

export function calcBMI(weight, height) {
  const safeWeight = safeNumber(weight, 0);
  const safeHeight = safeNumber(height, 0);

  if (safeWeight <= 0 || safeHeight <= 0) return 0;

  const bmi = safeWeight / (safeHeight / 100) ** 2;

  if (!Number.isFinite(bmi)) return 0;

  return Math.round(bmi * 10) / 10;
}

export function bmiCategory(bmi) {
  const value = safeNumber(bmi, 0);

  if (value <= 0) {
    return {
      label: "Unavailable",
      status: "INSUFFICIENT BODY DATA",
    };
  }

  if (value < 18.5) {
    return {
      label: "Underweight",
      status: "DEFICIENT MASS DETECTED",
    };
  }

  if (value < 25) {
    return {
      label: "Normal",
      status: "OPTIMAL PARAMETERS CONFIRMED",
    };
  }

  if (value < 30) {
    return {
      label: "Overweight",
      status: "EXCESS MASS DETECTED",
    };
  }

  return {
    label: "Obese",
    status: "CRITICAL EXCESS MASS DETECTED",
  };
}

/* ---------- Training frequency ---------- */

// Activity multipliers based on the player's selected training days.
export function activityFactor(days) {
  const trainingDays = Math.min(
    7,
    Math.max(0, Math.round(safeNumber(days, 3)))
  );

  if (trainingDays <= 1) return 1.2;
  if (trainingDays <= 3) return 1.375;
  if (trainingDays <= 5) return 1.55;

  return 1.725;
}

/* ---------- Mifflin-St Jeor nutrition calculations ---------- */

// Male:   (10 × weight) + (6.25 × height) - (5 × age) + 5
// Female: (10 × weight) + (6.25 × height) - (5 × age) - 161
export function calculateBMR({ weight, height, age, gender }) {
  const safeWeight = safeNumber(weight, 0);
  const safeHeight = safeNumber(height, 0);
  const safeAge = safeNumber(age, 0);

  if (
    safeWeight <= 0 ||
    safeHeight <= 0 ||
    safeAge < 13 ||
    safeAge > 100
  ) {
    return 0;
  }

  const base =
    10 * safeWeight +
    6.25 * safeHeight -
    5 * safeAge;

  const normalizedGender = String(gender || "").toLowerCase();

  let bmr;

  if (
    normalizedGender === "male" ||
    normalizedGender === "man"
  ) {
    bmr = base + 5;
  } else if (
    normalizedGender === "female" ||
    normalizedGender === "woman"
  ) {
    bmr = base - 161;
  } else {
    return 0;
  }

  return Math.max(0, Math.round(bmr));
}

export function calculateTDEE(profile) {
  const bmr = calculateBMR(profile);

  if (!bmr) return 0;

  const factor = activityFactor(profile.days);

  return Math.round(bmr * factor);
}

/* ---------- Daily calorie and macro targets ---------- */

export function calculateNutrition(profile = {}) {
  const weight = safeNumber(profile.weight, 0);
  const height = safeNumber(profile.height, 0);
  const age = safeNumber(profile.age, 0);
  const days = safeNumber(profile.days, 3);
  const gender = profile.gender;
  const goal = String(profile.goal || "Fat Loss");

  const bmr = calculateBMR({
    weight,
    height,
    age,
    gender,
  });

  const activity = activityFactor(days);
  const tdee = bmr > 0 ? Math.round(bmr * activity) : 0;

  let calories = 0;
  let calorieAdjustment = 0;
  let calorieNote = "Maintain estimated daily energy balance.";

  if (tdee > 0) {
    if (goal === "Fat Loss") {
      const minimumCalories =
        String(gender || "").toLowerCase() === "female" ||
        String(gender || "").toLowerCase() === "woman"
          ? 1200
          : 1500;

      calories = Math.max(minimumCalories, tdee - 500);
      calorieAdjustment = calories - tdee;
      calorieNote =
        "Estimated moderate calorie deficit. Do not reduce below the safety floor.";
    } else if (goal === "Muscle Gain") {
      calories = tdee + 300;
      calorieAdjustment = 300;
      calorieNote = "Estimated moderate calorie surplus to support muscle growth.";
    } else {
      calories = tdee;
      calorieAdjustment = 0;
      calorieNote = "Estimated maintenance intake for endurance and body recomposition.";
    }
  }

  // Protein target: approximately 1.6–2.0 g per kg body weight.
  const protein = weight > 0
    ? Math.round(weight * (goal === "Muscle Gain" ? 2 : 1.6))
    : 0;

  // Fat target: approximately 25% of daily calorie intake.
  const fats = calories > 0
    ? Math.round((calories * 0.25) / 9)
    : 0;

  // Remaining calories are assigned to carbohydrates.
  const carbs = calories > 0
    ? Math.max(
        0,
        Math.round((calories - protein * 4 - fats * 9) / 4)
      )
    : 0;

  return {
    bmr,
    tdee,
    activityFactor: activity,
    calories,
    calorieAdjustment,
    calorieNote,
    protein,
    carbs,
    fats,
    valid: bmr > 0 && tdee > 0,
  };
}

/* ---------- Workout split ---------- */

export function splitFor(days) {
  const map = {
    2: "Full Body A / Full Body B",
    3: "Full Body A / Full Body B / Full Body C",
    4: "Upper / Lower / Upper / Lower",
    5: "Push / Pull / Legs / Upper / Lower",
    6: "Push / Pull / Legs / Push / Pull / Legs",
  };

  const count = Math.round(safeNumber(days, 3));

  return map[count] || map[3];
}

/* ---------- Dates and countdown ---------- */

export function todayKey() {
  const date = new Date();

  const pad = (value) => String(value).padStart(2, "0");

  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join("-");
}

export function msToMidnight(now) {
  const timestamp = safeNumber(now, Date.now());
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return 0;

  const midnight = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 1
  );

  return Math.max(0, midnight.getTime() - date.getTime());
}

export function fmt(ms) {
  const milliseconds = Math.max(0, safeNumber(ms, 0));
  const totalSeconds = Math.floor(milliseconds / 1000);

  const pad = (value) => String(value).padStart(2, "0");

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/* ---------- Penalty quest ---------- */

export function penaltyItems(level) {
  const currentLevel = Math.max(1, safeNumber(level, 1));

  const reps = Math.min(100, 20 + currentLevel * 3);
  const kilometers = Math.min(10, 1 + Math.floor(currentLevel / 5));

  return [
    `${reps} Push-Ups`,
    `${reps} Sit-Ups`,
    `${reps} Squats`,
    `${kilometers} km Run`,
  ];
}
