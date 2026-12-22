import { NextResponse } from "next/server";
import {
  MUSCLES, FULL, FOCUS_LIST, INJURY_LIST, allowedList, buildPlan, fallbackReplacement, makeItem,
} from "../../../lib/exercises";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const CONDITIONING = ["Beginner", "Casual", "Athletic"];
const SYSTEM_PROMPT =
  "You are 'The System' from Solo Leveling. You are cold, robotic, dramatic and concise. " +
  "You output ONLY valid JSON. No markdown, no commentary.";

async function askSystem(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY missing");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.8 },
    }),
  });
  if (!res.ok) throw new Error("Gemini error " + res.status);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function cleanTargets(t) {
  const ids = FOCUS_LIST.map((f) => f.id);
  let a = Array.isArray(t) ? t.map(String) : [];
  if (a.includes(FULL)) return [FULL];
  a = [...new Set(a.filter((x) => ids.includes(x)))].slice(0, 3);
  return a.length ? a : [FULL];
}

const nice = (id) => (FOCUS_LIST.find((f) => f.id === id) || { label: id }).label;

function playerLine(p, banned) {
  const age = Number(p.age) || null;
  const minor = age && age < 18 ? " (MINOR: moderate loads, bodyweight-biased, no max-effort lifts)" : "";
  return (
    `PLAYER: gender ${p.gender}, age ${age || "unknown"}${minor}, weight ${p.weight} kg, height ${p.height} cm, BMI ${p.bmi}, ` +
    `starting conditioning ${p.conditioning}, hunter level ${p.level || 1} (${p.hunterRank || "E"}-Rank), ` +
    `training environment ${p.env === "gym" ? "GYM (full equipment)" : "HOME (bodyweight / minimal gear)"}, ` +
    `${p.days} training days per week, primary goal ${p.goal}.\n` +
    `ACTIVE INJURIES: ${p.injuries.length ? p.injuries.join(", ") : "none"} (risky movements are already removed from the allowed list).\n` +
    `BANNED EXERCISES (never use): ${banned.length ? banned.join(", ") : "none"}.\n` +
    `Sets and reps are assigned by the System separately: you only choose exercises and write the tip.`
  );
}

function distributionRules(targets) {
  if (targets[0] === FULL) {
    return (
      "FULL BODY SESSION. Program EXACTLY 4 exercises in this order: (1) one Legs compound (squat or hinge pattern), " +
      "(2) one upper-body PUSH (Chest or Shoulders), (3) one upper-body PULL (Back), (4) one Core or Cardio conditioning finisher."
    );
  }
  const names = targets.map(nice).join(", ");
  if (targets.length === 1) {
    return (
      `SINGLE MUSCLE FOCUS: ${names}. Program 5 exercises (minimum 4), ALL from the ${targets[0]} list. Each must hit a DIFFERENT angle or head ` +
      `of the muscle, using hypertrophy science: heavy primary compound first, then a different-angle compound (incline/decline/unilateral), ` +
      `then isolation, and finish with a burnout movement. Never program two near-identical movements.`
    );
  }
  if (targets.length === 2) {
    return (
      `TWO MUSCLE FOCUS: ${names}. Program 4-5 exercises split evenly: 2-3 for ${nice(targets[0])} and 2 for ${nice(targets[1])}. ` +
      `Heaviest compound movements first (e.g. compound pulls or presses), isolation work (curls, extensions, raises) after.`
    );
  }
  return (
    `THREE MUSCLE FOCUS: ${names}. Program 4-5 exercises: at least 1 and at most 2 per muscle so every chosen muscle gets an effective ` +
    `stimulus within one session. Compound movements before isolation.`
  );
}

function listText(allowed, groups) {
  return groups
    .map((m) => {
      const names = allowed.filter((a) => a.muscle === m).map((a) => a.name);
      return names.length ? `${m}: ${names.join(" | ")}` : null;
    })
    .filter(Boolean)
    .join("\n");
}

