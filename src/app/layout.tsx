import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Plus_Jakarta_Sans } from "next/font/google";
import { AppShell } from "@/components/layout/AppShell";
import { LocaleProvider } from "@/context/LocaleContext";
import "./globals.css";
import "./print.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-en",
  display: "swap",
});

const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ar",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Polisense.AI — National Electricity Grid Intelligence",
    template: "%s | Polisense.AI",
  },
  description:
    "Bilingual national electricity grid telemetry, MCDA prioritization, budget allocation simulator, and citizen reporting command platform.",
  applicationName: "Polisense.AI",
};

export const viewport: Viewport = {
  themeColor: "#F4F9FF",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const LOCALE_INIT_SCRIPT = `(function(){try{var l=localStorage.getItem("polisense_locale");var lang=l==="ar"?"ar":"en";var dir=lang==="ar"?"rtl":"ltr";var el=document.documentElement;el.lang=lang;el.dir=dir;}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${ibmPlexSansArabic.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }} />
      </head>
      <body className="min-h-[100dvh] overflow-x-clip bg-ice-canvas-gradient text-slate-ink antialiased">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div className="bg-radial-cyan absolute -top-40 -start-32 h-[34rem] w-[34rem] rounded-full opacity-80 blur-3xl" />
          <div className="bg-radial-cobalt absolute -top-24 -end-36 h-[38rem] w-[38rem] rounded-full opacity-75 blur-3xl" />
          <div className="bg-radial-cyan absolute -bottom-48 start-1/4 h-[30rem] w-[42rem] rounded-full opacity-45 blur-3xl" />
        </div>

        <div className="relative z-10 flex min-h-dvh flex-col">
          <LocaleProvider>
            <AppShell>{children}</AppShell>
          </LocaleProvider>
        </div>
      </body>
    </html>
  );
}
