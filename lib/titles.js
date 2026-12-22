export const TITLE_DEFS = [
  { id: "awakened", name: "Newly Awakened", desc: "Complete player registration.", ok: () => true },
  { id: "persistent", name: "Persistent", desc: "Reach a 3-day streak.", ok: (c) => c.best >= 3 },
  { id: "iron", name: "Iron Will", desc: "Reach a 7-day streak.", ok: (c) => c.best >= 7 },
  { id: "unbreakable", name: "Unbreakable", desc: "Reach a 30-day streak.", ok: (c) => c.best >= 30 },
  { id: "rising", name: "Rising Hunter", desc: "Reach D-Rank.", ok: (c) => c.ri >= 1 },
  { id: "veteran", name: "Dungeon Veteran", desc: "Reach C-Rank.", ok: (c) => c.ri >= 2 },
  { id: "elite", name: "Elite Hunter", desc: "Reach B-Rank.", ok: (c) => c.ri >= 3 },
  { id: "ace", name: "Ace Hunter", desc: "Reach A-Rank.", ok: (c) => c.ri >= 4 },
  { id: "monarch", name: "Monarch", desc: "Reach S-Rank.", ok: (c) => c.ri >= 5 },
  { id: "clearer", name: "Dungeon Clearer", desc: "Clear 1 weekly dungeon.", ok: (c) => c.clears >= 1 },
  { id: "breaker", name: "Gate Breaker", desc: "Clear 5 weekly dungeons.", ok: (c) => c.clears >= 5 },
  { id: "commander", name: "Shadow Commander", desc: "Command 3 shadows.", ok: (c) => c.shadows >= 3 },
  { id: "record", name: "Record Breaker", desc: "Break 5 personal records.", ok: (c) => c.prs >= 5 },
  { id: "physique", name: "Physique Master", desc: "Evolve any muscle to ELITE.", ok: (c) => c.elite },
];

export const unlockedIds = (ctx) => TITLE_DEFS.filter((t) => t.ok(ctx)).map((t) => t.id);
export const titleName = (id) => (TITLE_DEFS.find((t) => t.id === id) || TITLE_DEFS[0]).name;

// One gate per rank (index = rank index E..S)
export const DUNGEONS = [
  { gate: "Goblin Cave", boss: "Goblin Chief" },
  { gate: "Orc Stronghold", boss: "Orc Warlord" },
  { gate: "Frozen Cavern", boss: "Frost Guardian" },
  { gate: "Demon Castle", boss: "Demon Knight" },
  { gate: "Cartenon Temple", boss: "Temple Priest" },
  { gate: "Dragon's Lair", boss: "Ancient Dragon" },
];

const NAMES = ["Umbra", "Wraith", "Fang", "Bulwark", "Specter", "Talon", "Nightblade", "Gloom", "Revenant", "Vanguard"];
export const SHADOW_TYPES = ["Soldier", "Knight", "Archer", "Mage", "Beast", "Assassin"];

export function shadowGrade(n) {
  return n >= 15 ? "General" : n >= 10 ? "Commander" : n >= 7 ? "Elite Knight" : n >= 5 ? "Knight" : n >= 3 ? "Elite" : "Soldier";
}

export function makeShadow(n, day) {
  return {
    id: `sh${n}-${day}`,
    n,
    name: NAMES[(n * 3) % NAMES.length],
    type: SHADOW_TYPES[(n - 1) % SHADOW_TYPES.length],
    grade: shadowGrade(n),
    day,
  };
}

// +2% EXP per shadow, max +30%
export const armyBonus = (n) => Math.min(0.3, n * 0.02);
