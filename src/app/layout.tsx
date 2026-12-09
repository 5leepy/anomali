import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ANOMALI — Focused News Reader",
  description:
    "Personal topic-focused news reader & clean Discover feed tanpa clickbait dan tanpa algoritma random.",
  applicationName: "ANOMALI",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ANOMALI",
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F5F1" },
    { media: "(prefers-color-scheme: dark)", color: "#111214" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var raw = localStorage.getItem('anomali_v2_prefs');
    if (!raw) return;
    var parsed = JSON.parse(raw);
    if (parsed && (parsed.theme === 'dark' || parsed.theme === 'light')) {
      document.documentElement.setAttribute('data-theme', parsed.theme);
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${inter.variable} ${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col selection:bg-[var(--accent-soft)] selection:text-[var(--accent-soft-ink)]">
        <PwaRegister />
        {children}
        <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              background: "var(--surface)",
              color: "var(--ink)",
              border: "1px solid var(--border-strong)",
              fontSize: "13px",
            },
          }}
        />
      </body>
    </html>
  );
}
