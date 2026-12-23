import { NextResponse } from "next/server";
import { GATES } from "../../../lib/body";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID REQUEST." }, { status: 400 });
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "COACH OFFLINE" }, { status: 503 });

  const ctx = String(body.context || "").slice(0, 3200);
  const msgs = (Array.isArray(body.messages) ? body.messages : [])
    .slice(-8)
    .map((m) => ({ role: m.role === "user" ? "user" : "model", text: String(m.text || "").slice(0, 500) }))
    .filter((m) => m.text);
  const contents = [];
  for (const m of msgs) {
    const last = contents[contents.length - 1];
    if (last && last.role === m.role) last.parts[0].text += "\n" + m.text;
    else contents.push({ role: m.role, parts: [{ text: m.text }] });
  }
  while (contents.length && contents[0].role !== "user") contents.shift();
  if (!contents.length || contents[contents.length - 1].role !== "user") {
    return NextResponse.json({ error: "EMPTY" }, { status: 400 });
  }

  const gates = GATES.slice(1)
    .map((g, i) => `tier ${i + 1}: ${g.sessionsAll} training days, ${g.setsAll} sets${g.sessions28 ? `, ${g.sessions28} days in the last 28` : ""}`)
    .join("; ");

  const system =
    `You are "The System" from Solo Leveling, acting as the player's fitness coach. Speak in the System's cold, robotic, dramatic style, ` +
    `but give genuinely accurate, practical and safe advice. Maximum 110 words. Plain text, no markdown, no emojis.\n` +
    `SAFETY RULES: You are not a doctor. If the player reports pain, an injury, dizziness, chest pain or similar, tell them to stop the movement, rest, ` +
    `and see a doctor or physiotherapist if it persists or is severe. Never diagnose. Never advise extreme diets, fasting, or calories below healthy minimums. ` +
    `If the player is under 18, give no weight-loss or calorie-deficit advice. If the player shows signs of an eating disorder or self-harm, drop the roleplay, ` +
    `respond with care, and encourage talking to a trusted person or a professional.\n` +
    `Use PLAYER DATA for personal answers and never invent data. Muscle colors (grey, yellow, green, purple, crimson = tiers 0-4) only change after a System analysis ` +
    `(automatic every 7 days, manual every 3 days) and need minimum work to reach: ${gates}.\n` +
    `PLAYER DATA: ${ctx}`;

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
      }),
    });
    if (!res.ok) throw new Error("gemini " + res.status);
    const data = await res.json();
    const reply = (data?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim().slice(0, 900);
    if (!reply) throw new Error("empty");
    return NextResponse.json({ reply });
  } catch (e) {
    return NextResponse.json({ error: "COACH OFFLINE" }, { status: 502 });
  }
}
