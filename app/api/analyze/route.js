import { NextResponse } from "next/server";
import {
  BODY_GROUPS, GROUP_LABEL, TIERS, OVER0, finalTier, fallbackProposal, fallbackVerdict,
  clampOverload, fallbackOverload,
} from "../../../lib/body";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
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
      generationConfig: { responseMimeType: "application/json", temperature: 0.6 },
    }),
  });
  if (!res.ok) throw new Error("Gemini error " + res.status);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID REQUEST." }, { status: 400 });
  }

  const profile = body.profile || {};
  const raw = body.muscles || {};
  const stats = {};
  for (const g of BODY_GROUPS) {
    const m = raw[g] || {};
    stats[g] = {
      tier: clamp(Math.round(num(m.tier)), 0, 4),
      overload: m.overload ? { sets: num(m.overload.sets), reps: num(m.overload.reps) } : OVER0,
      sessionsAll: num(m.sessionsAll),
      setsAll: num(m.setsAll),
      sessions28: num(m.sessions28),
      sets28: num(m.sets28),
      sets14: num(m.sets14),
      setsPrev14: num(m.setsPrev14),
      daysSinceLast: m.daysSinceLast === null || m.daysSinceLast === undefined ? null : num(m.daysSinceLast),
      avgReps: num(m.avgReps),
      easy: num(m.easy),
      hard: num(m.hard),
      fbTotal: num(m.fbTotal),
    };
  }

  let ai = null;
  let summary = "";
  let source = "gemini";
  try {
    const lines = BODY_GROUPS.map((g) => {
      const s = stats[g];
      return (
        `${g} (${GROUP_LABEL[g]}): current tier ${s.tier} (${TIERS[s.tier].name}), training days total ${s.sessionsAll}, total sets ${s.setsAll}, ` +
        `training days last 28d ${s.sessions28}, sets last 28d ${s.sets28}, sets last 14d ${s.sets14}, sets previous 14d ${s.setsPrev14}, ` +
        `days since last trained ${s.daysSinceLast === null ? "never" : s.daysSinceLast}, avg reps ${s.avgReps}, ` +
        `effort feedback last 28d: ${s.easy} easy / ${s.fbTotal - s.easy - s.hard} good / ${s.hard} hard, ` +
        `current training load offset: ${s.overload.sets} sets, ${s.overload.reps} reps`
      );
    }).join("\n");
    const prompt =
      `PLAYER: gender ${profile.gender}, age ${profile.age || "unknown"}, conditioning ${profile.conditioning}, hunter level ${profile.level || 1}, goal ${profile.goal}.\n\n` +
      `MUSCLE TRAINING DATA:\n${lines}\n\n` +
      `Analyse the Hunter's physique progress. Tiers: 0 DORMANT (grey), 1 AWAKENED (yellow), 2 DEVELOPING (green), 3 ADVANCED (purple), 4 ELITE (crimson). ` +
      `Evolution must be EARNED: judge consistency, volume trend (sets 14d vs previous 14d), total work, recovery gaps, age and conditioning. ` +
      `A tier may change by AT MOST 1 step per analysis. Promote only when progress is clearly consistent; hold when stagnating; lower a tier only after 21+ days without training.\n` +
      `PROGRESSIVE OVERLOAD: also set the new training load offset per muscle (total offset vs the base prescription). Raise it (by at most 1 set or 2 reps) when the effort feedback is mostly easy; ` +
      `lower it when mostly hard; hold it otherwise or when there is little feedback. Offsets stay within sets -1..2 and reps -2..6.\n` +
      `Return JSON: {"summary":"two cold dramatic System sentences","muscles":{"Chest":{"tier":0,"verdict":"one short System sentence","sets":0,"reps":0},"Back":{...},"Shoulders":{...},"Arms":{...},"Legs":{...},"Core":{...}}}`;
    const out = await askSystem(prompt);
    ai = out.muscles || {};
    summary = String(out.summary || "").slice(0, 260);
  } catch (e) {
    ai = null;
    source = "backup";
  }

  const muscles = {};
  const overload = {};
  for (const g of BODY_GROUPS) {
    const st = stats[g];
    const a = ai && ai[g] ? ai[g] : null;
    const proposed = a && Number.isInteger(a.tier) ? a.tier : fallbackProposal(st.tier, st);
    const t = finalTier(st.tier, st, proposed);
    muscles[g] = { tier: t, verdict: a && a.verdict ? String(a.verdict).slice(0, 160) : fallbackVerdict(st.tier, t, st) };
    overload[g] = a ? clampOverload(st.overload, { sets: a.sets, reps: a.reps }, st) : fallbackOverload(st.overload, st);
  }

  if (!summary) {
    const ups = BODY_GROUPS.filter((g) => muscles[g].tier > stats[g].tier).length;
    summary = ups
      ? `PHYSIQUE ANALYSIS COMPLETE. EVOLUTION DETECTED IN ${ups} MUSCLE GROUP(S). CONTINUE.`
      : "PHYSIQUE ANALYSIS COMPLETE. NO EVOLUTION DETECTED. EFFORT MUST INCREASE.";
  }
  return NextResponse.json({ muscles, overload, summary, source });
}
