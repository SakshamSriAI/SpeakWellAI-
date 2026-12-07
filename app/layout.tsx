import type { Metadata } from "next";
import { Outfit, Allura, DM_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const allura = Allura({
  subsets: ["latin"],
  variable: "--font-allura",
  display: "swap",
  weight: ["400"],
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://speak-well-ai.vercel.app"),
  title: {
    default: "SpeakWellAI — Speak with clarity, keep your voice",
    template: "%s | SpeakWellAI",
  },
  description:
    "A voice-first speaking coach helping Indian students and freshers express their thoughts clearly in technical interviews, HR interviews, college vivas, presentations, and everyday conversations.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "SpeakWellAI",
    title: "SpeakWellAI — Speak with clarity, keep your voice",
    description:
      "A voice-first speaking coach helping Indian students and freshers express their thoughts clearly in interviews, college vivas, presentations, and everyday conversations.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SpeakWellAI — Speak with clarity, keep your voice",
    description:
      "Practise articulate speaking for interviews, college vivas, and presentations with AI-powered feedback.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('speakwell-theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = stored === 'dark' || stored === 'light' ? stored : (prefersDark ? 'dark' : 'light');
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${outfit.variable} ${allura.variable} ${dmSans.variable} ${ibmPlexMono.variable} h-full antialiased scroll-smooth`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-bg text-ink font-sans selection:bg-terracotta/25 selection:text-ink transition-colors duration-300">
        {children}
      </body>
    </html>
  );
}
