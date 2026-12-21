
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
    if (currentLevel >= requiredLevel) {
      index = i;
    }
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

  if (safeWeight <= 0 || safeHeight <= 0) {
    return 0;
  }

  const bmi = safeWeight / (safeHeight / 100) ** 2;

  if (!Number.isFinite(bmi)) {
    return 0;
  }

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

  if (Number.isNaN(date.getTime())) {
    return 0;
  }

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