// Sets / reps always come from the System's own prescription (conditioning, age, weekly overload).
function buildItem(hit, raw, profile, xp) {
  const base = makeItem(hit, profile, xp);
  return { ...base, tip: String(raw.tip || base.tip).slice(0, 140) };
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID REQUEST." }, { status: 400 });
  }

  const profile = body.profile || {};
  profile.env = profile.env === "gym" ? "gym" : "home";
  if (!CONDITIONING.includes(profile.conditioning)) profile.conditioning = "Beginner";
  profile.injuries = Array.isArray(profile.injuries) ? profile.injuries.filter((x) => INJURY_LIST.includes(x)) : [];
  const ov = profile.overload || {};
  profile.overload = {};
  for (const g of MUSCLES) {
    if (ov[g]) {
      profile.overload[g] = {
        sets: clamp(Math.round(Number(ov[g].sets) || 0), -1, 2),
        reps: clamp(Math.round(Number(ov[g].reps) || 0), -2, 6),
      };
    }
  }
  const banned = Array.isArray(body.banned) ? body.banned.map(String) : [];
  const targets = cleanTargets(body.targetMuscles);

  if (body.mode === "generate") {
    const allowed = allowedList(profile.env, banned, [], profile.injuries);
    if (allowed.length < 4) {
      return NextResponse.json(
        { error: "TOO MANY EXERCISES ARE RESTRICTED. LIFT SOME RESTRICTIONS OR INJURIES." },
        { status: 409 }
      );
    }
    const groups = targets[0] === FULL ? MUSCLES : targets;
    let picks = [];
    try {
      const prompt =
        `${playerLine(profile, banned)}\n\n` +
        `TARGET MUSCLES TODAY: ${targets[0] === FULL ? "FULL BODY" : targets.map(nice).join(" + ")}.\n` +
        `${distributionRules(targets)}\n\n` +
        `Use ONLY exercises from this allowed list, copying names EXACTLY and setting "muscle" to the group name shown before the colon:\n` +
        `${listText(allowed, groups)}\n\n` +
        `Return JSON: {"exercises":[{"name":"","muscle":"","tip":"one short, cold, dramatic System sentence"}]}`;
      const out = await askSystem(prompt);
      const seen = new Set();
      for (const e of out.exercises || []) {
        const hit = allowed.find((a) => a.name.toLowerCase() === String(e.name).toLowerCase());
        if (!hit || seen.has(hit.name)) continue;
        seen.add(hit.name);
        picks.push({ hit, raw: e });
      }
    } catch (e) {
      picks = [];
    }
    const plan = buildPlan(profile, banned, targets, picks);
    const aiCount = plan.filter((x) => Object.keys(x.raw || {}).length > 0).length;
    const source = aiCount === 0 ? "backup" : aiCount < plan.length ? "gemini+backup" : "gemini";
    const exercises = plan.map(({ hit, raw }) => buildItem(hit, raw || {}, profile, 30));
    return NextResponse.json({ exercises, source, targets });
  }

  if (body.mode === "replace") {
    const target = body.target || {};
    const exclude = Array.isArray(body.exclude) ? body.exclude.map(String) : [];
    const reason = String(body.reason || "Unspecified").slice(0, 60);
    const pool = allowedList(profile.env, banned, [...exclude, target.name], profile.injuries).filter(
      (e) => e.muscle === target.muscle
    );
    if (!pool.length) {
      return NextResponse.json(
        { error: "NO REPLACEMENT AVAILABLE FOR THIS MUSCLE GROUP. LIFT A RESTRICTION." },
        { status: 409 }
      );
    }
    let item = null;
    let source = "gemini";
    try {
      const prompt =
        `${playerLine(profile, banned)}\n\n` +
        `The player cannot perform "${target.name}" (muscle group: ${target.muscle}). Reason: ${reason}.\n` +
        `Replace it with ONE biomechanically similar exercise targeting the exact same muscle group (${target.muscle}) and, where possible, ` +
        `the same movement pattern. If the reason is "Too hard", choose an easier regression. If it mentions pain or injury, choose lower joint stress. ` +
        `Use ONLY a name from this list, copied EXACTLY:\n${pool.map((p) => p.name).join(" | ")}\n\n` +
        `Return JSON: {"exercise":{"name":"","tip":"one short, cold, dramatic System sentence"}}`;
      const out = await askSystem(prompt);
      const raw = out.exercise || {};
      const hit = pool.find((a) => a.name.toLowerCase() === String(raw.name).toLowerCase());
      if (hit) item = buildItem(hit, raw, profile, target.xp || 30);
    } catch (e) {
      item = null;
    }
    if (!item) {
      source = "backup";
      item = fallbackReplacement(profile, banned, exclude, target);
    }
    return NextResponse.json({ exercise: item, source });
  }

  return NextResponse.json({ error: "UNKNOWN COMMAND." }, { status: 400 });
}
