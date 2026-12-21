import "./globals.css";
import {
  Orbitron,
  Cinzel_Decorative,
  Teko,
  Michroma,
  Rajdhani,
  Montserrat,
  Space_Grotesk,
} from "next/font/google";

const orbitron = Orbitron({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-orbitron",
  display: "swap",
});

const cinzelDecorative = Cinzel_Decorative({
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  variable: "--font-cinzel",
  display: "swap",
});

const teko = Teko({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-teko",
  display: "swap",
});

const michroma = Michroma({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-michroma",
  display: "swap",
});

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-rajdhani",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-montserrat",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space",
  display: "swap",
});

export const metadata = {
  title: "Solo Leveling Workout System",
  description: "Level up in real life. The System is watching.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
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
  const fontVariables = [
    orbitron.variable,
    cinzelDecorative.variable,
    teko.variable,
    michroma.variable,
    rajdhani.variable,
    montserrat.variable,
    spaceGrotesk.variable,
  ].join(" ");

  return (
    <html lang="en" dir="ltr" className={fontVariables}>
      <body>
        <div className="temple" aria-hidden="true">
          <i className="beam" />
        </div>
        {children}
      </body>
    </html>
  );
}
