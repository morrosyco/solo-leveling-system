"use client";

import { useEffect, useRef, useState } from "react";

/* System window: double blue frame, corner brackets, "!" title bar */
export function Win({ title, children, red, delay = 0, className = "" }) {
  return (
    <div className={"wrap " + (red ? "red " : "") + className} style={{ animationDelay: delay + "ms" }}>
      <div className="win">
        <i className="cn tl" /><i className="cn tr" /><i className="cn bl" /><i className="cn br" />
        {title && (
          <div className="sysbar">
            <span className="bang">!</span>
            <span className="bartitle">{title}</span>
          </div>
        )}
        <div className="body">{children}</div>
      </div>
    </div>
  );
}

export function Typed({ text, speed = 24, onDone }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      setN(i);
      if (i >= text.length) {
        clearInterval(t);
        if (onDone) onDone();
      }
    }, speed);
    return () => clearInterval(t);
  }, [text, speed]);
  return (
    <span>
      {text.slice(0, n)}
      <span className="caret" />
    </span>
  );
}

/* The System speaking: a typed line at the top of every screen */
export function Say({ text }) {
  return (
    <div className="say">
      <Typed key={text} text={text} speed={18} />
    </div>
  );
}

/* Cinematic boot sequence every time the app opens (tap to skip) */
export function Boot({ name, onDone }) {
  const lines = [
    "SYSTEM INITIALIZING...",
    "LOADING PLAYER DATA...",
    "SYNCHRONIZING MANA CORE...",
    `PLAYER ${String(name).toUpperCase()} IDENTIFIED.`,
  ];
  const [n, setN] = useState(0);
  const fired = useRef(false);
  const finish = () => {
    if (fired.current) return;
    fired.current = true;
    onDone();
  };
  useEffect(() => {
    const t = setInterval(() => setN((v) => v + 1), 520);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (n >= lines.length + 1) finish();
  }, [n]);
  return (
    <div className="boot" onClick={finish}>
      <div className="bootlogo">SYSTEM</div>
      <div className="bootrule" />
      <div className="bootlines">
        {lines.slice(0, n).map((l, i) => (
          <div key={i}>▸ {l}</div>
        ))}
      </div>
      <div className="bootbar">
        <div style={{ width: Math.min(100, (n / (lines.length + 1)) * 100) + "%" }} />
      </div>
      <div className="muted tiny">TAP TO SKIP</div>
    </div>
  );
}

export function Mana() {
  const [ps, setPs] = useState([]);
  useEffect(() => {
    setPs(
      Array.from({ length: 34 }, (_, i) => ({
        id: i, x: Math.random() * 100, size: 2 + Math.random() * 4, dur: 10 + Math.random() * 14,
        delay: -Math.random() * 20, sway: Math.random() * 70 - 35, purple: Math.random() < 0.3,
      }))
    );
  }, []);
  return (
    <div className="mana" aria-hidden="true">
      {ps.map((p) => (
        <span
          key={p.id}
          className={p.purple ? "pp" : ""}
          style={{ left: p.x + "%", width: p.size, height: p.size, animationDuration: p.dur + "s", animationDelay: p.delay + "s", "--sway": p.sway + "px" }}
        />
      ))}
    </div>
  );
}

export function MuscleIcon({ id }) {
  const base = (
    <g fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.45" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="32" cy="8" r="5" />
      <path d="M20 16H44L42 38H22Z" />
      <path d="M20 17L12 38M44 17L52 38M24 38L23 60M40 38L41 60" />
    </g>
  );
  const hi = {
    Chest: (<g><path d="M23 19H31V30H24Q21 25 23 19Z" /><path d="M33 19H41Q43 25 40 30H33Z" /></g>),
    Back: <path d="M32 15L44 20L41 38L32 41L23 38L20 20Z" />,
    Shoulders: (<g><circle cx="18" cy="19" r="5.5" /><circle cx="46" cy="19" r="5.5" /></g>),
    Arms: (<g><ellipse cx="15" cy="29" rx="3.5" ry="9" transform="rotate(14 15 29)" /><ellipse cx="49" cy="29" rx="3.5" ry="9" transform="rotate(-14 49 29)" /></g>),
    Legs: (<g><path d="M23 39H31L30 60H24Z" /><path d="M33 39H41L40 60H34Z" /></g>),
    Core: (
      <g>
        {[0, 1, 2].map((i) => (
          <g key={i}><rect x="26" y={19 + i * 6.5} width="5" height="5" rx="1" /><rect x="33" y={19 + i * 6.5} width="5" height="5" rx="1" /></g>
        ))}
      </g>
    ),
    "Full Body": (
      <g>
        <circle cx="32" cy="8" r="5" />
        <path d="M20 16H44L42 38H22Z" />
        <path d="M13 20L20 17 17 40 11 38Z M51 20L44 17 47 40 53 38Z" />
        <path d="M23 39H31L30 60H24Z M33 39H41L40 60H34Z" />
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 64 64" width="54" height="54">
      {base}
      <g fill="currentColor" opacity="0.92">{hi[id]}</g>
    </svg>
  );
}

/* Shadow soldier silhouette (one look per type) */
export function SoldierIcon({ type, size = 72 }) {
  const deco = {
    Soldier: <path d="M50 10V56M47 14L50 8L53 14" stroke="#a78bfa" strokeWidth="2" fill="none" />,
    Knight: <path d="M50 14V50M44 24H56" stroke="#a78bfa" strokeWidth="2.5" fill="none" />,
    Archer: <path d="M50 12Q62 32 50 52M50 12V52" stroke="#a78bfa" strokeWidth="1.8" fill="none" />,
    Mage: <circle cx="50" cy="30" r="6" fill="#c4b5fd" />,
    Beast: <path d="M26 14L28 5L32 12M36 12L40 5L42 14" fill="#0b0620" stroke="#a78bfa" strokeWidth="1.5" />,
    Assassin: <path d="M12 34L22 48M52 34L42 48" stroke="#a78bfa" strokeWidth="2.5" fill="none" />,
  };
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="soldier">
      {deco[type]}
      <circle cx="34" cy="20" r="9" fill="#0b0620" stroke="#7c3aed" strokeWidth="1.5" />
      <path d="M16 58C16 40 22 32 34 32C46 32 52 40 52 58Z" fill="#0b0620" stroke="#7c3aed" strokeWidth="1.5" />
      <circle cx="30.5" cy="19" r="1.8" fill="#e9d5ff" />
      <circle cx="37.5" cy="19" r="1.8" fill="#e9d5ff" />
    </svg>
  );
}
