import "./globals.css";
import { Orbitron, Rajdhani } from "next/font/google";

const titleFont = Orbitron({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-title" });
const bodyFont = Rajdhani({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-body" });

export const metadata = {
  title: "Solo Leveling Workout System",
  description: "Level up in real life. The System is watching.",
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: {
    capable: true,
    title: "The System",
    statusBarStyle: "black-translucent",
  },
};

export const viewport = {
  themeColor: "#02030b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${titleFont.variable} ${bodyFont.variable}`}>
      <body>
        <div className="temple" aria-hidden="true">
          <i className="beam" />
        </div>
        {children}
      </body>
    </html>
  );
}
