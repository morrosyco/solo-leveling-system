import { armyBonus } from "./titles";

export const SKILLS = [
  { id: "mana", name: "Mana Control", max: 5, req: 0, desc: "+4% EXP per rank" },
  { id: "endure", name: "Endurance Mastery", max: 3, req: 0, desc: "-8% rest time per rank" },
  { id: "fortune", name: "Fortune's Favor", max: 3, req: 1, desc: "+10% gold per rank · needs D-Rank" },
  { id: "keen", name: "Gate Raider", max: 3, req: 2, desc: "+15% dungeon rewards per rank · needs C-Rank" },
];

export const JOB_LIST = [
  { id: "berserker", name: "Berserker", desc: "+10% EXP on every objective." },
  { id: "assassin", name: "Assassin", desc: "-15% rest time and +10% gold." },
  { id: "guardian", name: "Guardian", desc: "Penalty Quests are 30% lighter. Streak freeze limit 5." },
];

export const jobName = (id) => (JOB_LIST.find((j) => j.id === id) || {}).name;

// Every passive bonus in one place
export function bonuses(s, shadowCount) {
  const k = s.skills || {};
  const j = s.job;
  return {
    exp: (k.mana || 0) * 0.04 + (j === "berserker" ? 0.1 : 0) + armyBonus(shadowCount),
    gold: (k.fortune || 0) * 0.1 + (j === "assassin" ? 0.1 : 0),
    rest: Math.min(0.5, (k.endure || 0) * 0.08 + (j === "assassin" ? 0.15 : 0)),
    dungeon: (k.keen || 0) * 0.15,
    penalty: j === "guardian" ? 0.3 : 0,
    freezeMax: j === "guardian" ? 5 : 3,
  };
}
