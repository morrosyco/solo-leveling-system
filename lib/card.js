import { TIERS, BODY_GROUPS, GROUP_LABEL } from "./body";

const DAY = 86400000;

export function weekStats(s, nowMs) {
  const since = nowMs - 7 * DAY;
  const recent = (s.log || []).filter((x) => x.t >= since);
  const days = new Set(recent.map((x) => x.day)).size;
  const sets = recent.reduce((a, x) => a + (Number(x.sets) || 0), 0);
  const w = (s.weights || []).filter((x) => new Date(x.day + "T00:00:00").getTime() >= since - DAY);
  const wd = w.length >= 2 ? Math.round((w[w.length - 1].kg - w[0].kg) * 10) / 10 : null;
  return { days, sets, wd };
}

function hexPath(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 90);
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

const loadImg = (src) =>
  new Promise((res) => {
    if (!src) return res(null);
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });

export async function renderCard(kind, d) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");

  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#05061a");
  bg.addColorStop(1, "#02030b");
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);
  const glow = (cx, cy, r, col) => {
    const g = x.createRadialGradient(cx, cy, 20, cx, cy, r);
    g.addColorStop(0, col);
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  };
  glow(W / 2, 0, 950, "rgba(124,58,237,.55)");
  glow(W / 2, H, 850, "rgba(47,123,255,.45)");
  x.strokeStyle = "#d6eeff";
  x.shadowColor = "#5fb0ff";
  x.shadowBlur = 24;
  x.lineWidth = 4;
  x.strokeRect(48, 48, W - 96, H - 96);
  x.shadowBlur = 0;
  x.lineWidth = 1.5;
  x.strokeRect(66, 66, W - 132, H - 132);

  const T = (s, px, py, size, color, align = "left", glowCol) => {
    x.font = `700 ${size}px Arial, Helvetica, sans-serif`;
    x.fillStyle = color;
    x.textAlign = align;
    x.shadowColor = glowCol || "transparent";
    x.shadowBlur = glowCol ? 18 : 0;
    if ("letterSpacing" in x) x.letterSpacing = size > 30 ? "5px" : "3px";
    x.fillText(s, px, py);
    x.shadowBlur = 0;
  };

  if (kind === "license") {
    const img = await loadImg(d.avatar);
    T("HUNTER ASSOCIATION", 110, 135, 26, "#9fd2ff");
    T("LICENSE", W - 110, 135, 26, "#9fd2ff", "right");
    const cx = W / 2, cy = 430, r = 200;
    hexPath(x, cx, cy, r + 12);
    const gg = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    gg.addColorStop(0, d.rankColor);
    gg.addColorStop(1, "#8b5cf6");
    x.fillStyle = gg;
    x.shadowColor = d.rankColor;
    x.shadowBlur = 40;
    x.fill();
    x.shadowBlur = 0;
    x.save();
    hexPath(x, cx, cy, r);
    x.clip();
    x.fillStyle = "#050b1f";
    x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    if (img) {
      const m = Math.min(img.width, img.height);
      x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, cx - r, cy - r, 2 * r, 2 * r);
    }
    x.restore();
    if (!img) T(d.rank, cx, cy + 70, 200, d.rankColor, "center", d.rankColor);
    T(d.name.toUpperCase(), cx, 740, 66, "#fff", "center", "#5fb0ff");
    T(`LEVEL ${d.level}  ·  ${d.rank}-RANK HUNTER`, cx, 802, 36, d.rankColor, "center", d.rankColor);
    T(`JOB: ${d.job.toUpperCase()}`, cx, 862, 28, "#cfe6ff", "center");
    T(`TITLE: ${d.title.toUpperCase()}`, cx, 904, 28, "#cfe6ff", "center");
    const st = [["STR", d.stats.Strength], ["VIT", d.stats.Vitality], ["AGI", d.stats.Agility], ["INT", d.stats.Intelligence], ["SENSE", d.stats.Sense]];
    st.forEach(([k, v], i) => {
      const px = 170 + i * 185;
      T(k, px, 990, 26, "#9fd2ff", "center");
      T(String(v), px, 1050, 54, "#fff", "center", "#5fb0ff");
    });
    T(`STREAK ${d.streak}`, 300, 1160, 34, "#facc15", "center");
    T(`SHADOWS ${d.shadows}`, 780, 1160, 34, "#c4b5fd", "center");
    x.fillStyle = "#cfe8ff";
    for (let i = 0; i < 46; i++) x.fillRect(110 + i * 8 + (i % 3) * 2, 1235, 3 + (i % 4), 44);
    T(`ID HA-${d.id}`, W - 110, 1270, 28, "#9db8e0", "right");
  } else {
    T("SOLO LEVELING SYSTEM", W / 2, 140, 26, "#9fd2ff", "center");
    T("WEEKLY SYSTEM REPORT", W / 2, 215, 54, "#fff", "center", "#5fb0ff");
    T(d.range, W / 2, 265, 28, "#9fd2ff", "center");
    T(d.name.toUpperCase() + "  ·  " + d.rank + "-RANK  ·  LV " + d.level, W / 2, 320, 30, d.rankColor, "center", d.rankColor);
    const big = [["TRAINING DAYS", d.week.days + "/7"], ["TOTAL SETS", String(d.week.sets)], ["STREAK", String(d.streak)]];
    big.forEach(([k, v], i) => {
      const px = 210 + i * 330;
      T(v, px, 470, 96, "#fff", "center", "#5fb0ff");
      T(k, px, 520, 24, "#9fd2ff", "center");
    });
    T("PHYSIQUE ANALYSIS", 110, 625, 26, "#9fd2ff");
    BODY_GROUPS.forEach((g, i) => {
      const py = 700 + i * 78;
      const t = d.tiers[g] || 0;
      T(GROUP_LABEL[g], 110, py, 28, "#e6f4ff");
      for (let k = 0; k < 5; k++) {
        x.fillStyle = k <= t && t > 0 ? TIERS[t].color : "rgba(120,150,200,.25)";
        if (k === 0 && t === 0) x.fillStyle = TIERS[0].color;
        x.fillRect(470 + k * 98, py - 30, 88, 34);
      }
      T(TIERS[t].name, W - 110, py, 24, TIERS[t].color, "right");
    });
    const foot = [];
    if (d.week.wd !== null) foot.push(`WEIGHT CHANGE: ${d.week.wd > 0 ? "+" : ""}${d.week.wd} KG`);
    foot.push(`PERSONAL RECORDS BROKEN: ${d.prs}`);
    foot.push(`SHADOW ARMY: ${d.shadows}`);
    foot.forEach((f, i) => T(f, 110, 1185 + i * 42, 28, "#cfe6ff"));
    T("THE SYSTEM IS WATCHING.", W / 2, 1300, 28, "#9fd2ff", "center", "#5fb0ff");
  }
  return new Promise((res) => c.toBlob(res, "image/png"));
}
