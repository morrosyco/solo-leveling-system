"use client";

import { Win } from "./ui";

export function EventWindow({ ev, timing, onTimer, onClaim }) {
  if (!ev || ev.type === "none") return null;
  if (ev.type === "double") {
    return (
      <Win title="DOUBLE EXP DAY" className="goldwin">
        <div className="bigtitle">ALL EXP GAINED TODAY IS DOUBLED</div>
        <div className="muted small">THE GATES RESONATE WITH MANA. TRAIN HARD, PLAYER.</div>
      </Win>
    );
  }
  if (ev.type === "emergency") {
    return (
      <Win title="EMERGENCY QUEST" red>
        <div className="bigtitle">{ev.n} {ev.name.toUpperCase()} WITHIN {ev.min} MINUTES</div>
        {ev.done ? (
          <div className="muted small">EMERGENCY QUEST CLEARED. REWARD COLLECTED.</div>
        ) : (
          <div>
            <div className="muted small">REWARD: 60 EXP · 40 GOLD. NO PENALTY IF YOU FAIL OR SKIP IT.</div>
            <div className="grid2 mt">
              <button className="btn red sm" disabled={timing} onClick={onTimer}>{timing ? "Timer running" : "Start Timer"}</button>
              <button className="btn sm" onClick={onClaim}>Completed</button>
            </div>
          </div>
        )}
      </Win>
    );
  }
  if (ev.type === "hidden" && ev.revealed) {
    return (
      <Win title="HIDDEN QUEST" className="goldwin">
        <div className="bigtitle">{ev.n}{ev.unit === "sec" ? " SECONDS" : " REPS"}: {ev.name.toUpperCase()}</div>
        {ev.done ? (
          <div className="muted small">HIDDEN QUEST CLEARED. REWARD COLLECTED.</div>
        ) : (
          <div>
            <div className="muted small">THE SYSTEM REWARDS THOSE WHO GO BEYOND. REWARD: 80 EXP · 60 GOLD.</div>
            <button className="btn sm mt" onClick={onClaim}>Completed</button>
          </div>
        )}
      </Win>
    );
  }
  return null;
}

export function JobWindow({ trial, loading, onStart, onChoose }) {
  if (!trial) {
    return (
      <Win title="JOB CHANGE QUEST" red>
        <div className="bigtitle">YOU HAVE QUALIFIED TO CHANGE YOUR JOB</div>
        <div className="muted small">
          COMPLETE THE TRIAL: 4 BOSS-LEVEL EXERCISES IN ONE GO. REWARD: A NEW JOB, 200 EXP, 200 GOLD AND 2 SKILL POINTS. THERE IS NO PENALTY FOR WAITING.
        </div>
        <button className="btn red mt" disabled={loading} onClick={onStart}>{loading ? "THE SYSTEM IS COMPUTING..." : "Begin Trial"}</button>
      </Win>
    );
  }
  if (trial.cleared) {
    return (
      <Win title="JOB CHANGE QUEST">
        <div className="bigtitle">TRIAL COMPLETE</div>
        <button className="btn mt" onClick={onChoose}>Choose Your Job</button>
      </Win>
    );
  }
  return (
    <Win title="JOB CHANGE QUEST" red>
      <div className="bigtitle" style={{ marginBottom: 4 }}>TRIAL IN PROGRESS</div>
      <div className="muted small">CLEAR ALL 4 EXERCISES BELOW TO CHANGE YOUR JOB.</div>
    </Win>
  );
}
