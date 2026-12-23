"use client";

import { Win } from "./ui";
import { SHOP } from "../../lib/shop";
import { SKILLS, jobName } from "../../lib/skills";

export function ShopTab({ s, B, ri, onBuy, onEquip, onLearn }) {
  const sk = s.skills || {};
  return (
    <div>
      <Win title="SYSTEM SHOP">
        <div className="between">
          <span className="xp">GOLD: {s.gold}</span>
          <span className="muted small">STREAK FREEZES: {s.freezes}/{B.freezeMax}</span>
        </div>
        <div className="muted small" style={{ margin: "8px 0" }}>EARN GOLD BY CLEARING OBJECTIVES, QUESTS, DUNGEONS AND EVENTS.</div>
        {SHOP.map((it) => {
          const owned = s.owned.includes(it.id);
          const cosmetic = it.kind === "frame" || it.kind === "theme";
          const eq = (it.kind === "frame" && s.frame === it.id) || (it.kind === "theme" && s.theme === it.id);
          return (
            <div key={it.id} className="shopitem">
              <div>
                <b>{it.name}</b>
                <span>{it.desc || (it.kind === "frame" ? "AVATAR FRAME" : "INTERFACE THEME")}</span>
              </div>
              {owned && cosmetic ? (
                <button className="btn sm" onClick={() => onEquip(it.kind, it.id)}>{eq ? "Equipped" : "Equip"}</button>
              ) : (
                <button className="btn sm" disabled={s.gold < it.price} onClick={() => onBuy(it.id)}>{it.price} G</button>
              )}
            </div>
          );
        })}
      </Win>

      <Win title="SKILL TREE" delay={60}>
        <div className="between">
          <span className="xp">SKILL POINTS: {s.sp || 0}</span>
          <span className="muted small">+1 PER LEVEL UP</span>
        </div>
        {SKILLS.map((k) => {
          const r = sk[k.id] || 0;
          const locked = ri < k.req;
          return (
            <div key={k.id} className="shopitem">
              <div>
                <b>{k.name}</b>
                <span>{k.desc}</span>
                <div className="dots">{"●".repeat(r)}{"○".repeat(k.max - r)}</div>
              </div>
              <button className="btn sm" disabled={locked || r >= k.max || (s.sp || 0) < 1} onClick={() => onLearn(k.id)}>
                {r >= k.max ? "Max" : locked ? "Locked" : "Learn"}
              </button>
            </div>
          );
        })}
      </Win>

      <Win title="JOB" delay={100}>
        {s.job ? (
          <div className="bigtitle" style={{ marginBottom: 0 }}>CURRENT JOB: {jobName(s.job).toUpperCase()}</div>
        ) : (
          <div className="muted small">
            {ri >= 1
              ? "A JOB CHANGE QUEST IS AVAILABLE IN THE QUESTS TAB."
              : "REACH D-RANK (LEVEL 10) TO UNLOCK THE JOB CHANGE QUEST."}
          </div>
        )}
      </Win>
    </div>
  );
}
