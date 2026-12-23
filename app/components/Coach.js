"use client";

import { useEffect, useRef, useState } from "react";
import { Win, Typed } from "./ui";

// Basic answers when the AI coach cannot be reached (offline / no key)
export function localReply(q, i) {
  const t = q.toLowerCase();
  if (/pain|hurt|injur|dizz|chest|sharp|swell/.test(t))
    return "WARNING. STOP THE MOVEMENT THAT CAUSES PAIN AND REST. REGISTER THE INJURED AREA IN THE SYSTEM TAB SO RISKY EXERCISES ARE REMOVED. IF PAIN PERSISTS, OR YOU FEEL DIZZY OR HAVE CHEST PAIN, SEE A DOCTOR. THE SYSTEM IS NOT A MEDICAL PROFESSIONAL.";
  if (/eat|food|calor|protein|diet|macro/.test(t))
    return `NUTRITION PROTOCOL: ${i.nut.cal} KCAL, ${i.nut.protein}G PROTEIN, ${i.nut.carbs}G CARBS, ${i.nut.fat}G FAT, ${i.nut.water}L WATER. ESTIMATES ONLY.`;
  if (/grey|gray|color|colour|muscle|evolv/.test(t))
    return "MUSCLE COLORS EVOLVE ONLY AFTER A SYSTEM ANALYSIS (EVERY 7 DAYS, OR MANUALLY EVERY 3). EACH COLOR NEEDS A MINIMUM OF TRAINING DAYS AND SETS. OPEN A MUSCLE ON THE STATUS TAB TO SEE YOUR EXACT PROGRESS.";
  if (/overtrain|tired|sore|rest|recover/.test(t))
    return "RECOVERY IS PART OF GROWTH. IF SORENESS LASTS OVER 72 HOURS, SLEEP IS POOR OR YOU FEEL DRAINED, TAKE A REST DAY. THE DAILY READINESS CHECK-IN ADJUSTS YOUR INTENSITY.";
  return "THE COACH CORE IS OFFLINE. ONLY BASIC ANSWERS ARE AVAILABLE. ASK ABOUT NUTRITION, MUSCLE COLORS, RECOVERY OR PAIN.";
}

export function CoachTab({ chat, busy, onSend, rd, onReady, quick }) {
  const [text, setText] = useState("");
  const end = useRef(null);
  useEffect(() => {
    if (end.current) end.current.scrollIntoView({ block: "nearest" });
  }, [chat.length, busy]);
  const last = chat[chat.length - 1];
  const fresh = last && last.role === "system" && Date.now() - last.t < 4000;
  function send(t) {
    const v = (t === undefined ? text : t).trim();
    if (!v || busy) return;
    setText("");
    onSend(v);
  }
  return (
    <div>
      <Win title="DAILY READINESS">
        {rd ? (
          <div>
            <div className="bigtitle" style={{ marginBottom: 6 }}>{rd.label}{rd.score !== undefined ? ` · ${rd.score}%` : ""}</div>
            <div className="muted small">{rd.msg}</div>
          </div>
        ) : (
          <div className="muted small">NO CHECK-IN TODAY. THE SYSTEM ADJUSTS YOUR TRAINING INTENSITY TO YOUR SLEEP, SORENESS AND ENERGY.</div>
        )}
        <button className="btn mt" onClick={onReady}>{rd ? "Redo Check-In" : "Daily Check-In"}</button>
      </Win>

      <Win title="ASK THE SYSTEM" delay={40}>
        <div className="chat">
          {chat.length === 0 && <div className="muted small">ASK ME ANYTHING ABOUT YOUR TRAINING, RECOVERY OR NUTRITION, PLAYER.</div>}
          {chat.map((m, i) => (
            <div key={m.t + "-" + i} className={"bub " + (m.role === "user" ? "me" : "sys")}>
              {m.role === "system" && fresh && i === chat.length - 1 ? <Typed text={m.text} speed={9} /> : m.text}
            </div>
          ))}
          {busy && <div className="bub sys">THE SYSTEM IS THINKING...</div>}
          <div ref={end} />
        </div>
        <div className="chips" style={{ marginBottom: 10 }}>
          {quick.map((q) => (
            <button key={q} className="chip" disabled={busy} onClick={() => send(q)}>{q}</button>
          ))}
        </div>
        <div className="chatrow">
          <input className="input" value={text} maxLength={300} placeholder="Ask the System..." onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} />
          <button className="btn" disabled={busy || !text.trim()} onClick={() => send()}>Send</button>
        </div>
        <div className="muted tiny" style={{ marginTop: 8 }}>THE SYSTEM IS A TRAINING COACH, NOT A DOCTOR. FOR PAIN OR MEDICAL ISSUES SEE A PROFESSIONAL.</div>
      </Win>
    </div>
  );
}
