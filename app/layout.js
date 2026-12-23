import "./globals.css";
import { Orbitron, Rajdhani } from "next/font/google";

const titleFont = Orbitron({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-title" });
const bodyFont = Rajdhani({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-body" });

export const metadata = {
  title: "Solo Leveling Workout System",
  description: "Level up in real life. The System is watching.",
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/pwa-icon/180" },
  appleWebApp: { capable: true, title: "The System", statusBarStyle: "black-translucent" },
};

export const viewport = {
  themeColor: "#02030b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  const ticks = Array.from({ length: 36 }, (_, i) => i);
  return (
    <html lang="en" className={`${titleFont.variable} ${bodyFont.variable}`}>
      <body>
        {/* The void: dungeon gate sigil, shadow mist, lightning, vignette */}
        <div className="temple" aria-hidden="true">
          <i className="beam" />
          <i className="mist m1" />
          <i className="mist m2" />
          <svg className="sigil" viewBox="0 0 400 400">
            <g className="s1" fill="none" stroke="#6ec6ff" strokeWidth="1.2">
              <circle cx="200" cy="200" r="190" />
              <circle cx="200" cy="200" r="178" strokeDasharray="2 6" />
              {ticks.map((i) => (
                <line key={i} x1="200" y1="14" x2="200" y2={i % 3 === 0 ? 30 : 22} transform={`rotate(${i * 10} 200 200)`} />
              ))}
              <circle cx="200" cy="200" r="140" />
              <polygon points="200,60 321,270 79,270" />
              <polygon points="200,340 79,130 321,130" />
            </g>
            <g className="s2" fill="none" stroke="#a78bfa" strokeWidth="1.2">
              <circle cx="200" cy="200" r="100" />
              <circle cx="200" cy="200" r="86" strokeDasharray="10 6" />
              <rect x="150" y="150" width="100" height="100" transform="rotate(45 200 200)" />
              <circle cx="200" cy="200" r="22" />
            </g>
          </svg>
          <i className="smoke" />
          <i className="flash" />
          <i className="vig" />
        </div>
        {children}
      </body>
    </html>
  );
}
