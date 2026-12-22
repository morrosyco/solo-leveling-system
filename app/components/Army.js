"use client";

import { Win, SoldierIcon } from "./ui";
import { TITLE_DEFS, armyBonus } from "../../lib/titles";

export function ArmyTab({ s, streak, unlocked, onEquip }) {
  const n = s.shadows.length;
  const bonus = Math.round(armyBonus(n) * 100);
  const toNext = 7 - (streak % 7);
  return (
    <div>
      <Win title="SHADOW ARMY">
        <div className="sgrid" style={{ marginTop: 0 }}>
          <div className="sline">SHADOWS <b>{n}</b></div>
          <div className="sline">EXP BONUS <b>+{bonus}%</b></div>
        </div>
        {n === 0 ? (
          <div className="muted small mt">
            NO SHADOWS EXTRACTED YET. KEEP A 7-DAY STREAK TO EXTRACT YOUR FIRST SHADOW. CURRENT STREAK: {streak} · {toNext} DAY(S) TO GO.
          </div>
        ) : (
          <div>
            <div className="muted small mt">EACH SHADOW GRANTS +2% EXP (MAX +30%). NEXT EXTRACTION IN {toNext} DAY(S) OF STREAK.</div>
            <div className="armygrid mt">
              {s.shadows.map((sh) => (
                <div key={sh.id} className="sh">
                  <SoldierIcon type={sh.type} />
                  <div className="shname">{sh.name} {sh.type}</div>
                  <div className="muted tiny">{sh.grade.toUpperCase()}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Win>

      <Win title="TITLES" delay={60}>
        <div className="muted small" style={{ marginBottom: 8 }}>TAP AN UNLOCKED TITLE TO EQUIP IT.</div>
        {TITLE_DEFS.map((t) => {
          const ok = unlocked.includes(t.id);
          return (
            <button key={t.id} disabled={!ok} className={"titlerow " + (s.title === t.id ? "eq " : "") + (ok ? "" : "lock")} onClick={() => onEquip(t.id)}>
              <b>{ok ? t.name : "???"}</b>
              <span>{s.title === t.id ? "EQUIPPED" : t.desc}</span>
            </button>
          );
        })}
      </Win>
    </div>
  );
}
